import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { connectDB, disconnectDB } from '../databases/db.js';
import Location from '../databases/models/Location.js';

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const researchSourceId = process.env.POI_RESEARCH_SOURCE_ID?.trim() || 'S-035';
const catalogSourceId = process.env.POI_CATALOG_SOURCE_ID?.trim() || 'S-036';
const supersedesResearch = process.env.POI_SUPERSEDES_RESEARCH?.trim() || 'S-033';
const supersedesCatalog = process.env.POI_SUPERSEDES_CATALOG?.trim() || 'S-034';
const outputPath = path.join(
  backendRoot,
  'corpus',
  'manifests',
  `${researchSourceId}.json`,
);
const catalogOutputPath = path.join(
  backendRoot,
  'corpus',
  'manifests',
  `${catalogSourceId}.json`,
);
const GENERATED_AT = '2026-11-30T00:00:00.000Z';

const CATEGORY_LABELS = {
  architecture: 'arquitectura civil',
  monument: 'monumento',
  nature: 'espacio natural',
  religious: 'monumento religioso',
  urban: 'espacio urbano',
  museum: 'museo',
  viewpoint: 'mirador',
  commerce: 'comercio',
  service: 'servicio',
};

const CIRCUIT_LABELS = {
  'casco-historico': 'casco histórico',
  museos: 'museos',
  'naturaleza-miradores': 'naturaleza y miradores',
  'espacios-urbanos': 'espacios urbanos',
  'la-vela': 'La Vela',
  'comercio-servicios': 'comercio y servicios',
};

const ALIASES = {
  'plaza-bicentenario': ['Paseo Independencia'],
  'piedra-de-san-martin': ['Piedra Martín'],
  'virgen-de-santa-ana-de-coro': ['Virgen de Santa Ana', 'Mirador de Caujarao'],
};

function hostname(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

function sourceLine(location) {
  const hosts = [...new Set((location.contentSources ?? []).map(hostname))];
  return hosts.length
    ? `Fuentes citadas en la ficha: ${hosts.join(', ')}.`
    : 'La ficha no tiene fuentes externas adicionales.';
}

function aliasLine(location) {
  const aliases = ALIASES[location.slug] ?? [];
  return aliases.length
    ? ` También se le conoce como ${aliases.join(' o ')}.`
    : '';
}

function questionsFor(location, aspect) {
  const title = location.title;
  const aliases = ALIASES[location.slug] ?? [];

  if (aspect === 'que-es') {
    return [
      `¿Qué es ${title}?`,
      `¿Dónde está ${title}?`,
      `Cuéntame sobre ${title}`,
      `¿Qué hace especial a ${title}?`,
      ...aliases.map((alias) => `¿Qué es ${alias}?`),
    ].slice(0, 5);
  }

  if (aspect === 'historia') {
    return [
      `¿Cuál es la historia de ${title}?`,
      `¿Cuándo se construyó ${title}?`,
      `¿Qué importancia histórica tiene ${title}?`,
      `¿Qué pasó con ${title}?`,
    ];
  }

  if (aspect === 'detalles') {
    return [
      `¿Qué puedo ver en ${title}?`,
      `¿Qué datos curiosos tiene ${title}?`,
      `¿Qué características tiene ${title}?`,
      `¿Qué lo hace importante? ${title}`,
    ];
  }

  return [
    `¿Cómo visito ${title}?`,
    `¿Qué recomendaciones hay para visitar ${title}?`,
    `¿Cuál es el horario de ${title}?`,
    `¿Cuánto cuesta entrar a ${title}?`,
  ];
}

function chunkFor(location, aspect, ordinal) {
  const category = CATEGORY_LABELS[location.category] ?? location.category;
  const circuits = (location.circuits ?? [])
    .map((circuit) => CIRCUIT_LABELS[circuit] ?? circuit)
    .join(', ');
  const address = location.address ? `Dirección registrada: ${location.address}.` : '';
  const currentStatus = ['museo-de-arte-de-coro', 'catedral-de-coro'].includes(
    location.slug,
  ) && aspect === 'visita';

  const text = {
    'que-es': `${location.title} es un lugar de ${category} en el circuito ${circuits}. ${address} ${location.whatIs ?? location.description}${aliasLine(location)}`,
    historia: `${location.title}. ${location.historicalStory ?? location.description}`,
    detalles: `${location.title}. ${(location.interestingFacts ?? []).join(' ')}`,
    visita: `${location.title}. ${location.visitorInfo ?? ''} ${sourceLine(location)}`,
  }[aspect]
    .replace(/\s+/g, ' ')
    .trim();

  return {
    chunkKey: `${researchSourceId}#poi.${location.slug}.${aspect}`,
    ordinal,
    section: `${location.title} — ${aspect}`,
    claimType: currentStatus ? 'current_status' : aspect === 'historia' ? 'historical' : 'context',
    ...(currentStatus ? { validAsOf: GENERATED_AT } : {}),
    text,
    assistantScopes: ['tourist'],
    topics: ['patrimonio', 'turismo', 'investigación 2026', category, circuits],
    poiSlugs: [location.slug],
    questions: questionsFor(location, aspect),
  };
}

function catalogChunk(location, ordinal) {
  const category = CATEGORY_LABELS[location.category] ?? location.category;
  const circuits = (location.circuits ?? [])
    .map((circuit) => CIRCUIT_LABELS[circuit] ?? circuit)
    .join(', ');
  const address = location.address ? ` Dirección registrada: ${location.address}.` : '';
  const aliases = ALIASES[location.slug] ?? [];

  return {
    chunkKey: `${catalogSourceId}#poi.${location.slug}`,
    ordinal,
    section: `${location.title} — catálogo`,
    claimType: 'context',
    text: `${location.title} es un POI publicado de FalconSync, de categoría ${category}, en el circuito ${circuits}.${address}${aliases.length ? ` También se le conoce como ${aliases.join(' o ')}.` : ''}`,
    assistantScopes: ['tourist'],
    topics: ['POI publicados', 'orientación turística', category, circuits],
    poiSlugs: [location.slug],
    questions: [
      `¿Dónde está ${location.title}?`,
      `¿Qué categoría tiene ${location.title}?`,
      ...aliases.map((alias) => `¿Qué relación tiene ${alias} con ${location.title}?`),
    ],
  };
}

function sourceBase({ sourceId, title, version, credibilityNotes }) {
  return {
    sourceId,
    title,
    institution: 'Proyecto FALCONSYNC',
    version,
    retrievedAt: GENERATED_AT,
    verifiedAt: GENERATED_AT,
    level: 'C',
    sourceLabel: 'Documentación del proyecto',
    usagePolicy: 'context',
    indexingPolicy: 'full_text',
    credibilityNotes,
    license:
      'Contenido interno de FALCONSYNC. Cada fuente externa conserva sus derechos y se cita en la ficha del lugar.',
    rights:
      'Uso como contexto interno del proyecto con atribución a FALCONSYNC y a las fuentes citadas. No presentar como fuente independiente.',
    rightsVerified: true,
    rightsVerifiedAt: GENERATED_AT,
    rightsVerifiedBy: null,
    accessLevel: 'public',
    language: 'es',
    topics: ['POI', 'patrimonio', 'historia', 'turismo', 'investigación'],
    status: 'active',
  };
}

async function main() {
  await connectDB();

  try {
    const published = await Location.find({
      status: 'published',
      deletedAt: null,
    })
      .select(
        'title slug category circuits address description whatIs historicalStory interestingFacts visitorInfo contentSources',
      )
      .sort({ slug: 1 })
      .lean();

    const researchChunks = published.flatMap((location, index) =>
      ['que-es', 'historia', 'detalles', 'visita'].map((aspect, aspectIndex) =>
        chunkFor(location, aspect, index * 4 + aspectIndex),
      ),
    );

    const researchManifest = {
      schemaVersion: 1,
      supersedesSourceId: supersedesResearch,
      source: {
        ...sourceBase({
          sourceId: researchSourceId,
          title: `Investigación patrimonial de los ${published.length} lugares de Coro y La Vela (2026-11-30)`,
          version:
            'Investigación documental consolidada el 2026-11-30; fuentes citadas en cada ficha.',
          credibilityNotes:
            'Compilación editorial interna de FALCONSYNC generada desde los POI publicados. Distingue hechos documentados, tradiciones y datos operativos por confirmar; no sustituye la verificación directa de horarios, tarifas, accesibilidad ni estado de apertura.',
        }),
        poiSlugs: published.map((location) => location.slug),
      },
      chunks: researchChunks,
    };

    const catalogManifest = {
      schemaVersion: 1,
      supersedesSourceId: supersedesCatalog,
      source: {
        ...sourceBase({
          sourceId: catalogSourceId,
          title: `Catálogo de los ${published.length} POI publicados de FalconSync (2026-11-30)`,
          version: 'Catálogo generado desde MongoDB el 2026-11-30.',
          credibilityNotes:
            'Instantánea de los POI publicados en FalconSync. Acredita lo que registra el sistema, no la realidad actual ni una fuente independiente.',
        }),
        topics: ['POI publicados', 'orientación turística'],
        poiSlugs: published.map((location) => location.slug),
      },
      chunks: published.map((location, index) => catalogChunk(location, index)),
    };

    await writeFile(outputPath, `${JSON.stringify(researchManifest, null, 2)}\n`, 'utf8');
    await writeFile(catalogOutputPath, `${JSON.stringify(catalogManifest, null, 2)}\n`, 'utf8');

    console.log(
      `[rag:generate-poi] ${published.length} lugares, ${researchChunks.length} fragmentos de investigación y ${published.length} de catálogo.`,
    );
  } finally {
    await disconnectDB();
  }
}

main().catch((error) => {
  console.error('[rag:generate-poi] Error:', error.message);
  process.exitCode = 1;
});

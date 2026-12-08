import { pathToFileURL } from "node:url";
import { connectDB, disconnectDB } from "../databases/db.js";
import HeritageAsset from "../databases/models/HeritageAsset.js";
import Location from "../databases/models/Location.js";
import User from "../databases/models/User.js";

const UNESCO_SOURCE = "https://whc.unesco.org/en/list/658/";

const MEDANOS_SOURCE =
  "https://es.wikipedia.org/wiki/Parque_nacional_Los_M%C3%A9danos_de_Coro";

// Activos primarios del inventario inspeccionable (FD-01: uno por POI).
// La clasificación patrimonial del POI vive en `Location.patrimonialStatus`;
// aquí solo se declara lo que se puede sostener con las fuentes del corpus.
export const heritageAssets = [
  {
    code: "FS-CATEDRAL",
    name: "Catedral de Coro",
    type: "monument",
    slug: "catedral-de-coro",
    unescoStatus: "not_listed",
    protectionLevel: "unknown",
    description:
      "Basílica Catedral de Santa Ana. La ficha oficial de UNESCO la sitúa fuera de los límites actuales del bien Coro y su puerto.",
    sourceRefs: [UNESCO_SOURCE],
  },
  {
    code: "FS-CASA-VENTANAS",
    name: "Casa de las Ventanas de Hierro",
    type: "building",
    slug: "casa-de-las-ventanas-de-hierro",
    unescoStatus: "unknown",
    protectionLevel: "unknown",
    description:
      "Casona colonial del casco histórico. Su inclusión en el polígono oficial del bien UNESCO sigue pendiente de verificación.",
    sourceRefs: [UNESCO_SOURCE],
  },
  {
    code: "FS-CASA-SOL",
    name: "Casa del Sol",
    type: "building",
    slug: "casa-del-sol",
    unescoStatus: "unknown",
    protectionLevel: "unknown",
    description:
      "Casona colonial en la esquina de Zamora y Federación. Entorno UNESCO pendiente de verificación documental.",
    sourceRefs: [UNESCO_SOURCE],
  },
  {
    code: "FS-SAN-FRANCISCO",
    name: "Iglesia de San Francisco",
    type: "monument",
    slug: "iglesia-de-san-francisco",
    unescoStatus: "unknown",
    protectionLevel: "unknown",
    description:
      "Templo de tres naves con torre neogótica. Entorno UNESCO pendiente de verificación documental.",
    sourceRefs: [UNESCO_SOURCE],
  },
  {
    code: "FS-SAN-CLEMENTE",
    name: "Iglesia de San Clemente",
    type: "monument",
    slug: "iglesia-de-san-clemente",
    unescoStatus: "unknown",
    protectionLevel: "unknown",
    description:
      "Templo de origen colonial en el casco histórico. Entorno UNESCO pendiente de verificación documental.",
    sourceRefs: [UNESCO_SOURCE],
  },
  {
    code: "FS-ARCAYA",
    name: "Casa Balcón de los Arcaya",
    type: "building",
    slug: "casa-balcon-de-los-arcaya",
    unescoStatus: "unknown",
    protectionLevel: "national",
    description:
      "Casona colonial declarada monumento nacional en 1960 según el corpus. Su relación con el polígono UNESCO sigue pendiente.",
    sourceRefs: [UNESCO_SOURCE],
  },
  {
    code: "FS-PLAZA-BOLIVAR",
    name: "Plaza Bolívar de Coro",
    type: "urban_space",
    slug: "plaza-bolivar-de-coro",
    unescoStatus: "not_listed",
    protectionLevel: "unknown",
    description:
      "Plaza central frente a la Catedral y la Gobernación. La ficha oficial de UNESCO la sitúa fuera de los límites del bien.",
    sourceRefs: [UNESCO_SOURCE],
  },
  {
    code: "FS-PLAZA-ANTILLANA",
    name: "Plaza Antillana",
    type: "urban_space",
    slug: "plaza-antillana",
    unescoStatus: "unknown",
    protectionLevel: "unknown",
    description:
      "Plaza de La Vela vinculada a los carnavales Arena, Sol y Mar. Entorno UNESCO pendiente de verificación documental.",
    sourceRefs: [UNESCO_SOURCE],
  },
  {
    code: "FS-MEDANOS",
    name: "Médanos de Coro",
    type: "natural_site",
    slug: "medanos-de-coro",
    unescoStatus: "unknown",
    protectionLevel: "national",
    description:
      "Dunas móviles modeladas por el viento, dentro del Parque Nacional Médanos de Coro.",
    sourceRefs: [MEDANOS_SOURCE],
  },
  {
    code: "FS-PN-MEDANOS",
    name: "Parque Nacional Médanos de Coro",
    type: "natural_site",
    slug: "parque-nacional-medanos-de-coro",
    unescoStatus: "unknown",
    protectionLevel: "national",
    description:
      "Área natural protegida administrada por INPARQUES. La superficie y el decreto deben confirmarse en fuente oficial.",
    sourceRefs: [MEDANOS_SOURCE],
  },
];

function readOption(name) {
  const prefix = `--${name}=`;
  const argument = process.argv.find((value) => value.startsWith(prefix));
  return argument ? argument.slice(prefix.length).trim() : "";
}

async function resolveCreatedBy() {
  const requestedEmail = readOption("created-by");

  if (requestedEmail) {
    const user = await User.findOne({
      email: requestedEmail.toLowerCase(),
      isActive: true,
    }).select("_id email role");

    if (!user) {
      throw new Error(
        `No existe un usuario activo con el correo ${requestedEmail}.`,
      );
    }

    return user._id;
  }

  const admin = await User.findOne({
    role: "admin",
    isActive: true,
  })
    .sort({ createdAt: 1 })
    .select("_id email");

  if (!admin) {
    throw new Error(
      "No hay un administrador activo. Crea uno con `npm run create-admin` o pasa --created-by=<correo>.",
    );
  }

  return admin._id;
}

async function seedHeritageAssets({ quiet = false } = {}) {
  await HeritageAsset.init();
  const createdBy = await resolveCreatedBy();
  let inserted = 0;
  let existing = 0;
  let skipped = 0;

  for (const asset of heritageAssets) {
    const location = await Location.findOne({
      slug: asset.slug,
      status: "published",
    }).select("_id title slug location");

    if (!location) {
      skipped += 1;
      console.warn(
        `[seed:assets] Se omite ${asset.code}: falta el POI publicado ${asset.slug}.`,
      );
      continue;
    }

    const result = await HeritageAsset.updateOne(
      { code: asset.code },
      {
        $setOnInsert: {
          code: asset.code,
          name: asset.name,
          type: asset.type,
          locationId: location._id,
          unescoStatus: asset.unescoStatus,
          protectionLevel: asset.protectionLevel,
          address: location.title,
          geometry: {
            type: "Point",
            coordinates: location.location.coordinates,
          },
          description: asset.description,
          sourceRefs: asset.sourceRefs,
          status: "active",
          version: 0,
          createdBy,
        },
      },
      { upsert: true, runValidators: true },
    );

    if (result.upsertedCount > 0) {
      inserted += 1;
    } else {
      existing += 1;
    }

    if (!quiet) {
      console.log(
        `[seed:assets] ${result.upsertedCount > 0 ? "insertado" : "ya existía"}: ${asset.code} · ${location.title}`,
      );
    }
  }

  if (!quiet) {
    console.log(
      `[seed:assets] ${inserted} insertados, ${existing} ya existían, ${skipped} omitidos.`,
    );
  }

  return { inserted, existing, skipped };
}

async function verifyHeritageAssets() {
  await HeritageAsset.init();
  const issues = [];

  for (const asset of heritageAssets) {
    const stored = await HeritageAsset.findOne({ code: asset.code });
    const location = await Location.findOne({ slug: asset.slug }).select(
      "_id title",
    );

    if (!stored) {
      issues.push(`Falta el activo ${asset.code}`);
      continue;
    }

    if (stored.status !== "active") {
      issues.push(`${asset.code}: status debe ser active y es ${stored.status}`);
    }

    if (!stored.geometry?.type) {
      issues.push(`${asset.code}: falta geometría`);
    }

    if (!location) {
      issues.push(`${asset.code}: falta el POI ${asset.slug}`);
      continue;
    }

    if (String(stored.locationId) !== String(location._id)) {
      issues.push(`${asset.code}: no está enlazado a ${asset.slug}`);
    }
  }

  if (issues.length > 0) {
    console.warn(`[seed:assets:verify] ${issues.length} problema(s):`);
    issues.forEach((issue) => console.warn(`[seed:assets:verify] - ${issue}`));
    return { ok: false, issues };
  }

  console.log(
    `[seed:assets:verify] ${heritageAssets.length} activos revisados y enlazados.`,
  );
  return { ok: true, issues };
}

async function main() {
  await connectDB();

  try {
    if (process.argv.includes("--verify")) {
      const result = await verifyHeritageAssets();
      if (!result.ok) {
        process.exitCode = 1;
      }
      return;
    }

    await seedHeritageAssets();
  } finally {
    await disconnectDB();
  }
}

export { seedHeritageAssets, verifyHeritageAssets };

const isDirectRun =
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url;

if (isDirectRun) {
  main().catch((error) => {
    console.error("[seed:assets] Error:", error);
    process.exitCode = 1;
  });
}

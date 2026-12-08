import { formatContentDate } from './content-labels';
import {
  HeritageAssetGeometry,
  HeritageAssetType,
  HeritageAssetStatus,
  ProtectionLevel,
  UnescoStatus,
} from '../../models/heritage-asset.model';

export const HERITAGE_ASSET_TYPE_LABELS: Record<HeritageAssetType, string> = {
  building: 'Edificio',
  monument: 'Monumento',
  urban_space: 'Espacio urbano',
  archaeological_site: 'Sitio arqueológico',
  museum: 'Museo',
  natural_site: 'Sitio natural',
  other: 'Otro',
};

export const UNESCO_STATUS_LABELS: Record<UnescoStatus, string> = {
  inscribed: 'Inscrito',
  buffer_zone: 'Zona de amortiguamiento',
  not_listed: 'No listado',
  unknown: 'Sin verificar',
};

export const PROTECTION_LEVEL_LABELS: Record<ProtectionLevel, string> = {
  national: 'Nacional',
  state: 'Estadal',
  municipal: 'Municipal',
  none: 'Sin protección',
  unknown: 'Sin verificar',
};

export const HERITAGE_ASSET_STATUS_LABELS: Record<HeritageAssetStatus, string> = {
  draft: 'Borrador',
  active: 'Activo',
  archived: 'Archivado',
};

export const HERITAGE_ASSET_FIELD_LABELS: Record<string, string> = {
  name: 'Nombre',
  type: 'Tipo',
  unescoStatus: 'Estado UNESCO',
  protectionLevel: 'Nivel de protección',
  address: 'Dirección',
  description: 'Descripción',
  sourceRefs: 'Fuentes',
  geometry: 'Geometría',
};

export function heritageAssetTypeLabel(type: HeritageAssetType): string {
  return HERITAGE_ASSET_TYPE_LABELS[type];
}

export function unescoStatusLabel(status: UnescoStatus): string {
  return UNESCO_STATUS_LABELS[status];
}

export function protectionLevelLabel(level: ProtectionLevel): string {
  return PROTECTION_LEVEL_LABELS[level];
}

export function heritageAssetStatusLabel(status: HeritageAssetStatus): string {
  return HERITAGE_ASSET_STATUS_LABELS[status];
}

export function heritageAssetChangedFieldsLabel(fields: string[]): string {
  return fields.map((field) => HERITAGE_ASSET_FIELD_LABELS[field] ?? field).join(', ');
}

export function heritageAssetActorName(actor: { name: string; surname: string } | null): string {
  if (!actor) {
    return 'Sin autor';
  }

  return `${actor.name} ${actor.surname}`.trim();
}

export const formatHeritageAssetDate = formatContentDate;

export function heritageAssetGeometryText(
  geometry: HeritageAssetGeometry | null | undefined,
): string {
  if (!geometry) {
    return 'Sin geometría';
  }

  if (geometry.type === 'Point') {
    return `Punto (${geometry.coordinates[0]}, ${geometry.coordinates[1]})`;
  }

  return `Polígono (${geometry.coordinates.length} anillo(s))`;
}

export function heritageAssetSourceRefsText(sourceRefs: string[]): string {
  return sourceRefs.join('\n');
}

export function parseHeritageAssetSourceRefs(input: string): {
  sources: string[];
  error: string | null;
} {
  const lines = input
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length > 10) {
    return { sources: [], error: 'El activo admite hasta 10 fuentes.' };
  }

  const sources: string[] = [];

  for (const line of lines) {
    if (line.length > 500 || !/^https?:\/\/[^\s]+$/iu.test(line)) {
      return {
        sources: [],
        error: 'Cada fuente debe ser una URL http(s) válida de hasta 500 caracteres.',
      };
    }

    sources.push(line);
  }

  return { sources: [...new Set(sources)], error: null };
}

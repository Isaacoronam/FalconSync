export type HeritageAssetType =
  | 'building'
  | 'monument'
  | 'urban_space'
  | 'archaeological_site'
  | 'museum'
  | 'natural_site'
  | 'other';

export type UnescoStatus = 'inscribed' | 'buffer_zone' | 'not_listed' | 'unknown';

export type ProtectionLevel = 'national' | 'state' | 'municipal' | 'none' | 'unknown';

export type HeritageAssetStatus = 'draft' | 'active' | 'archived';

export interface HeritageAssetPointGeometry {
  type: 'Point';
  coordinates: [number, number];
}

export interface HeritageAssetPolygonGeometry {
  type: 'Polygon';
  coordinates: number[][][];
}

export type HeritageAssetGeometry = HeritageAssetPointGeometry | HeritageAssetPolygonGeometry;

export interface HeritageAsset {
  id: string;
  code: string;
  name: string;
  type: HeritageAssetType;
  locationId: string | null;
  unescoStatus: UnescoStatus;
  protectionLevel: ProtectionLevel;
  address: string;
  geometry: HeritageAssetGeometry;
  description: string;
  sourceRefs: string[];
  status: HeritageAssetStatus;
  version: number;
  createdBy: string;
  updatedBy: string | null;
  archivedAt: string | null;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface HeritageAssetUpdatePayload {
  name?: string;
  type?: HeritageAssetType;
  unescoStatus?: UnescoStatus;
  protectionLevel?: ProtectionLevel;
  address?: string;
  description?: string;
  sourceRefs?: string[];
  geometry?: HeritageAssetGeometry;
  changeReason: string;
}

export interface HeritageAssetVersion {
  id: string;
  assetId: string;
  version: number;
  snapshot: Record<string, unknown>;
  changedFields: string[];
  reason: string;
  actor: {
    id: string;
    name: string;
    surname: string;
  } | null;
  createdAt: string;
}

export interface HeritageAssetListResponse {
  data: HeritageAsset[];
}

export interface HeritageAssetResponse {
  data: HeritageAsset;
}

export interface HeritageAssetVersionListResponse {
  asset: {
    id: string;
    code: string;
    name: string;
    version: number;
  };
  data: HeritageAssetVersion[];
}

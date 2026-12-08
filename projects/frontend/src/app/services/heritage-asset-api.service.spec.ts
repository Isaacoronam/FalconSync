import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { HeritageAsset } from '../models/heritage-asset.model';
import { HeritageAssetApiService } from './heritage-asset-api.service';

const asset: HeritageAsset = {
  id: 'asset-1',
  code: 'FS-TEST',
  name: 'Activo de prueba',
  type: 'building',
  locationId: 'location-1',
  unescoStatus: 'unknown',
  protectionLevel: 'unknown',
  address: 'Calle 1',
  geometry: { type: 'Point', coordinates: [-69.68, 11.41] },
  description: 'Descripción técnica de prueba.',
  sourceRefs: ['https://example.org/fuente'],
  status: 'active',
  version: 0,
  createdBy: 'user-1',
  updatedBy: null,
  archivedAt: null,
  deletedAt: null,
  createdAt: '2026-12-06T10:00:00.000Z',
  updatedAt: '2026-12-06T10:00:00.000Z',
};

describe('HeritageAssetApiService', () => {
  let service: HeritageAssetApiService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(HeritageAssetApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('lista y consulta activos patrimoniales', () => {
    service.list().subscribe((response) => {
      expect(response.data).toHaveLength(1);
    });
    const list = httpMock.expectOne('/api/heritage-assets');
    expect(list.request.method).toBe('GET');
    list.flush({ data: [asset] });

    service.get('asset-1').subscribe((response) => {
      expect(response.data.code).toBe('FS-TEST');
    });
    const detail = httpMock.expectOne('/api/heritage-assets/asset-1');
    expect(detail.request.method).toBe('GET');
    detail.flush({ data: asset });
  });

  it('actualiza con If-Match y consulta el historial', () => {
    service
      .update(
        'asset-1',
        {
          address: 'Calle 2',
          changeReason: 'Corrige la dirección según la ficha oficial.',
        },
        0,
      )
      .subscribe((response) => {
        expect(response.data.version).toBe(1);
      });

    const update = httpMock.expectOne('/api/heritage-assets/asset-1');
    expect(update.request.method).toBe('PATCH');
    expect(update.request.headers.get('If-Match')).toBe('"0"');
    expect(update.request.body.address).toBe('Calle 2');
    update.flush({ data: { ...asset, address: 'Calle 2', version: 1 } });

    service.versions('asset-1').subscribe((response) => {
      expect(response.asset.version).toBe(1);
      expect(response.data[0].changedFields).toEqual(['address']);
    });
    const versions = httpMock.expectOne('/api/heritage-assets/asset-1/versions');
    expect(versions.request.method).toBe('GET');
    versions.flush({
      asset: { id: 'asset-1', code: 'FS-TEST', name: 'Activo de prueba', version: 1 },
      data: [
        {
          id: 'version-1',
          assetId: 'asset-1',
          version: 1,
          snapshot: { ...asset, address: 'Calle 2', version: 1 },
          changedFields: ['address'],
          reason: 'Corrige la dirección según la ficha oficial.',
          actor: { id: 'user-1', name: 'Ana', surname: 'Pérez' },
          createdAt: '2026-12-06T10:00:00.000Z',
        },
      ],
    });
  });
});

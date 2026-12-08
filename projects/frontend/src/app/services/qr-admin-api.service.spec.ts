import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { QrAdminApiService } from './qr-admin-api.service';

const QR_RESPONSE = {
  data: {
    location: { id: 'loc-1', title: 'Catedral de Coro' },
    token: 'token-opaco',
    tokenVersion: 1,
    rotatedAt: '2026-11-05T12:00:00.000Z',
    format: 'svg',
    stable: true,
    qrDataUrl: 'data:image/svg+xml;base64,...',
  },
};

describe('QrAdminApiService', () => {
  let service: QrAdminApiService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(QrAdminApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('genera o reimprime el QR de un POI sin invalidarlo', () => {
    let received: unknown;

    service.generateQr('loc-1', 'svg').subscribe((response) => {
      received = response;
    });

    const request = httpMock.expectOne('/api/admin/locations/loc-1/qr?format=svg');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({});

    request.flush(QR_RESPONSE);

    expect(received).toBeDefined();
  });

  it('rota el QR de un POI en formato SVG', () => {
    let received: unknown;

    service.rotateQr('loc-1', 'svg').subscribe((response) => {
      received = response;
    });

    const request = httpMock.expectOne('/api/admin/locations/loc-1/qr/rotate?format=svg');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({});

    request.flush(QR_RESPONSE);

    expect(received).toBeDefined();
  });

  it('usa SVG por defecto cuando se omite el formato', () => {
    service.rotateQr('loc-1').subscribe();

    const request = httpMock.expectOne('/api/admin/locations/loc-1/qr/rotate?format=svg');
    expect(request.request.method).toBe('POST');
    request.flush(QR_RESPONSE);
  });
});

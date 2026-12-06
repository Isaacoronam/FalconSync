import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { HistoricalReport } from '../models/historical-report.model';
import { HistoricalReportApiService } from './historical-report-api.service';

const report: HistoricalReport = {
  id: 'report-1',
  locationId: 'location-1',
  authorId: 'user-1',
  reviewerId: null,
  contentProposalId: null,
  location: { id: 'location-1', title: 'Casa del Sol', slug: 'casa-del-sol' },
  author: { id: 'user-1', name: 'Ana', surname: 'Pérez' },
  reviewer: null,
  contentProposal: null,
  category: 'date',
  title: 'Fecha por verificar',
  description: 'La fecha publicada no coincide con la fuente citada.',
  priority: 'normal',
  sourceRefs: [
    {
      title: 'Fuente de contraste',
      url: 'https://example.org/fuente',
      author: 'Archivo local',
      publisher: '',
    },
  ],
  status: 'open',
  version: 0,
  reviewComment: '',
  reviewedAt: null,
  resolvedAt: null,
  createdAt: '2026-12-06T10:00:00.000Z',
  updatedAt: '2026-12-06T10:00:00.000Z',
};

describe('HistoricalReportApiService', () => {
  let service: HistoricalReportApiService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(HistoricalReportApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('lista reportes propios y de revisión con filtros y paginación', () => {
    service
      .list('mine', {
        status: 'open',
        category: 'date',
        priority: 'high',
        page: 2,
        limit: 10,
      })
      .subscribe();

    const own = httpMock.expectOne(
      '/api/historical-reports?scope=mine&page=2&limit=10&status=open&category=date&priority=high',
    );
    expect(own.request.method).toBe('GET');
    own.flush({
      data: [report],
      meta: { page: 2, limit: 10, total: 1, totalPages: 1, scope: 'mine' },
    });

    service.list('review', { page: 1, limit: 20 }).subscribe();
    const review = httpMock.expectOne('/api/historical-reports?scope=review&page=1&limit=20');
    expect(review.request.method).toBe('GET');
    review.flush({
      data: [],
      meta: { page: 1, limit: 20, total: 0, totalPages: 0, scope: 'review' },
    });
  });

  it('carga el detalle de un reporte documental', () => {
    service.get('report-1').subscribe((response) => {
      expect(response.data.title).toBe('Fecha por verificar');
      expect(response.data.location?.title).toBe('Casa del Sol');
    });

    const request = httpMock.expectOne('/api/historical-reports/report-1');
    expect(request.request.method).toBe('GET');
    request.flush({ data: report });
  });

  it('crea, actualiza y revisa un reporte con If-Match', () => {
    service
      .create({
        locationId: 'location-1',
        category: 'date',
        title: 'Fecha por verificar',
        description: 'La fecha publicada no coincide con la fuente citada.',
        priority: 'high',
        sourceRefs: report.sourceRefs,
      })
      .subscribe();

    const create = httpMock.expectOne('/api/historical-reports');
    expect(create.request.method).toBe('POST');
    expect(create.request.body.locationId).toBe('location-1');
    expect(create.request.body.priority).toBe('high');
    create.flush({ data: report });

    service.update('report-1', { title: 'Fecha corregida' }, 0).subscribe();
    const update = httpMock.expectOne('/api/historical-reports/report-1');
    expect(update.request.method).toBe('PATCH');
    expect(update.request.headers.get('If-Match')).toBe('"0"');
    update.flush({ data: { ...report, title: 'Fecha corregida', version: 1 } });

    service.review('report-1', 'accept', 'Procede revisar la ficha.', 1).subscribe();
    const review = httpMock.expectOne('/api/historical-reports/report-1/review');
    expect(review.request.method).toBe('POST');
    expect(review.request.headers.get('If-Match')).toBe('"1"');
    expect(review.request.body).toEqual({
      decision: 'accept',
      comment: 'Procede revisar la ficha.',
    });
    review.flush({
      data: { ...report, status: 'accepted', version: 2 },
    });
  });
});

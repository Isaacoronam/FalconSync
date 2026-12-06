import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ContentFields, ContentProposal, ContentTargetDetail } from '../models/content.model';
import { ContentApiService } from './content-api.service';

const fields: ContentFields = {
  historicalPeriod: 'Siglo XVIII',
  historicalStory: 'Historia de prueba.',
  whatIs: 'Presentación de prueba.',
  interestingFacts: ['Dato de prueba.'],
  visitorInfo: 'Visita exterior.',
  contentSources: ['https://example.org/fuente'],
  contentCitations: [],
};

const proposal: ContentProposal = {
  id: 'proposal-1',
  locationId: 'location-1',
  authorId: 'user-1',
  reviewerId: null,
  location: { id: 'location-1', title: 'Catedral de Coro', slug: 'catedral-de-coro' },
  author: { id: 'user-1', name: 'Ana', surname: 'Pérez' },
  reviewer: null,
  historicalReportId: null,
  historicalReport: null,
  status: 'draft',
  version: 2,
  changeSummary: 'Corrige la cronología con una fuente nueva.',
  reviewComment: '',
  submittedAt: null,
  reviewedAt: null,
  appliedAt: null,
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-02T10:00:00.000Z',
  baseSnapshot: fields,
  proposed: fields,
};

const target: ContentTargetDetail = {
  id: 'location-1',
  title: 'Catedral de Coro',
  slug: 'catedral-de-coro',
  historicalPeriod: 'Siglo XVIII',
  contentReviewedAt: '2026-11-20T10:00:00.000Z',
  fields,
};

describe('ContentApiService', () => {
  let service: ContentApiService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(ContentApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('lista propuestas propias y de revisión con estado y paginación', () => {
    service.list('mine', 'draft', 2, 10).subscribe();
    const own = httpMock.expectOne('/api/content?scope=mine&page=2&limit=10&status=draft');
    expect(own.request.method).toBe('GET');
    own.flush({
      data: [proposal],
      meta: { page: 2, limit: 10, total: 1, totalPages: 1, scope: 'mine' },
    });

    service.list('review', 'all', 1, 20).subscribe();
    const review = httpMock.expectOne('/api/content?scope=review&page=1&limit=20');
    expect(review.request.method).toBe('GET');
    review.flush({
      data: [],
      meta: { page: 1, limit: 20, total: 0, totalPages: 0, scope: 'review' },
    });
  });

  it('carga el catálogo de fichas y el detalle editorial de una ficha', () => {
    service.targets('catedral').subscribe();
    const list = httpMock.expectOne('/api/content/targets?q=catedral');
    expect(list.request.method).toBe('GET');
    list.flush({ data: [target] });

    service.target('location-1').subscribe((response) => {
      expect(response.data.fields.historicalStory).toBe('Historia de prueba.');
    });
    const detail = httpMock.expectOne('/api/content/targets/location-1');
    expect(detail.request.method).toBe('GET');
    detail.flush({ data: target });
  });

  it('crea, actualiza, envía y revisa una propuesta con If-Match', () => {
    service
      .create({
        locationId: 'location-1',
        proposed: { historicalStory: 'Historia nueva.' },
        changeSummary: 'Corrige la historia.',
      })
      .subscribe();

    const create = httpMock.expectOne('/api/content');
    expect(create.request.method).toBe('POST');
    expect(create.request.body.locationId).toBe('location-1');
    create.flush({ data: proposal });

    service.update('proposal-1', { proposed: { whatIs: 'Presentación nueva.' } }, 2).subscribe();
    const update = httpMock.expectOne('/api/content/proposal-1');
    expect(update.request.method).toBe('PATCH');
    expect(update.request.headers.get('If-Match')).toBe('"2"');
    update.flush({ data: { ...proposal, version: 3 } });

    service.submit('proposal-1', 3).subscribe();
    const submit = httpMock.expectOne('/api/content/proposal-1/submit');
    expect(submit.request.method).toBe('POST');
    expect(submit.request.headers.get('If-Match')).toBe('"3"');
    submit.flush({ data: { ...proposal, status: 'submitted', version: 4 } });

    service.review('proposal-1', 'reject', 'Falta contrastar la fuente.', 4).subscribe();
    const review = httpMock.expectOne('/api/content/proposal-1/review');
    expect(review.request.method).toBe('POST');
    expect(review.request.headers.get('If-Match')).toBe('"4"');
    expect(review.request.body).toEqual({
      decision: 'reject',
      comment: 'Falta contrastar la fuente.',
    });
    review.flush({
      data: {
        ...proposal,
        status: 'rejected',
        version: 5,
        reviewComment: 'Falta contrastar la fuente.',
      },
    });
  });
});

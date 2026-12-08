import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { HistoricalReport } from '../../../models/historical-report.model';
import { AuthService } from '../../../services/auth.service';
import { ContentApiService } from '../../../services/content-api.service';
import { HistoricalReportApiService } from '../../../services/historical-report-api.service';
import { HistoricalReportListComponent } from './historical-report-list.component';

const ownReport: HistoricalReport = {
  id: 'report-own',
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
  sourceRefs: [],
  status: 'open',
  version: 0,
  reviewComment: '',
  reviewedAt: null,
  resolvedAt: null,
  createdAt: '2026-12-06T10:00:00.000Z',
  updatedAt: '2026-12-06T10:00:00.000Z',
};

const reviewReport: HistoricalReport = {
  ...ownReport,
  id: 'report-review',
  authorId: 'user-2',
  author: { id: 'user-2', name: 'Luis', surname: 'Gómez' },
  category: 'attribution',
  title: 'Atribución por confirmar',
};

const authStub = {
  currentUser: signal({
    id: 'user-1',
    name: 'Ana',
    surname: 'Pérez',
    email: 'ana@example.com',
    role: 'historian',
    isActive: true,
    mustChangePassword: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  }),
  canReviewContent: signal(true),
  canEditContent: signal(true),
};

const apiStub = {
  list: (scope: 'mine' | 'review') =>
    of({
      data: scope === 'review' ? [reviewReport] : [ownReport],
      meta: {
        page: 1,
        limit: 20,
        total: 1,
        totalPages: 1,
        scope,
      },
    }),
  create: () => of({ data: ownReport }),
};

const contentApiStub = {
  targets: () => of({ data: [] }),
};

async function createList() {
  await TestBed.configureTestingModule({
    imports: [HistoricalReportListComponent],
    providers: [
      provideRouter([]),
      { provide: AuthService, useValue: authStub },
      { provide: HistoricalReportApiService, useValue: apiStub },
      { provide: ContentApiService, useValue: contentApiStub },
    ],
  }).compileComponents();

  const fixture = TestBed.createComponent(HistoricalReportListComponent);
  fixture.detectChanges();
  await fixture.whenStable();
  return fixture;
}

describe('HistoricalReportListComponent', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('muestra los reportes propios con su estado y categoría', async () => {
    const fixture = await createList();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.textContent).toContain('Fecha por verificar');
    expect(element.textContent).toContain('Casa del Sol');
    expect(element.textContent).toContain('Abierto');
    expect(element.textContent).toContain('Fecha');
  });

  it('cambia a la cola de revisión y muestra reportes ajenos', async () => {
    const fixture = await createList();
    const element = fixture.nativeElement as HTMLElement;
    const reviewTab = [...element.querySelectorAll<HTMLButtonElement>('button')].find((button) =>
      button.textContent?.includes('Por revisar'),
    );

    expect(reviewTab).toBeDefined();
    reviewTab?.click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(element.textContent).toContain('Atribución por confirmar');
    expect(element.textContent).toContain('Luis Gómez');
  });
});

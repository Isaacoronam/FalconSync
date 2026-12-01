import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { EvidenceQueueItem } from '../../../models/conservation.model';
import { ConservationApiService } from '../../../services/conservation-api.service';
import { LocationApiService } from '../../../services/location-api.service';
import { EvidenceQueueComponent } from './evidence-queue.component';

const report: EvidenceQueueItem = {
  id: 'report-1',
  heritageAssetId: null,
  locationId: 'location-1',
  category: 'cracks',
  description: 'Fisuras visibles en la fachada norte del inmueble.',
  capturedAt: '2026-11-28T10:00:00.000Z',
  state: 'received',
  evidenceCount: 2,
  createdAt: '2026-11-28T10:05:00.000Z',
  updatedAt: '2026-11-28T10:05:00.000Z',
};

describe('EvidenceQueueComponent', () => {
  let reports: EvidenceQueueItem[];

  beforeEach(async () => {
    reports = [report];

    await TestBed.configureTestingModule({
      imports: [EvidenceQueueComponent],
      providers: [
        provideRouter([]),
        {
          provide: ConservationApiService,
          useValue: {
            listEvidenceQueue: vi.fn(() =>
              of({
                data: reports,
                meta: { page: 1, limit: 20, total: reports.length, hasMore: false },
              }),
            ),
            listAssets: vi.fn(() => of({ data: [] })),
          },
        },
        {
          provide: LocationApiService,
          useValue: {
            list: vi.fn(() =>
              of({ data: [{ id: 'location-1', title: 'Casa de la fachada norte' }] }),
            ),
          },
        },
      ],
    }).compileComponents();
  });

  it('muestra los reportes abiertos del personal y su enlace de aporte', () => {
    const fixture = TestBed.createComponent(EvidenceQueueComponent);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.textContent).toContain('Casa de la fachada norte');
    expect(element.textContent).toContain(report.description);
    expect(element.textContent).toContain('2 de 10 evidencia');
    expect(element.querySelector('a[href="/evidencias/report-1"]')?.textContent).toContain(
      'Aportar evidencia',
    );
  });

  it('bloquea el aporte cuando el reporte alcanzó el máximo de evidencias', () => {
    reports = [{ ...report, evidenceCount: 10 }];

    const fixture = TestBed.createComponent(EvidenceQueueComponent);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('a[href="/evidencias/report-1"]')).toBeNull();
    expect(element.textContent).toContain('alcanzó el máximo de 10 evidencias');
  });
});

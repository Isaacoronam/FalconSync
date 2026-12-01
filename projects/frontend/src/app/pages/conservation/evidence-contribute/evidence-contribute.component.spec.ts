import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { EvidenceQueueItem } from '../../../models/conservation.model';
import { ConservationApiService } from '../../../services/conservation-api.service';
import { EvidenceApiService } from '../../../services/evidence-api.service';
import { LocationApiService } from '../../../services/location-api.service';
import { EvidenceContributeComponent } from './evidence-contribute.component';

const report: EvidenceQueueItem = {
  id: 'report-1',
  heritageAssetId: null,
  locationId: 'location-1',
  category: 'moisture',
  description: 'Humedad ascendente en la fachada norte del inmueble.',
  capturedAt: '2026-11-28T10:00:00.000Z',
  state: 'triaged',
  evidenceCount: 1,
  createdAt: '2026-11-28T10:05:00.000Z',
  updatedAt: '2026-11-28T10:05:00.000Z',
};

describe('EvidenceContributeComponent', () => {
  let queueItem: EvidenceQueueItem;
  let upload: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    queueItem = { ...report };
    upload = vi.fn(() => of({ data: { id: 'evidence-1' } }));

    await TestBed.configureTestingModule({
      imports: [EvidenceContributeComponent],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { paramMap: convertToParamMap({ id: report.id }) },
          },
        },
        {
          provide: ConservationApiService,
          useValue: {
            getEvidenceQueueItem: vi.fn(() => of({ data: queueItem })),
            listAssets: vi.fn(() => of({ data: [] })),
          },
        },
        {
          provide: EvidenceApiService,
          useValue: { upload },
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

  it('muestra solo el resumen seguro del reporte', () => {
    const fixture = TestBed.createComponent(EvidenceContributeComponent);
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';

    expect(text).toContain('Casa de la fachada norte');
    expect(text).toContain(report.description);
    expect(text).toContain('1 de 10');
    expect(text).not.toContain('Reportado por');
    expect(text).not.toContain('GPS');
  });

  it('adjunta la evidencia al reporte y confirma al turista', () => {
    const fixture = TestBed.createComponent(EvidenceContributeComponent);
    fixture.detectChanges();

    const file = new File(['evidencia'], 'fachada.png', { type: 'image/png' });
    const component = fixture.componentInstance as unknown as {
      form: { controls: { purpose: { setValue(value: string): void } } };
      selectedFile: { set(value: File): void };
      upload(): void;
    };

    component.form.controls.purpose.setValue('Fotografía de la humedad observada hoy');
    component.selectedFile.set(file);
    component.upload();
    fixture.detectChanges();

    expect(upload).toHaveBeenCalledWith(
      expect.objectContaining({
        ownerType: 'Report',
        ownerId: report.id,
        purpose: 'Fotografía de la humedad observada hoy',
        file,
      }),
    );
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Evidencia adjuntada. El equipo de conservación podrá consultarla.',
    );
  });

  it('oculta el formulario cuando el reporte ya no admite evidencia', () => {
    queueItem = { ...report, evidenceCount: 10 };

    const fixture = TestBed.createComponent(EvidenceContributeComponent);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('#evidence-purpose')).toBeNull();
    expect(element.textContent).toContain('alcanzó el máximo de 10 evidencias');
  });
});

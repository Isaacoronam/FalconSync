import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  OnInit,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DatePipe } from '@angular/common';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PageSkeletonComponent } from '../../../components/ui/page-skeleton/page-skeleton.component';
import {
  EVIDENCE_CONTRIBUTION_MAX,
  EvidenceQueueItem,
  HeritageAsset,
} from '../../../models/conservation.model';
import { FalconLocation } from '../../../models/location.model';
import { ConservationApiService } from '../../../services/conservation-api.service';
import { EvidenceApiService } from '../../../services/evidence-api.service';
import { LocationApiService } from '../../../services/location-api.service';
import { apiErrorMessage } from '../../../services/utils/api-error';
import {
  DAMAGE_CATEGORY_LABELS,
  REPORT_STATE_LABELS,
} from '../../../services/utils/conservation-labels';

@Component({
  selector: 'app-evidence-contribute',
  imports: [
    DatePipe,
    PageSkeletonComponent,
    ReactiveFormsModule,
    RouterLink,
  ],
  templateUrl: './evidence-contribute.component.html',
  styleUrl: './evidence-contribute.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EvidenceContributeComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly conservationApi = inject(ConservationApiService);
  private readonly evidenceApi = inject(EvidenceApiService);
  private readonly locationApi = inject(LocationApiService);
  private readonly formBuilder = inject(NonNullableFormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  private readonly fileInput = viewChild<ElementRef<HTMLInputElement>>('fileInput');

  protected readonly categoryLabels = DAMAGE_CATEGORY_LABELS;
  protected readonly stateLabels = REPORT_STATE_LABELS;
  protected readonly maxEvidence = EVIDENCE_CONTRIBUTION_MAX;

  protected readonly item = signal<EvidenceQueueItem | null>(null);
  protected readonly assets = signal<HeritageAsset[]>([]);
  protected readonly locations = signal<FalconLocation[]>([]);
  protected readonly loading = signal(true);
  protected readonly uploading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly formError = signal<string | null>(null);
  protected readonly notice = signal<string | null>(null);
  protected readonly selectedFile = signal<File | null>(null);

  protected readonly form = this.formBuilder.group({
    purpose: [
      '',
      [Validators.required, Validators.minLength(3), Validators.maxLength(300)],
    ],
  });

  ngOnInit(): void {
    this.load();
    this.loadOptions();
  }

  protected load(): void {
    const id = this.route.snapshot.paramMap.get('id');

    if (!id) {
      this.error.set('No se indicó el reporte.');
      this.loading.set(false);
      return;
    }

    this.loading.set(true);
    this.error.set(null);

    this.conservationApi
      .getEvidenceQueueItem(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.item.set(response.data);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.error.set(apiErrorMessage(error, 'No se pudo cargar el reporte.'));
          this.loading.set(false);
        },
      });
  }

  protected onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.selectedFile.set(input.files?.[0] ?? null);
  }

  protected upload(): void {
    const item = this.item();

    if (!item || this.uploading()) {
      return;
    }

    if (!this.canUpload()) {
      this.formError.set('Este reporte ya alcanzó el máximo de evidencias.');
      return;
    }

    const file = this.selectedFile();

    if (!file) {
      this.formError.set('Selecciona un archivo de evidencia.');
      return;
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.formError.set('Describe el motivo de la evidencia con al menos 3 caracteres.');
      return;
    }

    this.uploading.set(true);
    this.formError.set(null);
    this.notice.set(null);

    this.evidenceApi
      .upload({
        ownerType: 'Report',
        ownerId: item.id,
        purpose: this.form.controls.purpose.value.trim(),
        file,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.uploading.set(false);
          this.form.reset();
          this.selectedFile.set(null);
          this.resetFileInput();
          this.item.update((current) =>
            current ? { ...current, evidenceCount: current.evidenceCount + 1 } : current,
          );
          this.notice.set(
            'Evidencia adjuntada. El equipo de conservación podrá consultarla.',
          );
        },
        error: (error: unknown) => {
          this.uploading.set(false);
          this.formError.set(apiErrorMessage(error, 'No se pudo adjuntar la evidencia.'));
        },
      });
  }

  protected targetLabel(): string {
    const item = this.item();

    if (!item) {
      return '';
    }

    if (item.heritageAssetId) {
      return (
        this.assets().find((asset) => asset.id === item.heritageAssetId)?.name ??
        'Activo patrimonial'
      );
    }

    return (
      this.locations().find((location) => location.id === item.locationId)?.title ??
      'Punto de interés'
    );
  }

  protected stateClass(state: string): string {
    return `conservation-badge conservation-badge--${state}`;
  }

  protected canUpload(): boolean {
    const item = this.item();
    return Boolean(item && item.evidenceCount < this.maxEvidence);
  }

  private resetFileInput(): void {
    const input = this.fileInput()?.nativeElement;

    if (input) {
      input.value = '';
    }
  }

  private loadOptions(): void {
    this.locationApi
      .list({ limit: 100 })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => this.locations.set(response.data),
        error: () => this.locations.set([]),
      });

    this.conservationApi
      .listAssets()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => this.assets.set(response.data),
        error: () => this.assets.set([]),
      });
  }
}

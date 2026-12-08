import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DatePipe } from '@angular/common';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { PageSkeletonComponent } from '../../../components/ui/page-skeleton/page-skeleton.component';
import {
  DAMAGE_CATEGORIES,
  AdminReport,
  DamageCategory,
  HeritageAsset,
  Report,
} from '../../../models/conservation.model';
import { FalconLocation } from '../../../models/location.model';
import { AuthService } from '../../../services/auth.service';
import { ConservationApiService } from '../../../services/conservation-api.service';
import { EvidenceApiService } from '../../../services/evidence-api.service';
import { LocationApiService } from '../../../services/location-api.service';
import { apiErrorMessage } from '../../../services/utils/api-error';
import {
  DAMAGE_CATEGORY_LABELS,
  REPORT_STATE_LABELS,
  shortId,
} from '../../../services/utils/conservation-labels';

const MAX_FILES = 10;
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const ALLOWED_FILE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);

@Component({
  selector: 'app-report-list',
  imports: [DatePipe, ReactiveFormsModule, RouterLink, PageSkeletonComponent],
  templateUrl: './report-list.component.html',
  styleUrl: './report-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReportListComponent implements OnInit {
  private readonly conservationApi = inject(ConservationApiService);
  private readonly evidenceApi = inject(EvidenceApiService);
  private readonly locationApi = inject(LocationApiService);
  private readonly formBuilder = inject(NonNullableFormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);

  protected readonly auth = inject(AuthService);
  protected readonly categories = DAMAGE_CATEGORIES;
  protected readonly categoryLabels = DAMAGE_CATEGORY_LABELS;
  protected readonly stateLabels = REPORT_STATE_LABELS;
  protected readonly shortId = shortId;

  protected readonly reports = signal<Report[]>([]);
  protected readonly locations = signal<FalconLocation[]>([]);
  protected readonly assets = signal<HeritageAsset[]>([]);
  protected readonly loading = signal(true);
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly formError = signal<string | null>(null);
  protected readonly fileError = signal<string | null>(null);
  protected readonly selectedFiles = signal<File[]>([]);
  protected readonly hasMore = signal(false);
  protected readonly page = signal(1);

  protected readonly adminReports = signal<AdminReport[]>([]);
  protected readonly adminDeleted = signal(false);
  protected readonly adminLoading = signal(false);
  protected readonly adminError = signal<string | null>(null);
  protected readonly adminNotice = signal<string | null>(null);
  protected readonly adminBusy = signal<string | null>(null);

  protected readonly form = this.formBuilder.group({
    targetType: ['location'],
    locationId: [''],
    assetId: [''],
    category: ['cracks' as DamageCategory],
    description: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(2000)]],
    capturedAt: [''],
  });

  protected readonly moderationForm = this.formBuilder.group({
    reason: [''],
  });

  ngOnInit(): void {
    this.loadReports(1);
    this.loadOptions();

    if (this.auth.canDeleteReports()) {
      this.loadAdminReports(false);
    }
  }

  protected loadReports(page: number): void {
    this.loading.set(true);
    this.error.set(null);

    this.conservationApi
      .listMyReports(page)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.reports.update((current) =>
            page === 1 ? response.data : [...current, ...response.data],
          );
          this.page.set(response.meta.page);
          this.hasMore.set(response.meta.hasMore);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.error.set(apiErrorMessage(error, 'No se pudieron cargar tus reportes.'));
          this.loading.set(false);
        },
      });
  }

  protected async submit(): Promise<void> {
    if (!this.auth.canCreateReport()) {
      this.formError.set('Tu cuenta no tiene permiso para crear reportes.');
      return;
    }

    const values = this.form.getRawValue();

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.formError.set('Completa la categoría y una descripción de al menos 10 caracteres.');
      return;
    }

    if (values.targetType === 'location' && !values.locationId) {
      this.formError.set('Selecciona el punto de interés sobre el que reportas.');
      return;
    }

    if (values.targetType === 'asset' && !values.assetId) {
      this.formError.set('Selecciona el activo patrimonial sobre el que reportas.');
      return;
    }

    this.submitting.set(true);
    this.formError.set(null);

    try {
      const response = await firstValueFrom(
        this.conservationApi.createReport({
          locationId: values.targetType === 'location' ? values.locationId : undefined,
          heritageAssetId: values.targetType === 'asset' ? values.assetId : undefined,
          category: values.category,
          description: values.description.trim(),
          capturedAt: values.capturedAt ? new Date(values.capturedAt).toISOString() : undefined,
        }),
      );

      const failedFiles: string[] = [];

      for (const file of this.selectedFiles()) {
        try {
          await firstValueFrom(
            this.evidenceApi.upload({
              ownerType: 'Report',
              ownerId: response.data.id,
              purpose: 'Evidencia adjunta al crear el reporte',
              file,
            }),
          );
        } catch {
          failedFiles.push(file.name);
        }
      }

      this.submitting.set(false);
      this.selectedFiles.set([]);
      void this.router.navigate(['/reportes', response.data.id], {
        queryParams: failedFiles.length ? { evidencia: 'parcial' } : {},
      });
    } catch (error: unknown) {
      this.submitting.set(false);
      this.formError.set(apiErrorMessage(error, 'No se pudo crear el reporte.'));
    }
  }

  protected onFilesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    input.value = '';
    this.selectedFiles.set([]);
    this.fileError.set(null);

    if (files.length > MAX_FILES) {
      this.fileError.set(`Puedes adjuntar como máximo ${MAX_FILES} archivos.`);
      return;
    }

    const invalidType = files.find((file) => !ALLOWED_FILE_TYPES.has(file.type));

    if (invalidType) {
      this.fileError.set(`${invalidType.name}: solo se admiten imágenes JPEG, PNG, WebP o PDF.`);
      return;
    }

    const tooLarge = files.find((file) => file.size > MAX_FILE_BYTES);

    if (tooLarge) {
      this.fileError.set(`${tooLarge.name} supera el máximo de 10 MB.`);
      return;
    }

    this.selectedFiles.set(files);
  }

  protected removeFile(index: number): void {
    this.selectedFiles.update((files) => files.filter((_, position) => position !== index));
  }

  protected loadAdminReports(deleted: boolean): void {
    this.adminDeleted.set(deleted);
    this.adminLoading.set(true);
    this.adminError.set(null);
    this.adminNotice.set(null);

    this.conservationApi
      .listAdminReports(deleted, 1, 50)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.adminReports.set(response.data);
          this.adminLoading.set(false);
        },
        error: (error: unknown) => {
          this.adminReports.set([]);
          this.adminError.set(apiErrorMessage(error, 'No se pudo cargar la moderación.'));
          this.adminLoading.set(false);
        },
      });
  }

  protected deleteReport(report: AdminReport): void {
    const reason = this.moderationForm.controls.reason.value.trim();

    if (reason.length < 5) {
      this.adminError.set('Indica un motivo de eliminación de al menos 5 caracteres.');
      return;
    }

    this.adminBusy.set(report.id);
    this.adminError.set(null);
    this.adminNotice.set(null);

    this.conservationApi
      .deleteReport(report.id, report.version, reason)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.adminBusy.set(null);
          this.adminNotice.set('Reporte eliminado. Puedes restaurarlo desde la papelera.');
          this.loadAdminReports(false);
        },
        error: (error: unknown) => {
          this.adminBusy.set(null);
          this.adminError.set(apiErrorMessage(error, 'No se pudo eliminar el reporte.'));
        },
      });
  }

  protected restoreReport(report: AdminReport): void {
    this.adminBusy.set(report.id);
    this.adminError.set(null);
    this.adminNotice.set(null);

    this.conservationApi
      .restoreReport(report.id, report.version)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.adminBusy.set(null);
          this.adminNotice.set('Reporte restaurado.');
          this.loadAdminReports(true);
        },
        error: (error: unknown) => {
          this.adminBusy.set(null);
          this.adminError.set(apiErrorMessage(error, 'No se pudo restaurar el reporte.'));
        },
      });
  }

  protected stateClass(state: string): string {
    return `conservation-badge conservation-badge--${state}`;
  }

  protected targetLabel(report: Report | AdminReport): string {
    if (report.heritageAssetId) {
      const asset = this.assets().find((item) => item.id === report.heritageAssetId);
      return asset?.name ?? 'Activo patrimonial';
    }

    const location = this.locations().find((item) => item.id === report.locationId);
    return location?.title ?? 'Punto de interés';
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

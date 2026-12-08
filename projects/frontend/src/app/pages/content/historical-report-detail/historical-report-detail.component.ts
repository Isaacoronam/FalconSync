import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PageSkeletonComponent } from '../../../components/ui/page-skeleton/page-skeleton.component';
import {
  HistoricalReport,
  HistoricalReportCategory,
  HistoricalReportDecision,
  HistoricalReportPriority,
} from '../../../models/historical-report.model';
import { AuthService } from '../../../services/auth.service';
import { HistoricalReportApiService } from '../../../services/historical-report-api.service';
import { apiErrorMessage } from '../../../services/utils/api-error';
import {
  HISTORICAL_REPORT_CATEGORY_LABELS,
  HISTORICAL_REPORT_PRIORITY_LABELS,
  HISTORICAL_REPORT_STATUS_LABELS,
  formatHistoricalReportDate,
  historicalReportPriorityBadgeClass,
  historicalReportPersonName,
  historicalReportSourcesText,
  historicalReportStatusBadgeClass,
  parseHistoricalReportSources,
} from '../../../services/utils/historical-report-labels';

@Component({
  selector: 'app-historical-report-detail',
  imports: [PageSkeletonComponent, ReactiveFormsModule, RouterLink],
  templateUrl: './historical-report-detail.component.html',
  styleUrl: './historical-report-detail.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HistoricalReportDetailComponent implements OnInit {
  private readonly historicalApi = inject(HistoricalReportApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly formBuilder = inject(NonNullableFormBuilder);

  protected readonly auth = inject(AuthService);
  protected readonly categoryLabels = HISTORICAL_REPORT_CATEGORY_LABELS;
  protected readonly statusLabels = HISTORICAL_REPORT_STATUS_LABELS;
  protected readonly priorityLabels = HISTORICAL_REPORT_PRIORITY_LABELS;
  protected readonly categoryOptions = (
    Object.entries(HISTORICAL_REPORT_CATEGORY_LABELS) as Array<[HistoricalReportCategory, string]>
  ).map(([value, label]) => ({ value, label }));
  protected readonly priorityOptions = (
    Object.entries(HISTORICAL_REPORT_PRIORITY_LABELS) as Array<[HistoricalReportPriority, string]>
  ).map(([value, label]) => ({ value, label }));
  protected readonly authorName = historicalReportPersonName;
  protected readonly formatDate = formatHistoricalReportDate;
  protected readonly statusBadgeClass = historicalReportStatusBadgeClass;
  protected readonly priorityBadgeClass = historicalReportPriorityBadgeClass;

  protected readonly report = signal<HistoricalReport | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly notice = signal<string | null>(null);
  protected readonly editing = signal(false);
  protected readonly reviewOpen = signal(false);
  protected readonly saving = signal(false);
  protected readonly reviewing = signal(false);

  protected readonly editForm = this.formBuilder.group({
    category: ['date' as HistoricalReportCategory, Validators.required],
    priority: ['normal' as HistoricalReportPriority],
    title: ['', [Validators.required, Validators.minLength(5), Validators.maxLength(120)]],
    description: ['', [Validators.required, Validators.minLength(20), Validators.maxLength(2000)]],
    sourceRefsText: ['', Validators.maxLength(3000)],
  });

  protected readonly reviewForm = this.formBuilder.group({
    comment: ['', Validators.maxLength(1000)],
  });

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');

    if (!id) {
      this.error.set('No se indicó el reporte documental.');
      this.loading.set(false);
      return;
    }

    const notice = this.route.snapshot.queryParamMap.get('aviso');

    if (notice === 'creado') {
      this.notice.set(
        'Reporte creado. Otro historiador debe revisarlo antes de corregir la ficha.',
      );
    } else if (notice === 'actualizado') {
      this.notice.set('Reporte actualizado.');
    }

    this.load(id);
  }

  protected isAuthor(): boolean {
    return this.report()?.author?.id === this.auth.currentUser()?.id;
  }

  protected canEdit(): boolean {
    const report = this.report();

    return (
      !!report && this.isAuthor() && (report.status === 'open' || report.status === 'rejected')
    );
  }

  protected canReview(): boolean {
    const report = this.report();

    return !!report && report.status === 'open' && !this.isAuthor() && this.auth.canReviewContent();
  }

  protected canCreateProposal(): boolean {
    const report = this.report();

    return (
      !!report && report.status === 'accepted' && (this.isAuthor() || this.auth.canReviewContent())
    );
  }

  protected toggleEdit(): void {
    if (!this.editing()) {
      this.populateEditForm();
      this.reviewOpen.set(false);
    }

    this.editing.update((open) => !open);
    this.error.set(null);
  }

  protected toggleReview(): void {
    this.reviewOpen.update((open) => !open);
    this.editing.set(false);
    this.error.set(null);
  }

  protected save(): void {
    const report = this.report();

    if (!report || this.saving()) {
      return;
    }

    if (this.editForm.invalid) {
      this.editForm.markAllAsTouched();
      this.error.set('Revisa los campos marcados antes de guardar.');
      return;
    }

    const values = this.editForm.getRawValue();
    const parsedSources = parseHistoricalReportSources(values.sourceRefsText);

    if (parsedSources.error) {
      this.error.set(parsedSources.error);
      return;
    }

    this.saving.set(true);
    this.error.set(null);
    this.notice.set(null);

    this.historicalApi
      .update(
        report.id,
        {
          category: values.category,
          priority: values.priority,
          title: values.title.trim(),
          description: values.description.trim(),
          sourceRefs: parsedSources.sources,
        },
        report.version,
      )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.saving.set(false);
          this.editing.set(false);
          this.applyReport(response.data);
          this.notice.set('Reporte actualizado.');
        },
        error: (error: unknown) => {
          this.saving.set(false);
          this.error.set(apiErrorMessage(error, 'No se pudo actualizar el reporte documental.'));
        },
      });
  }

  protected review(decision: HistoricalReportDecision): void {
    const report = this.report();

    if (!report || this.reviewing()) {
      return;
    }

    const comment = this.reviewForm.controls.comment.value.trim();

    if (decision === 'reject' && comment.length < 10) {
      this.error.set('Explica en al menos 10 caracteres por qué rechazas el reporte.');
      return;
    }

    this.reviewing.set(true);
    this.error.set(null);
    this.notice.set(null);

    this.historicalApi
      .review(report.id, decision, comment, report.version)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.reviewing.set(false);
          this.reviewOpen.set(false);
          this.applyReport(response.data);
          this.notice.set(
            decision === 'accept'
              ? 'Reporte aceptado. Ya se puede preparar una propuesta editorial sobre la ficha.'
              : 'Reporte rechazado. El autor recibirá el comentario de revisión.',
          );
        },
        error: (error: unknown) => {
          this.reviewing.set(false);
          this.error.set(
            apiErrorMessage(
              error,
              decision === 'accept'
                ? 'No se pudo aceptar el reporte documental.'
                : 'No se pudo rechazar el reporte documental.',
            ),
          );
        },
      });
  }

  private load(id: string): void {
    this.loading.set(true);
    this.error.set(null);

    this.historicalApi
      .get(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.applyReport(response.data);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.error.set(
            apiErrorMessage(error, 'No se pudo cargar el reporte histórico-documental.'),
          );
          this.loading.set(false);
        },
      });
  }

  private applyReport(report: HistoricalReport): void {
    this.report.set(report);
    this.reviewForm.controls.comment.setValue(report.reviewComment ?? '');
  }

  private populateEditForm(): void {
    const report = this.report();

    if (!report) {
      return;
    }

    this.editForm.reset({
      category: report.category,
      priority: report.priority,
      title: report.title,
      description: report.description,
      sourceRefsText: historicalReportSourcesText(report.sourceRefs),
    });
  }
}

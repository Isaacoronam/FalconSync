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
import { RouterLink } from '@angular/router';
import { PageSkeletonComponent } from '../../../components/ui/page-skeleton/page-skeleton.component';
import { ContentTarget } from '../../../models/content.model';
import {
  HistoricalReport,
  HistoricalReportCategory,
  HistoricalReportListMeta,
  HistoricalReportPriority,
  HistoricalReportStatus,
} from '../../../models/historical-report.model';
import { AuthService } from '../../../services/auth.service';
import { ContentApiService } from '../../../services/content-api.service';
import { HistoricalReportApiService } from '../../../services/historical-report-api.service';
import { apiErrorMessage } from '../../../services/utils/api-error';
import {
  HISTORICAL_REPORT_CATEGORY_LABELS,
  HISTORICAL_REPORT_PRIORITY_LABELS,
  HISTORICAL_REPORT_STATUS_LABELS,
  formatHistoricalReportDate,
  historicalReportPriorityBadgeClass,
  historicalReportPersonName,
  historicalReportStatusBadgeClass,
  parseHistoricalReportSources,
} from '../../../services/utils/historical-report-labels';

type ReportTab = 'mine' | 'review';

@Component({
  selector: 'app-historical-report-list',
  imports: [PageSkeletonComponent, ReactiveFormsModule, RouterLink],
  templateUrl: './historical-report-list.component.html',
  styleUrl: './historical-report-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HistoricalReportListComponent implements OnInit {
  private readonly historicalApi = inject(HistoricalReportApiService);
  private readonly contentApi = inject(ContentApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly formBuilder = inject(NonNullableFormBuilder);

  protected readonly auth = inject(AuthService);
  protected readonly categoryLabels = HISTORICAL_REPORT_CATEGORY_LABELS;
  protected readonly statusLabels = HISTORICAL_REPORT_STATUS_LABELS;
  protected readonly priorityLabels = HISTORICAL_REPORT_PRIORITY_LABELS;
  protected readonly authorName = historicalReportPersonName;
  protected readonly formatDate = formatHistoricalReportDate;
  protected readonly statusBadgeClass = historicalReportStatusBadgeClass;
  protected readonly priorityBadgeClass = historicalReportPriorityBadgeClass;

  protected readonly statusOptions: Array<{
    value: HistoricalReportStatus | 'all';
    label: string;
  }> = [
    { value: 'all', label: 'Todos los estados' },
    { value: 'open', label: HISTORICAL_REPORT_STATUS_LABELS.open },
    { value: 'accepted', label: HISTORICAL_REPORT_STATUS_LABELS.accepted },
    { value: 'rejected', label: HISTORICAL_REPORT_STATUS_LABELS.rejected },
    { value: 'resolved', label: HISTORICAL_REPORT_STATUS_LABELS.resolved },
  ];
  protected readonly categoryOptions: Array<{
    value: HistoricalReportCategory | 'all';
    label: string;
  }> = [
    { value: 'all', label: 'Todas las categorías' },
    ...(
      Object.entries(HISTORICAL_REPORT_CATEGORY_LABELS) as Array<[HistoricalReportCategory, string]>
    ).map(([value, label]) => ({ value, label })),
  ];
  protected readonly priorityOptions: Array<{
    value: HistoricalReportPriority | 'all';
    label: string;
  }> = [
    { value: 'all', label: 'Todas las prioridades' },
    { value: 'high', label: HISTORICAL_REPORT_PRIORITY_LABELS.high },
    { value: 'normal', label: HISTORICAL_REPORT_PRIORITY_LABELS.normal },
    { value: 'low', label: HISTORICAL_REPORT_PRIORITY_LABELS.low },
  ];

  protected readonly tab = signal<ReportTab>('mine');
  protected readonly filter = this.formBuilder.group({
    status: ['all' as HistoricalReportStatus | 'all'],
    category: ['all' as HistoricalReportCategory | 'all'],
    priority: ['all' as HistoricalReportPriority | 'all'],
  });
  protected readonly reports = signal<HistoricalReport[]>([]);
  protected readonly meta = signal<HistoricalReportListMeta>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
    scope: 'mine',
  });
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly notice = signal<string | null>(null);
  protected readonly formOpen = signal(false);
  protected readonly creating = signal(false);
  protected readonly targets = signal<ContentTarget[]>([]);

  protected readonly createForm = this.formBuilder.group({
    locationId: ['', Validators.required],
    category: ['date' as HistoricalReportCategory, Validators.required],
    priority: ['normal' as HistoricalReportPriority],
    title: ['', [Validators.required, Validators.minLength(5), Validators.maxLength(120)]],
    description: ['', [Validators.required, Validators.minLength(20), Validators.maxLength(2000)]],
    sourceRefsText: ['', Validators.maxLength(3000)],
  });

  ngOnInit(): void {
    this.load(1);
  }

  protected setTab(tab: ReportTab): void {
    if (this.tab() === tab) {
      return;
    }

    this.tab.set(tab);
    this.load(1);
  }

  protected applyFilters(): void {
    this.load(1);
  }

  protected clearFilters(): void {
    this.filter.reset({ status: 'all', category: 'all', priority: 'all' });
    this.load(1);
  }

  protected goToPage(page: number): void {
    if (page < 1 || page > this.meta().totalPages || page === this.meta().page) {
      return;
    }

    this.load(page);
  }

  protected toggleCreateForm(): void {
    const opening = !this.formOpen();
    this.formOpen.set(opening);
    this.error.set(null);
    this.notice.set(null);

    if (opening && this.targets().length === 0) {
      this.loadTargets();
    }
  }

  protected createReport(): void {
    if (this.creating()) {
      return;
    }

    if (this.createForm.invalid) {
      this.createForm.markAllAsTouched();
      this.error.set('Revisa los campos marcados antes de crear el reporte.');
      return;
    }

    const values = this.createForm.getRawValue();
    const parsedSources = parseHistoricalReportSources(values.sourceRefsText);

    if (parsedSources.error) {
      this.error.set(parsedSources.error);
      return;
    }

    this.creating.set(true);
    this.error.set(null);
    this.notice.set(null);

    this.historicalApi
      .create({
        locationId: values.locationId,
        category: values.category,
        priority: values.priority,
        title: values.title.trim(),
        description: values.description.trim(),
        sourceRefs: parsedSources.sources,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.creating.set(false);
          this.formOpen.set(false);
          this.tab.set('mine');
          this.createForm.reset({
            locationId: '',
            category: 'date',
            priority: 'normal',
            title: '',
            description: '',
            sourceRefsText: '',
          });
          this.notice.set(
            `Reporte «${response.data.title}» creado. Otro historiador debe revisarlo antes de corregir la ficha.`,
          );
          this.load(1);
        },
        error: (error: unknown) => {
          this.creating.set(false);
          this.error.set(apiErrorMessage(error, 'No se pudo crear el reporte documental.'));
        },
      });
  }

  private load(page: number): void {
    this.loading.set(true);
    this.error.set(null);

    this.historicalApi
      .list(this.tab(), {
        ...this.filter.getRawValue(),
        page,
        limit: this.meta().limit,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.reports.set(response.data);
          this.meta.set(response.meta);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.error.set(
            apiErrorMessage(error, 'No se pudieron cargar los reportes documentales.'),
          );
          this.loading.set(false);
        },
      });
  }

  private loadTargets(): void {
    this.contentApi
      .targets()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ data }) => this.targets.set(data),
        error: (error: unknown) => {
          this.error.set(
            apiErrorMessage(error, 'No se pudieron cargar los puntos de interés publicados.'),
          );
        },
      });
  }
}

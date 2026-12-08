import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { PageSkeletonComponent } from '../../../components/ui/page-skeleton/page-skeleton.component';
import {
  ContentListMeta,
  ContentProposalStatus,
  ContentProposalSummary,
} from '../../../models/content.model';
import { AuthService } from '../../../services/auth.service';
import { ContentApiService } from '../../../services/content-api.service';
import { apiErrorMessage } from '../../../services/utils/api-error';
import {
  CONTENT_STATUS_LABELS,
  contentAuthorName,
  contentStatusBadgeClass,
  formatContentDate,
} from '../../../services/utils/content-labels';

type ContentTab = 'mine' | 'review';

@Component({
  selector: 'app-content-list',
  imports: [PageSkeletonComponent, ReactiveFormsModule, RouterLink],
  templateUrl: './content-list.component.html',
  styleUrl: './content-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ContentListComponent implements OnInit {
  private readonly contentApi = inject(ContentApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly formBuilder = inject(NonNullableFormBuilder);

  protected readonly auth = inject(AuthService);
  protected readonly statusLabels = CONTENT_STATUS_LABELS;
  protected readonly authorName = contentAuthorName;
  protected readonly formatDate = formatContentDate;
  protected readonly statusBadgeClass = contentStatusBadgeClass;
  protected readonly statusOptions: Array<{
    value: ContentProposalStatus | 'all';
    label: string;
  }> = [
    { value: 'all', label: 'Todos los estados' },
    { value: 'draft', label: CONTENT_STATUS_LABELS.draft },
    { value: 'submitted', label: CONTENT_STATUS_LABELS.submitted },
    { value: 'approved', label: CONTENT_STATUS_LABELS.approved },
    { value: 'rejected', label: CONTENT_STATUS_LABELS.rejected },
  ];
  protected readonly tab = signal<ContentTab>('mine');
  protected readonly filter = this.formBuilder.group({
    status: ['all' as ContentProposalStatus | 'all'],
  });
  protected readonly proposals = signal<ContentProposalSummary[]>([]);
  protected readonly meta = signal<ContentListMeta>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
    scope: 'mine',
  });
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  ngOnInit(): void {
    this.load(1);
  }

  protected setTab(tab: ContentTab): void {
    if (this.tab() === tab) {
      return;
    }

    this.tab.set(tab);
    this.filter.reset({ status: 'all' });
    this.load(1);
  }

  protected applyFilters(): void {
    this.load(1);
  }

  protected clearFilters(): void {
    this.filter.reset({ status: 'all' });
    this.load(1);
  }

  protected goToPage(page: number): void {
    if (page < 1 || page > this.meta().totalPages || page === this.meta().page) {
      return;
    }

    this.load(page);
  }

  private load(page: number): void {
    this.loading.set(true);
    this.error.set(null);

    this.contentApi
      .list(this.tab(), this.filter.getRawValue().status, page, this.meta().limit)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.proposals.set(response.data);
          this.meta.set(response.meta);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.error.set(
            apiErrorMessage(error, 'No se pudieron cargar las propuestas editoriales.'),
          );
          this.loading.set(false);
        },
      });
  }
}

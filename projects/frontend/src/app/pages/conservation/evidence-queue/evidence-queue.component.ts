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
import { RouterLink } from '@angular/router';
import { PageSkeletonComponent } from '../../../components/ui/page-skeleton/page-skeleton.component';
import {
  EVIDENCE_CONTRIBUTION_MAX,
  EvidenceQueueItem,
  HeritageAsset,
} from '../../../models/conservation.model';
import { FalconLocation } from '../../../models/location.model';
import { ConservationApiService } from '../../../services/conservation-api.service';
import { LocationApiService } from '../../../services/location-api.service';
import { apiErrorMessage } from '../../../services/utils/api-error';
import {
  DAMAGE_CATEGORY_LABELS,
  REPORT_STATE_LABELS,
} from '../../../services/utils/conservation-labels';

@Component({
  selector: 'app-evidence-queue',
  imports: [DatePipe, RouterLink, PageSkeletonComponent],
  templateUrl: './evidence-queue.component.html',
  styleUrl: './evidence-queue.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EvidenceQueueComponent implements OnInit {
  private readonly conservationApi = inject(ConservationApiService);
  private readonly locationApi = inject(LocationApiService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly categoryLabels = DAMAGE_CATEGORY_LABELS;
  protected readonly stateLabels = REPORT_STATE_LABELS;
  protected readonly maxEvidence = EVIDENCE_CONTRIBUTION_MAX;

  protected readonly items = signal<EvidenceQueueItem[]>([]);
  protected readonly assets = signal<HeritageAsset[]>([]);
  protected readonly locations = signal<FalconLocation[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly hasMore = signal(false);
  protected readonly page = signal(1);

  ngOnInit(): void {
    this.load(1);
    this.loadOptions();
  }

  protected load(page: number): void {
    this.loading.set(true);
    this.error.set(null);

    this.conservationApi
      .listEvidenceQueue(page)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.items.update((current) =>
            page === 1 ? response.data : [...current, ...response.data],
          );
          this.page.set(response.meta.page);
          this.hasMore.set(response.meta.hasMore);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.error.set(
            apiErrorMessage(error, 'No se pudieron cargar los reportes abiertos.'),
          );
          this.loading.set(false);
        },
      });
  }

  protected targetLabel(item: EvidenceQueueItem): string {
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

  protected canContribute(item: EvidenceQueueItem): boolean {
    return item.evidenceCount < this.maxEvidence;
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

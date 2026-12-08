import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PageSkeletonComponent } from '../../../../components/ui/page-skeleton/page-skeleton.component';
import { HeritageAsset } from '../../../../models/heritage-asset.model';
import { HeritageAssetApiService } from '../../../../services/heritage-asset-api.service';
import { apiErrorMessage } from '../../../../services/utils/api-error';
import {
  HERITAGE_ASSET_STATUS_LABELS,
  HERITAGE_ASSET_TYPE_LABELS,
  PROTECTION_LEVEL_LABELS,
  UNESCO_STATUS_LABELS,
  formatHeritageAssetDate,
} from '../../../../services/utils/heritage-asset-labels';

@Component({
  selector: 'app-admin-asset-list',
  imports: [PageSkeletonComponent, RouterLink],
  templateUrl: './admin-asset-list.component.html',
  styleUrl: './admin-asset-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminAssetListComponent implements OnInit {
  private readonly api = inject(HeritageAssetApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly typeLabels = HERITAGE_ASSET_TYPE_LABELS;
  protected readonly unescoLabels = UNESCO_STATUS_LABELS;
  protected readonly protectionLabels = PROTECTION_LEVEL_LABELS;
  protected readonly statusLabels = HERITAGE_ASSET_STATUS_LABELS;
  protected readonly formatDate = formatHeritageAssetDate;

  protected readonly assets = signal<HeritageAsset[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly notice = signal<string | null>(null);

  ngOnInit(): void {
    const aviso = this.route.snapshot.queryParamMap.get('aviso');

    if (aviso === 'actualizado') {
      this.notice.set('Activo actualizado. La nueva versión quedó registrada.');
    }

    this.load();
  }

  private load(): void {
    this.loading.set(true);
    this.error.set(null);

    this.api
      .list()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ data }) => {
          this.assets.set(data);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.error.set(
            apiErrorMessage(error, 'No se pudieron cargar los activos patrimoniales.'),
          );
          this.loading.set(false);
        },
      });
  }
}

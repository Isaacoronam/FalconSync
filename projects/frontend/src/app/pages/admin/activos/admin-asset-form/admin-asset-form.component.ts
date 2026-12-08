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
import { forkJoin } from 'rxjs';
import { PageSkeletonComponent } from '../../../../components/ui/page-skeleton/page-skeleton.component';
import {
  HeritageAsset,
  HeritageAssetType,
  HeritageAssetUpdatePayload,
  HeritageAssetVersion,
  ProtectionLevel,
  UnescoStatus,
} from '../../../../models/heritage-asset.model';
import { HeritageAssetApiService } from '../../../../services/heritage-asset-api.service';
import { apiErrorMessage } from '../../../../services/utils/api-error';
import {
  HERITAGE_ASSET_TYPE_LABELS,
  PROTECTION_LEVEL_LABELS,
  UNESCO_STATUS_LABELS,
  formatHeritageAssetDate,
  heritageAssetActorName,
  heritageAssetChangedFieldsLabel,
  heritageAssetSourceRefsText,
  parseHeritageAssetSourceRefs,
} from '../../../../services/utils/heritage-asset-labels';

@Component({
  selector: 'app-admin-asset-form',
  imports: [PageSkeletonComponent, ReactiveFormsModule, RouterLink],
  templateUrl: './admin-asset-form.component.html',
  styleUrl: './admin-asset-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminAssetFormComponent implements OnInit {
  private readonly api = inject(HeritageAssetApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly formBuilder = inject(NonNullableFormBuilder);

  protected readonly typeOptions = Object.entries(HERITAGE_ASSET_TYPE_LABELS) as Array<
    [HeritageAssetType, string]
  >;
  protected readonly unescoOptions = Object.entries(UNESCO_STATUS_LABELS) as Array<
    [UnescoStatus, string]
  >;
  protected readonly protectionOptions = Object.entries(PROTECTION_LEVEL_LABELS) as Array<
    [ProtectionLevel, string]
  >;
  protected readonly formatDate = formatHeritageAssetDate;
  protected readonly changedFieldsLabel = heritageAssetChangedFieldsLabel;
  protected readonly actorName = heritageAssetActorName;

  protected readonly asset = signal<HeritageAsset | null>(null);
  protected readonly versions = signal<HeritageAssetVersion[]>([]);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly notice = signal<string | null>(null);
  protected readonly geometryType = signal<'Point' | 'Polygon' | null>(null);

  protected readonly form = this.formBuilder.group({
    name: ['', [Validators.required, Validators.maxLength(160)]],
    type: ['building' as HeritageAssetType, Validators.required],
    unescoStatus: ['unknown' as UnescoStatus, Validators.required],
    protectionLevel: ['unknown' as ProtectionLevel, Validators.required],
    address: ['', Validators.maxLength(240)],
    description: ['', Validators.maxLength(5000)],
    sourceRefsText: ['', Validators.maxLength(5500)],
    latitude: [0, [Validators.min(-90), Validators.max(90)]],
    longitude: [0, [Validators.min(-180), Validators.max(180)]],
    changeReason: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(500)]],
  });

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');

    if (!id) {
      this.error.set('No se indicó el activo patrimonial.');
      this.loading.set(false);
      return;
    }

    this.load(id);
  }

  protected isPolygon(): boolean {
    return this.geometryType() === 'Polygon';
  }

  protected save(): void {
    const current = this.asset();

    if (!current || this.saving()) {
      return;
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.error.set('Revisa los campos marcados antes de guardar.');
      return;
    }

    const parsedSources = parseHeritageAssetSourceRefs(this.form.controls.sourceRefsText.value);

    if (parsedSources.error) {
      this.error.set(parsedSources.error);
      return;
    }

    const values = this.form.getRawValue();
    const payload: HeritageAssetUpdatePayload = {
      name: values.name.trim(),
      type: values.type,
      unescoStatus: values.unescoStatus,
      protectionLevel: values.protectionLevel,
      address: values.address.trim(),
      description: values.description.trim(),
      sourceRefs: parsedSources.sources,
      changeReason: values.changeReason.trim(),
    };

    if (this.geometryType() === 'Point') {
      payload.geometry = {
        type: 'Point',
        coordinates: [Number(values.longitude), Number(values.latitude)],
      };
    }

    this.saving.set(true);
    this.error.set(null);
    this.notice.set(null);

    this.api
      .update(current.id, payload, current.version)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ data }) => {
          this.saving.set(false);
          this.applyAsset(data);
          this.notice.set(`Activo actualizado a la versión ${data.version}.`);
          this.loadVersions(data.id);
        },
        error: (error: unknown) => {
          this.saving.set(false);
          this.error.set(apiErrorMessage(error, 'No se pudo actualizar el activo patrimonial.'));
        },
      });
  }

  protected snapshotJson(version: HeritageAssetVersion): string {
    return JSON.stringify(version.snapshot, null, 2);
  }

  private load(id: string): void {
    this.loading.set(true);
    this.error.set(null);

    forkJoin({
      asset: this.api.get(id),
      versions: this.api.versions(id),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ asset, versions }) => {
          this.versions.set(versions.data);
          this.applyAsset(asset.data);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.error.set(apiErrorMessage(error, 'No se pudo cargar el activo patrimonial.'));
          this.loading.set(false);
        },
      });
  }

  private loadVersions(id: string): void {
    this.api
      .versions(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ data }) => this.versions.set(data),
        error: (error: unknown) => {
          this.error.set(apiErrorMessage(error, 'No se pudo cargar el historial de versiones.'));
        },
      });
  }

  private applyAsset(asset: HeritageAsset): void {
    this.asset.set(asset);
    this.geometryType.set(asset.geometry?.type ?? null);
    this.form.patchValue({
      name: asset.name,
      type: asset.type,
      unescoStatus: asset.unescoStatus,
      protectionLevel: asset.protectionLevel,
      address: asset.address,
      description: asset.description,
      sourceRefsText: heritageAssetSourceRefsText(asset.sourceRefs),
      latitude: asset.geometry?.type === 'Point' ? asset.geometry.coordinates[1] : 0,
      longitude: asset.geometry?.type === 'Point' ? asset.geometry.coordinates[0] : 0,
      changeReason: '',
    });
  }
}

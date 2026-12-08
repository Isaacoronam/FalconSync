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
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { PageSkeletonComponent } from '../../../components/ui/page-skeleton/page-skeleton.component';
import {
  ContentCitation,
  ContentFields,
  ContentProposal,
  ContentProposalStatus,
  ContentReviewDecision,
  ContentTarget,
  ContentTargetDetail,
} from '../../../models/content.model';
import { HistoricalReport } from '../../../models/historical-report.model';
import { AuthService } from '../../../services/auth.service';
import { ContentApiService } from '../../../services/content-api.service';
import { HistoricalReportApiService } from '../../../services/historical-report-api.service';
import { apiErrorMessage } from '../../../services/utils/api-error';
import {
  CONTENT_FIELD_LABELS,
  CONTENT_STATUS_LABELS,
  contentAuthorName,
  contentFieldValue,
  contentStatusBadgeClass,
  formatContentDate,
} from '../../../services/utils/content-labels';
import {
  historicalReportCategoryLabel,
  historicalReportStatusBadgeClass,
  historicalReportStatusLabel,
} from '../../../services/utils/historical-report-labels';

const EDITORIAL_FIELDS: Array<keyof ContentFields> = [
  'historicalPeriod',
  'historicalStory',
  'whatIs',
  'interestingFacts',
  'visitorInfo',
  'contentSources',
  'contentCitations',
];

@Component({
  selector: 'app-content-editor',
  imports: [PageSkeletonComponent, ReactiveFormsModule, RouterLink],
  templateUrl: './content-editor.component.html',
  styleUrl: './content-editor.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ContentEditorComponent implements OnInit {
  private readonly contentApi = inject(ContentApiService);
  private readonly historicalApi = inject(HistoricalReportApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly formBuilder = inject(NonNullableFormBuilder);

  protected readonly auth = inject(AuthService);
  protected readonly statusLabels = CONTENT_STATUS_LABELS;
  protected readonly fieldLabels = CONTENT_FIELD_LABELS;
  protected readonly authorName = contentAuthorName;
  protected readonly formatDate = formatContentDate;
  protected readonly statusBadgeClass = contentStatusBadgeClass;
  protected readonly fieldValue = contentFieldValue;
  protected readonly historicalCategoryLabel = historicalReportCategoryLabel;
  protected readonly historicalStatusLabel = historicalReportStatusLabel;
  protected readonly historicalStatusBadgeClass = historicalReportStatusBadgeClass;

  protected readonly form = this.formBuilder.group({
    locationId: ['', Validators.required],
    historicalPeriod: ['', Validators.maxLength(120)],
    historicalStory: ['', Validators.maxLength(10000)],
    whatIs: ['', Validators.maxLength(5000)],
    interestingFactsText: ['', Validators.maxLength(2300)],
    visitorInfo: ['', Validators.maxLength(2000)],
    contentSourcesText: ['', Validators.maxLength(5000)],
    changeSummary: ['', Validators.maxLength(500)],
    reviewComment: ['', Validators.maxLength(1000)],
  });

  protected readonly proposal = signal<ContentProposal | null>(null);
  protected readonly targets = signal<ContentTarget[]>([]);
  protected readonly selectedTarget = signal<ContentTargetDetail | null>(null);
  protected readonly citations = signal<ContentCitation[]>([]);
  protected readonly historicalReport = signal<HistoricalReport | null>(null);
  protected readonly historicalReportId = signal<string | null>(null);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly submitting = signal(false);
  protected readonly reviewing = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly notice = signal<string | null>(null);
  private readonly editingId = signal<string | null>(null);

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    const notice = this.route.snapshot.queryParamMap.get('aviso');
    const reportId = this.route.snapshot.queryParamMap.get('reporte');
    this.editingId.set(id ?? null);

    if (notice === 'enviada') {
      this.notice.set('Propuesta enviada. Otra persona con revisión editorial la evaluará.');
    } else if (notice === 'guardada') {
      this.notice.set('Borrador guardado. Puedes seguir editándolo o enviarlo a revisión.');
    }

    if (reportId) {
      this.historicalReportId.set(reportId);
      this.loadHistoricalReport(reportId);
    }

    if (id) {
      this.loadProposal(id);
    } else {
      this.loadTargets();
    }
  }

  protected isNew(): boolean {
    return this.editingId() === null;
  }

  protected canEdit(): boolean {
    const proposal = this.proposal();

    if (!proposal) {
      return this.isNew();
    }

    return (
      proposal.author?.id === this.auth.currentUser()?.id &&
      (proposal.status === 'draft' || proposal.status === 'rejected')
    );
  }

  protected canSubmit(): boolean {
    const proposal = this.proposal();

    return (
      this.canEdit() && (!proposal || proposal.status === 'draft' || proposal.status === 'rejected')
    );
  }

  protected canReview(): boolean {
    const proposal = this.proposal();

    return (
      proposal?.status === 'submitted' &&
      this.auth.canReviewContent() &&
      proposal.author?.id !== this.auth.currentUser()?.id
    );
  }

  protected statusLabel(status: ContentProposalStatus): string {
    return this.statusLabels[status];
  }

  protected changedFields(): Array<keyof ContentFields> {
    const proposal = this.proposal();

    if (!proposal) {
      return [];
    }

    return EDITORIAL_FIELDS.filter(
      (field) =>
        JSON.stringify(proposal.baseSnapshot[field]) !== JSON.stringify(proposal.proposed[field]),
    );
  }

  protected baseValue(field: keyof ContentFields): string {
    const proposal = this.proposal();
    return proposal ? this.fieldValue(proposal.baseSnapshot[field]) : '';
  }

  protected proposedValue(field: keyof ContentFields): string {
    const proposal = this.proposal();
    return proposal ? this.fieldValue(proposal.proposed[field]) : '';
  }

  protected onTargetChange(): void {
    const locationId = this.form.controls.locationId.value;

    if (!locationId || !this.isNew()) {
      return;
    }

    this.contentApi
      .target(locationId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ data }) => {
          this.selectedTarget.set(data);
          this.patchFields(data.fields);
        },
        error: (error: unknown) => {
          this.error.set(apiErrorMessage(error, 'No se pudo cargar la ficha seleccionada.'));
        },
      });
  }

  protected addCitation(): void {
    this.citations.update((citations) => [
      ...citations,
      {
        title: '',
        publisher: '',
        author: '',
        url: '',
        publishedAt: null,
        accessedAt: null,
      },
    ]);
  }

  protected removeCitation(index: number): void {
    this.citations.update((citations) => citations.filter((_, position) => position !== index));
  }

  protected updateCitation(index: number, field: keyof ContentCitation, value: string): void {
    this.citations.update((citations) =>
      citations.map((citation, position) =>
        position === index ? { ...citation, [field]: value } : citation,
      ),
    );
  }

  protected async saveDraft(navigateAfterCreate = true): Promise<ContentProposal | null> {
    if (this.saving() || this.submitting() || this.reviewing()) {
      return null;
    }

    if (!this.canEdit()) {
      this.error.set('Esta propuesta ya no se puede editar.');
      return null;
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.error.set('Revisa los campos marcados antes de guardar.');
      return null;
    }

    if (this.isNew() && !this.form.controls.locationId.value) {
      this.error.set('Selecciona el punto de interés sobre el que propones el cambio.');
      return null;
    }

    const citationError = this.validateCitations();

    if (citationError) {
      this.error.set(citationError);
      return null;
    }

    const proposed = this.buildProposed();
    const changeSummary = this.form.controls.changeSummary.value.trim();
    const current = this.proposal();

    this.saving.set(true);
    this.error.set(null);
    this.notice.set(null);

    try {
      if (!current) {
        const { data } = await firstValueFrom(
          this.contentApi.create({
            locationId: this.form.controls.locationId.value,
            historicalReportId: this.historicalReportId() ?? undefined,
            proposed,
            changeSummary,
          }),
        );

        this.editingId.set(data.id);
        this.applyProposal(data);
        this.notice.set('Borrador guardado. Puedes seguir editándolo o enviarlo a revisión.');

        if (navigateAfterCreate) {
          await this.router.navigate(['/contenido', data.id], {
            replaceUrl: true,
            queryParams: { aviso: 'guardada' },
          });
        }

        return data;
      }

      const { data } = await firstValueFrom(
        this.contentApi.update(current.id, { proposed, changeSummary }, current.version),
      );

      this.applyProposal(data);
      this.notice.set('Propuesta guardada.');
      return data;
    } catch (error: unknown) {
      this.error.set(apiErrorMessage(error, 'No se pudo guardar la propuesta editorial.'));
      return null;
    } finally {
      this.saving.set(false);
    }
  }

  protected async submit(): Promise<void> {
    const wasNew = this.isNew();
    const saved = await this.saveDraft(false);

    if (!saved) {
      return;
    }

    if (saved.status === 'submitted' || saved.status === 'approved') {
      return;
    }

    this.submitting.set(true);
    this.error.set(null);

    try {
      const { data } = await firstValueFrom(this.contentApi.submit(saved.id, saved.version));
      this.applyProposal(data);
      this.notice.set('Propuesta enviada. Otra persona con revisión editorial la evaluará.');

      if (wasNew) {
        await this.router.navigate(['/contenido', data.id], {
          replaceUrl: true,
          queryParams: { aviso: 'enviada' },
        });
      }
    } catch (error: unknown) {
      this.error.set(apiErrorMessage(error, 'No se pudo enviar la propuesta a revisión.'));
    } finally {
      this.submitting.set(false);
    }
  }

  protected async review(decision: ContentReviewDecision): Promise<void> {
    const proposal = this.proposal();

    if (!proposal) {
      return;
    }

    const comment = this.form.controls.reviewComment.value.trim();

    if (decision === 'reject' && comment.length < 10) {
      this.error.set('Explica en al menos 10 caracteres por qué rechazas la propuesta.');
      return;
    }

    this.reviewing.set(true);
    this.error.set(null);
    this.notice.set(null);

    try {
      const { data } = await firstValueFrom(
        this.contentApi.review(proposal.id, decision, comment, proposal.version),
      );
      this.applyProposal(data);
      this.notice.set(
        decision === 'approve'
          ? 'Propuesta aprobada. Los cambios ya están aplicados a la ficha.'
          : 'Propuesta rechazada. El autor recibirá el comentario de revisión.',
      );
    } catch (error: unknown) {
      this.error.set(
        apiErrorMessage(
          error,
          decision === 'approve'
            ? 'No se pudo aprobar la propuesta.'
            : 'No se pudo rechazar la propuesta.',
        ),
      );
    } finally {
      this.reviewing.set(false);
    }
  }

  private loadProposal(id: string): void {
    this.loading.set(true);
    this.error.set(null);

    this.contentApi
      .get(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ data }) => {
          this.applyProposal(data);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.error.set(apiErrorMessage(error, 'No se pudo cargar la propuesta editorial.'));
          this.loading.set(false);
        },
      });
  }

  private loadTargets(): void {
    this.loading.set(true);
    this.error.set(null);

    this.contentApi
      .targets()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ data }) => {
          this.targets.set(data);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.error.set(apiErrorMessage(error, 'No se pudieron cargar los puntos de interés.'));
          this.loading.set(false);
        },
      });
  }

  private loadHistoricalReport(reportId: string): void {
    this.historicalApi
      .get(reportId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ data }) => {
          this.historicalReport.set(data);
          this.historicalReportId.set(data.id);

          if (this.isNew() && data.locationId) {
            this.form.controls.locationId.setValue(data.locationId);
            this.contentApi
              .target(data.locationId)
              .pipe(takeUntilDestroyed(this.destroyRef))
              .subscribe({
                next: ({ data: target }) => {
                  this.selectedTarget.set(target);
                  this.patchFields(target.fields);
                },
                error: (error: unknown) => {
                  this.error.set(apiErrorMessage(error, 'No se pudo cargar la ficha del reporte.'));
                },
              });
          }
        },
        error: (error: unknown) => {
          this.error.set(
            apiErrorMessage(error, 'No se pudo cargar el reporte documental vinculado.'),
          );
        },
      });
  }

  private applyProposal(proposal: ContentProposal): void {
    this.proposal.set(proposal);
    this.historicalReportId.set(proposal.historicalReportId ?? null);
    this.form.controls.locationId.setValue(proposal.location?.id ?? proposal.locationId ?? '');
    this.form.controls.locationId.disable();
    this.form.controls.changeSummary.setValue(proposal.changeSummary);
    this.patchFields(proposal.proposed);
  }

  private patchFields(fields: ContentFields): void {
    this.form.patchValue({
      historicalPeriod: fields.historicalPeriod,
      historicalStory: fields.historicalStory,
      whatIs: fields.whatIs,
      interestingFactsText: fields.interestingFacts.join('\n'),
      visitorInfo: fields.visitorInfo,
      contentSourcesText: fields.contentSources.join('\n'),
    });
    this.citations.set(
      fields.contentCitations.map((citation) => ({
        ...citation,
        publisher: citation.publisher ?? '',
        author: citation.author ?? '',
      })),
    );
  }

  private buildProposed(): ContentFields {
    const values = this.form.getRawValue();

    return {
      historicalPeriod: values.historicalPeriod.trim(),
      historicalStory: values.historicalStory.trim(),
      whatIs: values.whatIs.trim(),
      interestingFacts: values.interestingFactsText
        .split(/\r?\n/u)
        .map((fact) => fact.trim())
        .filter(Boolean),
      visitorInfo: values.visitorInfo.trim(),
      contentSources: values.contentSourcesText
        .split(/\r?\n/u)
        .map((source) => source.trim())
        .filter(Boolean),
      contentCitations: this.citations()
        .map((citation) => ({
          title: citation.title.trim(),
          publisher: citation.publisher.trim(),
          author: citation.author.trim(),
          url: citation.url.trim(),
          publishedAt: citation.publishedAt,
          accessedAt: citation.accessedAt,
        }))
        .filter((citation) => citation.title || citation.url),
    };
  }

  private validateCitations(): string | null {
    const citations = this.citations().filter(
      (citation) => citation.title.trim() || citation.url.trim(),
    );

    if (citations.length > 10) {
      return 'No se pueden registrar más de 10 citas.';
    }

    for (const citation of citations) {
      if (!citation.title.trim() || !citation.url.trim()) {
        return 'Cada cita necesita un título y una URL.';
      }

      if (!/^https?:\/\/[^\s]+$/iu.test(citation.url.trim())) {
        return 'Cada cita necesita una URL http(s) válida.';
      }
    }

    return null;
  }
}

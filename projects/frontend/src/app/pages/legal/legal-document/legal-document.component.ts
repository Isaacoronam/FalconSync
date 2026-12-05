import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { ViewportScroller } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { switchMap } from 'rxjs';
import { LegalDocument } from '../../../models/legal.model';
import { LegalService } from '../../../services/legal.service';

@Component({
  selector: 'app-legal-document',
  imports: [RouterLink],
  templateUrl: './legal-document.component.html',
  styleUrl: './legal-document.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LegalDocumentComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly legal = inject(LegalService);
  private readonly title = inject(Title);
  private readonly destroyRef = inject(DestroyRef);
  private readonly viewportScroller = inject(ViewportScroller);

  protected readonly documents = signal<LegalDocument[]>([]);
  protected readonly document = signal<LegalDocument | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  ngOnInit(): void {
    this.title.setTitle('Documentos legales | FALCONSYNC');

    this.legal
      .documents()
      .pipe(
        switchMap((response) => {
          this.documents.set(response.data.documents);
          this.loading.set(false);
          return this.route.paramMap;
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (params) => this.select(params.get('slug')),
        error: () => {
          this.title.setTitle('Documentos legales | FALCONSYNC');
          this.error.set('No se pudieron cargar los documentos legales. Inténtalo de nuevo.');
          this.loading.set(false);
        },
      });
  }

  protected formatDate(value: string): string {
    const date = new Date(value);

    return Number.isNaN(date.getTime())
      ? value
      : new Intl.DateTimeFormat('es-VE', { dateStyle: 'long' }).format(date);
  }

  private select(slug: string | null): void {
    this.error.set(null);

    const document = this.documents().find((item) => item.slug === slug) ?? null;
    this.document.set(document);

    if (!document) {
      this.title.setTitle('Documento no encontrado | FALCONSYNC');
      this.error.set('El documento legal solicitado no existe.');
      this.viewportScroller.scrollToPosition([0, 0]);
      return;
    }

    this.title.setTitle(`${document.title} | FALCONSYNC`);
    this.viewportScroller.scrollToPosition([0, 0]);
  }
}

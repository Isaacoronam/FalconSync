import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  DOCUMENT,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { QrAdminApiService } from '../../../../services/qr-admin-api.service';
import { apiErrorMessage } from '../../../../services/utils/api-error';

@Component({
  selector: 'app-qr-imprimir',
  imports: [RouterLink],
  templateUrl: './qr-imprimir.component.html',
  styleUrl: './qr-imprimir.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QrImprimirComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly qrApi = inject(QrAdminApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly document = inject(DOCUMENT);

  protected readonly locationId = signal<string | null>(null);
  protected readonly loading = signal(true);
  protected readonly generating = signal(false);
  protected readonly revoking = signal(false);
  protected readonly confirmingRevoke = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly success = signal<string | null>(null);

  protected readonly qrDataUrl = signal<string | null>(null);
  protected readonly tokenVersion = signal<number | null>(null);
  protected readonly rotatedAt = signal<string | null>(null);
  protected readonly locationTitle = signal<string | null>(null);

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    this.locationId.set(id);

    if (id) {
      this.cargarQr();
    } else {
      this.loading.set(false);
      this.error.set('No se indicó el punto de interés.');
    }
  }

  /**
   * Genera o reimprime el QR estable. Es la acción normal: no invalida las
   * copias que ya están colocadas en el lugar.
   */
  protected cargarQr(): void {
    const id = this.locationId();

    if (!id || this.generating() || this.revoking()) {
      return;
    }

    this.generating.set(true);
    this.error.set(null);
    this.success.set(null);

    this.qrApi
      .generateQr(id, 'svg')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.generating.set(false);
          this.loading.set(false);
          this.aplicarRespuesta(response);
          this.success.set(
            'QR listo. Reimprimir o descargar no cambia el código que ya está colocado.',
          );
        },
        error: (error: unknown) => {
          this.generating.set(false);
          this.loading.set(false);
          this.error.set(apiErrorMessage(error, 'No se pudo cargar el QR.'));
        },
      });
  }

  /**
   * Invalida todas las copias impresas y genera una versión nueva. Se pide
   * una segunda confirmación porque rompe el QR que ya está en la pared.
   */
  protected invalidarQr(): void {
    const id = this.locationId();

    if (!id || this.revoking()) {
      return;
    }

    if (!this.confirmingRevoke()) {
      this.confirmingRevoke.set(true);
      return;
    }

    this.confirmingRevoke.set(false);
    this.revoking.set(true);
    this.error.set(null);
    this.success.set(null);

    this.qrApi
      .rotateQr(id, 'svg')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.revoking.set(false);
          this.aplicarRespuesta(response);
          this.success.set(
            'QR anterior invalidado. Imprime y coloca el nuevo código; las copias anteriores ya no funcionan.',
          );
        },
        error: (error: unknown) => {
          this.revoking.set(false);
          this.error.set(apiErrorMessage(error, 'No se pudo invalidar el QR.'));
        },
      });
  }

  protected cancelarInvalidacion(): void {
    this.confirmingRevoke.set(false);
  }

  protected imprimir(): void {
    if (!this.qrDataUrl()) {
      return;
    }

    this.document.body.classList.add('qr-print');

    try {
      window.print();
    } finally {
      this.document.body.classList.remove('qr-print');
    }
  }

  protected formatDate(value: string | null): string {
    if (!value) {
      return 'Sin fecha';
    }

    return new Intl.DateTimeFormat('es-VE', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(value));
  }

  protected descargarSVG(): void {
    const dataUrl = this.qrDataUrl();

    if (!dataUrl) {
      return;
    }

    const link = document.createElement('a');
    const base64 = dataUrl.split(',')[1];
    const blob = new Blob([atob(base64)], { type: 'image/svg+xml' });
    link.href = URL.createObjectURL(blob);
    link.download = `qr-${this.locationId()}.svg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(link.href);
  }

  private aplicarRespuesta(response: {
    data: {
      location: { id: string; title: string };
      tokenVersion: number;
      rotatedAt: string;
      qrDataUrl: string;
    };
  }): void {
    const data = response.data;

    this.qrDataUrl.set(data.qrDataUrl);
    this.tokenVersion.set(data.tokenVersion);
    this.rotatedAt.set(data.rotatedAt);
    this.locationTitle.set(data.location.title);
  }
}

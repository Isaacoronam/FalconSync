import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import jsQR from 'jsqr';
import { CheckInSessionService } from '../../../services/check-in-session.service';
import { parseCheckInQr } from '../../../services/utils/check-in-qr';

const SCAN_INTERVAL_MS = 350;
const MAX_VIDEO_WIDTH = 640;
const MAX_PHOTO_WIDTH = 1280;
const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
const ALLOWED_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

@Component({
  selector: 'app-checkin-escaner',
  imports: [FormsModule, RouterLink],
  templateUrl: './checkin-escaner.component.html',
  styleUrl: './checkin-escaner.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CheckinEscanerComponent implements OnDestroy {
  private readonly session = inject(CheckInSessionService);
  private readonly router = inject(Router);
  private readonly videoRef = viewChild<ElementRef<HTMLVideoElement>>('video');
  private readonly photoInputRef = viewChild<ElementRef<HTMLInputElement>>('photoInput');

  protected readonly cameraAvailable =
    typeof navigator !== 'undefined' && typeof navigator.mediaDevices?.getUserMedia === 'function';
  protected readonly scanning = signal(false);
  protected readonly decodingPhoto = signal(false);
  protected readonly scanError = signal<string | null>(null);
  protected readonly cameraError = signal<string | null>(null);
  protected readonly photoError = signal<string | null>(null);
  protected readonly manualValue = signal('');
  protected readonly manualError = signal<string | null>(null);

  private stream: MediaStream | null = null;
  private scanTimer: number | null = null;
  private canvas: HTMLCanvasElement | null = null;

  ngOnDestroy(): void {
    this.stopCamera();
  }

  protected async startCamera(): Promise<void> {
    this.stopCamera();
    this.scanError.set(null);
    this.cameraError.set(null);

    if (!this.cameraAvailable) {
      this.cameraError.set(
        'Tu navegador no permite abrir la cámara. Usa «Subir foto del QR» o la entrada manual.',
      );
      return;
    }

    if (typeof window !== 'undefined' && !window.isSecureContext) {
      this.cameraError.set(
        'La cámara requiere HTTPS. Si estás probando en red local, usa HTTPS o sube una foto del QR.',
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      const video = this.videoRef()?.nativeElement;

      if (!video) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      this.stream = stream;
      video.srcObject = stream;
      await video.play();
      this.scanning.set(true);
      this.scheduleScan();
    } catch (error) {
      this.stopCamera();
      this.cameraError.set(this.describeCameraError(error));
    }
  }

  protected stopCamera(): void {
    if (this.scanTimer !== null) {
      window.clearTimeout(this.scanTimer);
      this.scanTimer = null;
    }

    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null;

    const video = this.videoRef()?.nativeElement;

    if (video) {
      video.srcObject = null;
    }

    this.scanning.set(false);
  }

  protected onManualInput(event: Event): void {
    this.manualValue.set((event.target as HTMLTextAreaElement).value);
    this.manualError.set(null);
  }

  protected submitManual(): void {
    const parsed = parseCheckInQr(this.manualValue());

    if (!parsed) {
      this.manualError.set(
        'El contenido no es un QR de check-in válido. Pega el texto completo del código o abre el enlace del QR.',
      );
      return;
    }

    this.openCheckIn(parsed.locationId, parsed.token);
  }

  protected dismissScanError(): void {
    this.scanError.set(null);
  }

  protected pickPhoto(): void {
    this.photoInputRef()?.nativeElement.click();
  }

  protected async onQrPhotoSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';

    if (!file) {
      return;
    }

    this.photoError.set(null);

    if (!ALLOWED_PHOTO_TYPES.includes(file.type)) {
      this.photoError.set('La foto debe ser una imagen JPEG, PNG o WebP.');
      return;
    }

    if (file.size > MAX_PHOTO_BYTES) {
      this.photoError.set('La foto no puede superar 10 MB.');
      return;
    }

    this.decodingPhoto.set(true);

    try {
      const raw = await this.decodeImageFile(file);

      if (!raw) {
        this.photoError.set(
          'No se encontró un QR legible en la foto. Intenta con más luz, sin reflejos y con el código completo.',
        );
        return;
      }

      const parsed = parseCheckInQr(raw);

      if (!parsed) {
        this.photoError.set(
          'La foto contiene un código, pero no es un QR de check-in de FalconSync.',
        );
        return;
      }

      this.stopCamera();
      this.openCheckIn(parsed.locationId, parsed.token);
    } catch {
      this.photoError.set('No se pudo leer la foto. Inténtalo de nuevo con otra imagen.');
    } finally {
      this.decodingPhoto.set(false);
    }
  }

  private scheduleScan(): void {
    if (!this.scanning()) {
      return;
    }

    this.scanTimer = window.setTimeout(() => {
      void this.scanFrame();
    }, SCAN_INTERVAL_MS);
  }

  private async scanFrame(): Promise<void> {
    if (!this.scanning()) {
      return;
    }

    const video = this.videoRef()?.nativeElement;

    if (!video) {
      this.scheduleScan();
      return;
    }

    try {
      if (video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
        const raw = this.decodeVideoFrame(video);

        if (raw) {
          const parsed = parseCheckInQr(raw);

          if (parsed) {
            this.stopCamera();
            this.openCheckIn(parsed.locationId, parsed.token);
            return;
          }

          this.scanError.set(
            'Ese código QR no pertenece a una parada de FalconSync. Apunta al QR oficial del punto de interés.',
          );
        }
      }
    } catch {
      this.cameraError.set(
        'La cámara dejó de responder. Cierra otras aplicaciones que la usen e inténtalo de nuevo.',
      );
      this.stopCamera();
      return;
    }

    this.scheduleScan();
  }

  private decodeVideoFrame(video: HTMLVideoElement): string | null {
    const canvas = this.getCanvas();
    const scale = Math.min(1, MAX_VIDEO_WIDTH / video.videoWidth);
    const width = Math.max(1, Math.round(video.videoWidth * scale));
    const height = Math.max(1, Math.round(video.videoHeight * scale));

    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext('2d', { willReadFrequently: true });

    if (!context) {
      return null;
    }

    context.drawImage(video, 0, 0, width, height);
    const image = context.getImageData(0, 0, width, height);
    const result = jsQR(image.data, width, height, {
      inversionAttempts: 'attemptBoth',
    });

    return result?.data ?? null;
  }

  private async decodeImageFile(file: File): Promise<string | null> {
    const canvas = this.getCanvas();
    const context = canvas.getContext('2d', { willReadFrequently: true });

    if (!context) {
      return null;
    }

    if (typeof createImageBitmap === 'function') {
      const bitmap = await createImageBitmap(file);

      try {
        return this.decodeBitmap(bitmap, canvas, context);
      } finally {
        bitmap.close();
      }
    }

    const image = await this.loadImage(file);

    return this.decodeBitmap(image, canvas, context);
  }

  private decodeBitmap(
    source: ImageBitmap | HTMLImageElement,
    canvas: HTMLCanvasElement,
    context: CanvasRenderingContext2D,
  ): string | null {
    const sourceWidth = source.width;
    const sourceHeight = source.height;

    if (!sourceWidth || !sourceHeight) {
      return null;
    }

    const scale = Math.min(1, MAX_PHOTO_WIDTH / sourceWidth);
    const width = Math.max(1, Math.round(sourceWidth * scale));
    const height = Math.max(1, Math.round(sourceHeight * scale));

    canvas.width = width;
    canvas.height = height;
    context.drawImage(source, 0, 0, width, height);

    const image = context.getImageData(0, 0, width, height);
    const result = jsQR(image.data, width, height, {
      inversionAttempts: 'attemptBoth',
    });

    return result?.data ?? null;
  }

  private loadImage(file: File): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      const image = new Image();
      const url = URL.createObjectURL(file);

      image.onload = () => {
        URL.revokeObjectURL(url);
        resolve(image);
      };
      image.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('No se pudo cargar la imagen'));
      };
      image.src = url;
    });
  }

  private getCanvas(): HTMLCanvasElement {
    if (!this.canvas) {
      this.canvas = document.createElement('canvas');
    }

    return this.canvas;
  }

  private openCheckIn(locationId: string, token: string): void {
    // El token vive solo en este servicio en memoria y nunca se añade a la URL.
    this.session.set(locationId, token);
    void this.router.navigate(['/checkin', locationId]);
  }

  private describeCameraError(error: unknown): string {
    const name = (error as { name?: string } | null)?.name;

    switch (name) {
      case 'NotAllowedError':
      case 'SecurityError':
        return 'No se concedió permiso para usar la cámara. Habilítalo en el navegador o sube una foto del QR.';
      case 'NotFoundError':
      case 'OverconstrainedError':
        return 'No se encontró una cámara disponible. Sube una foto del QR o usa la entrada manual.';
      case 'NotReadableError':
        return 'La cámara está ocupada por otra aplicación. Ciérrala e inténtalo de nuevo.';
      case 'NotSupportedError':
        return 'Este navegador no puede abrir la cámara. Sube una foto del QR o usa la entrada manual.';
      default:
        return 'No se pudo abrir la cámara. Sube una foto del QR o usa la entrada manual.';
    }
  }
}

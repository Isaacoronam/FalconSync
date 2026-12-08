import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthBrandComponent } from '../../../components/auth-brand/auth-brand.component';
import {
  ConsentSelection,
  LegalConsentFormComponent,
} from '../../../components/legal/legal-consent-form/legal-consent-form.component';
import { AuthService } from '../../../services/auth.service';
import { LegalService } from '../../../services/legal.service';
import { apiErrorMessage } from '../../../services/utils/api-error';

@Component({
  selector: 'app-verify-email',
  imports: [AuthBrandComponent, LegalConsentFormComponent, RouterLink],
  templateUrl: './verify-email.component.html',
  styleUrl: './verify-email.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VerifyEmailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly legal = inject(LegalService);

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly submitting = signal(false);
  protected readonly consentError = signal<string | null>(null);
  protected readonly pending = this.legal.pendingConsent;

  ngOnInit(): void {
    const token = this.route.snapshot.queryParamMap.get('token');

    this.removeTokenFromUrl();

    if (!token) {
      this.loading.set(false);
      this.error.set(
        'El enlace no incluye un token de verificación. Solicita uno nuevo desde el registro o inicia sesión.',
      );
      return;
    }

    this.auth.verifyEmail(token).subscribe({
      next: (response) => {
        this.legal.setPendingConsent({
          ticket: response.data.consentTicket,
          email: response.data.user.email,
          documents: response.data.documents,
          expiresAt: Date.now() + response.data.expiresIn * 1000,
        });
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.error.set(
          apiErrorMessage(
            error,
            'No pudimos verificar el correo. El enlace pudo vencer o ya fue usado.',
          ),
        );
      },
    });
  }

  protected consent(selection: ConsentSelection): void {
    const pending = this.pending();

    if (!pending || this.submitting()) {
      return;
    }

    this.submitting.set(true);
    this.consentError.set(null);

    this.auth
      .consent({
        ticket: pending.ticket,
        acceptedTerms: selection.acceptedTerms,
        acceptedPrivacy: selection.acceptedPrivacy,
        termsVersion: selection.termsVersion,
        privacyVersion: selection.privacyVersion,
      })
      .subscribe({
        next: () => {
          this.legal.setPendingConsent(null);
          void this.router.navigateByUrl('/');
        },
        error: (error: unknown) => {
          this.submitting.set(false);
          this.consentError.set(
            apiErrorMessage(
              error,
              'No se pudo registrar el consentimiento. Inicia sesión para obtener un enlace nuevo.',
            ),
          );
        },
      });
  }

  private removeTokenFromUrl(): void {
    if (typeof window !== 'undefined' && window.location.search) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  }
}

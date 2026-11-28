import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthBrandComponent } from '../../../components/auth-brand/auth-brand.component';
import {
  ConsentSelection,
  LegalConsentFormComponent,
} from '../../../components/legal/legal-consent-form/legal-consent-form.component';
import { AuthService } from '../../../services/auth.service';
import { LegalService } from '../../../services/legal.service';
import { apiErrorMessage } from '../../../services/utils/api-error';

@Component({
  selector: 'app-consent',
  imports: [AuthBrandComponent, LegalConsentFormComponent, RouterLink],
  templateUrl: './consent.component.html',
  styleUrl: './consent.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConsentComponent {
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly legal = inject(LegalService);

  protected readonly pending = this.legal.pendingConsent;
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);

  protected consent(selection: ConsentSelection): void {
    const pending = this.pending();

    if (!pending || this.submitting()) {
      return;
    }

    this.submitting.set(true);
    this.error.set(null);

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
          this.error.set(
            apiErrorMessage(
              error,
              'No se pudo registrar el consentimiento. Inicia sesión para solicitar un enlace nuevo.',
            ),
          );
        },
      });
  }
}

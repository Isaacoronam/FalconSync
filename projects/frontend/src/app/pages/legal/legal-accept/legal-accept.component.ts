import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthBrandComponent } from '../../../components/auth-brand/auth-brand.component';
import {
  ConsentSelection,
  LegalConsentFormComponent,
} from '../../../components/legal/legal-consent-form/legal-consent-form.component';
import { LegalService } from '../../../services/legal.service';
import { apiErrorMessage } from '../../../services/utils/api-error';

@Component({
  selector: 'app-legal-accept',
  imports: [AuthBrandComponent, LegalConsentFormComponent, RouterLink],
  templateUrl: './legal-accept.component.html',
  styleUrl: './legal-accept.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LegalAcceptComponent implements OnInit {
  private readonly legal = inject(LegalService);

  protected readonly loading = signal(true);
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly success = signal(false);
  protected readonly documents = computed(() => this.legal.status()?.documents ?? []);
  protected readonly reconsentRequired = computed(
    () => this.legal.status()?.reconsentRequired === true,
  );

  ngOnInit(): void {
    this.legal.refreshStatus().subscribe({
      next: () => this.loading.set(false),
      error: () => {
        this.loading.set(false);
        this.error.set('No se pudo cargar el estado de tus consentimientos.');
      },
    });
  }

  protected accept(selection: ConsentSelection): void {
    if (this.submitting()) {
      return;
    }

    this.submitting.set(true);
    this.error.set(null);

    this.legal
      .accept({
        acceptedTerms: selection.acceptedTerms,
        acceptedPrivacy: selection.acceptedPrivacy,
        termsVersion: selection.termsVersion,
        privacyVersion: selection.privacyVersion,
      })
      .subscribe({
        next: () => {
          this.submitting.set(false);
          this.success.set(true);
        },
        error: (error: unknown) => {
          this.submitting.set(false);
          this.error.set(
            apiErrorMessage(error, 'No se pudo registrar la aceptación. Inténtalo de nuevo.'),
          );
        },
      });
  }
}

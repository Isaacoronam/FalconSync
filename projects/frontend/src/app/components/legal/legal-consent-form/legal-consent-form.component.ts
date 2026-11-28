import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { LegalConsentDocument } from '../../../models/legal.model';

export interface ConsentSelection {
  acceptedTerms: boolean;
  acceptedPrivacy: boolean;
  termsVersion: string;
  privacyVersion: string;
}

@Component({
  selector: 'app-legal-consent-form',
  imports: [RouterLink],
  templateUrl: './legal-consent-form.component.html',
  styleUrl: './legal-consent-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LegalConsentFormComponent {
  readonly documents = input.required<LegalConsentDocument[]>();
  readonly submitting = input(false);
  readonly error = input<string | null>(null);

  readonly consent = output<ConsentSelection>();

  protected readonly acceptedTerms = signal(false);
  protected readonly acceptedPrivacy = signal(false);
  protected readonly terms = computed(
    () => this.documents().find((document) => document.slug === 'terminos') ?? null,
  );
  protected readonly privacy = computed(
    () => this.documents().find((document) => document.slug === 'privacidad') ?? null,
  );
  protected readonly canSubmit = computed(
    () =>
      this.acceptedTerms() &&
      this.acceptedPrivacy() &&
      this.terms() !== null &&
      this.privacy() !== null &&
      !this.submitting(),
  );

  protected submit(): void {
    const terms = this.terms();
    const privacy = this.privacy();

    if (!this.canSubmit() || !terms || !privacy) {
      return;
    }

    this.consent.emit({
      acceptedTerms: true,
      acceptedPrivacy: true,
      termsVersion: terms.version,
      privacyVersion: privacy.version,
    });
  }
}

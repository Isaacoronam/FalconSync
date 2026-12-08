import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthBrandComponent } from '../../../components/auth-brand/auth-brand.component';
import { LegalConsentDocument } from '../../../models/legal.model';
import { AuthService } from '../../../services/auth.service';
import { LegalService } from '../../../services/legal.service';
import { apiErrorMessage } from '../../../services/utils/api-error';

interface LoginErrorMeta {
  email?: string;
  canResend?: boolean;
  consentTicket?: string;
  expiresIn?: number;
  documents?: LegalConsentDocument[];
}

function loginErrorMeta(error: unknown): { code?: string; meta?: LoginErrorMeta } {
  if (!(error instanceof HttpErrorResponse)) {
    return {};
  }

  const body = error.error as
    | { error?: { code?: string; meta?: LoginErrorMeta } }
    | undefined;

  return {
    code: body?.error?.code,
    meta: body?.error?.meta,
  };
}

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink, AuthBrandComponent],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly legal = inject(LegalService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly formBuilder = inject(NonNullableFormBuilder);

  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly unverifiedEmail = signal<string | null>(null);
  protected readonly resending = signal(false);
  protected readonly resendMessage = signal<string | null>(null);
  protected readonly form = this.formBuilder.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
  });

  protected emailError(): string | null {
    const control = this.form.controls.email;

    if (!control.touched || control.valid) {
      return null;
    }

    return control.hasError('required')
      ? 'El correo es obligatorio.'
      : 'Introduce un correo electrónico válido.';
  }

  protected passwordError(): string | null {
    const control = this.form.controls.password;

    if (!control.touched || control.valid) {
      return null;
    }

    return 'La contraseña es obligatoria.';
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    this.error.set(null);
    this.unverifiedEmail.set(null);
    this.resendMessage.set(null);

    this.auth.login(this.form.getRawValue()).subscribe({
      next: (user) => {
        if (user.mustChangePassword) {
          const returnUrl = this.returnUrl();

          void this.router.navigate(
            ['/cambiar-contrasena'],
            returnUrl === '/' ? {} : { queryParams: { returnUrl } },
          );
          return;
        }

        void this.router.navigateByUrl(this.returnUrl());
      },
      error: (error: unknown) => {
        const { code, meta } = loginErrorMeta(error);

        if (
          code === 'CONSENT_REQUIRED' &&
          meta?.consentTicket &&
          meta.documents?.length
        ) {
          this.legal.setPendingConsent({
            ticket: meta.consentTicket,
            email: meta.email ?? this.form.controls.email.value,
            documents: meta.documents,
            expiresAt: Date.now() + (meta.expiresIn ?? 0) * 1000,
          });
          this.submitting.set(false);
          void this.router.navigateByUrl('/consentimiento');
          return;
        }

        if (code === 'EMAIL_NOT_VERIFIED') {
          this.unverifiedEmail.set(
            meta?.email ?? this.form.controls.email.value,
          );
          this.error.set(
            'Tu correo todavía no está verificado. Abre el enlace que te enviamos o pide uno nuevo.',
          );
          this.submitting.set(false);
          return;
        }

        this.error.set(apiErrorMessage(error, 'No se pudo iniciar sesión. Inténtalo de nuevo.'));
        this.submitting.set(false);
      },
    });
  }

  protected resendVerification(): void {
    const email = this.unverifiedEmail();

    if (!email || this.resending()) {
      return;
    }

    this.resending.set(true);
    this.resendMessage.set(null);

    this.auth.resendVerification(email).subscribe({
      next: () => {
        this.resending.set(false);
        this.resendMessage.set(
          'Si la cuenta sigue pendiente, enviamos un enlace nuevo. Revisa también la carpeta de spam.',
        );
      },
      error: () => {
        this.resending.set(false);
        this.resendMessage.set('No se pudo reenviar el correo. Inténtalo más tarde.');
      },
    });
  }

  private returnUrl(): string {
    const requested = this.route.snapshot.queryParamMap.get('returnUrl');

    return requested?.startsWith('/') && !requested.startsWith('//') ? requested : '/';
  }
}

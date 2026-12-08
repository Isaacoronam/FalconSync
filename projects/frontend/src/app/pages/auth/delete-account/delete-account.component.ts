import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthBrandComponent } from '../../../components/auth-brand/auth-brand.component';
import { AuthService } from '../../../services/auth.service';
import { apiErrorMessage } from '../../../services/utils/api-error';

@Component({
  selector: 'app-delete-account',
  imports: [ReactiveFormsModule, RouterLink, AuthBrandComponent],
  templateUrl: './delete-account.component.html',
  styleUrl: './delete-account.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DeleteAccountComponent {
  protected readonly auth = inject(AuthService);
  private readonly formBuilder = inject(NonNullableFormBuilder);

  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly completed = signal(false);
  protected readonly canDelete = computed(() => this.auth.currentUser()?.role === 'user');

  protected readonly form = this.formBuilder.group({
    password: ['', [Validators.required]],
    confirmation: [
      '',
      [Validators.required, Validators.pattern(/^ELIMINAR$/i)],
    ],
    understands: [false, [Validators.requiredTrue]],
  });

  protected passwordError(): string | null {
    const control = this.form.controls.password;

    return control.touched && control.invalid
      ? 'La contraseña actual es obligatoria.'
      : null;
  }

  protected confirmationError(): string | null {
    const control = this.form.controls.confirmation;

    if (!control.touched || control.valid) {
      return null;
    }

    return control.hasError('required')
      ? 'Escribe ELIMINAR para confirmar.'
      : 'La palabra de confirmación debe ser ELIMINAR.';
  }

  protected understandsError(): string | null {
    const control = this.form.controls.understands;

    return control.touched && control.invalid
      ? 'Debes confirmar que entiendes las consecuencias.'
      : null;
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    if (!this.canDelete()) {
      this.error.set(
        'Las cuentas administrativas o institucionales deben ser gestionadas por un administrador.',
      );
      return;
    }

    this.submitting.set(true);
    this.error.set(null);

    const { password, confirmation } = this.form.getRawValue();

    this.auth
      .deleteAccount({
        password,
        confirmation: confirmation.trim().toUpperCase(),
      })
      .subscribe({
        next: () => {
          this.submitting.set(false);
          this.completed.set(true);
        },
        error: (error: unknown) => {
          this.submitting.set(false);
          this.error.set(
            apiErrorMessage(
              error,
              'No se pudo eliminar la cuenta. Inténtalo de nuevo.',
            ),
          );
        },
      });
  }
}

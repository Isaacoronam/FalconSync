import { ChangeDetectionStrategy, Component, effect, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../services/auth.service';
import { LegalService } from '../../../services/legal.service';

@Component({
  selector: 'app-legal-banner',
  imports: [RouterLink],
  templateUrl: './legal-banner.component.html',
  styleUrl: './legal-banner.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LegalBannerComponent {
  private readonly auth = inject(AuthService);
  protected readonly legal = inject(LegalService);

  constructor() {
    effect(() => {
      const user = this.auth.currentUser();

      if (!user) {
        this.legal.clearStatus();
        return;
      }

      this.legal.refreshStatus().subscribe({
        error: () => undefined,
      });
    });
  }
}

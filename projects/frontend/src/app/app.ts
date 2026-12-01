import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { LegalBannerComponent } from './components/legal/legal-banner/legal-banner.component';
import { SiteHeaderComponent } from './components/layout/site-header/site-header.component';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, SiteHeaderComponent, LegalBannerComponent],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  protected readonly year = new Date().getFullYear();
}

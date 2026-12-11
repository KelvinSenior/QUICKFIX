import { ChangeDetectionStrategy, Component, ElementRef, viewChild } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { LogoComponent } from '../../../shared/ui/logo/logo.component';
import { BottomNavComponent } from '../bottom-nav/bottom-nav.component';
import { SiteHeaderComponent } from '../site-header/site-header.component';

@Component({
  selector: 'qf-app-shell',
  imports: [RouterOutlet, SiteHeaderComponent, BottomNavComponent, LogoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a class="qf-skip-link" href="#main" (click)="skipToMain($event)">Skip to content</a>
    <qf-site-header />
    <main id="main" #main tabindex="-1">
      <router-outlet />
    </main>
    <footer class="footer">
      <div class="qf-container footer-inner">
        <qf-logo [height]="28" />
        <p>© {{ year }} SKS Labs · Quickfix is built in Ghana.</p>
      </div>
    </footer>
    <qf-bottom-nav />
  `,
  styles: `
    :host { display: flex; flex-direction: column; min-height: 100dvh; }
    main { flex: 1; outline: none; }
    .footer {
      margin-top: var(--qf-space-16);
      padding: var(--qf-space-8) 0 calc(var(--qf-bottom-nav-height) + var(--qf-space-8));
      border-top: 1px solid var(--qf-color-border);
      background: var(--qf-color-surface);
    }
    .footer-inner {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--qf-space-4);
      font-size: var(--qf-text-sm);
      color: var(--qf-color-text-muted);
    }
    @media (min-width: 768px) {
      .footer { padding-bottom: var(--qf-space-8); }
    }
  `,
})
export class AppShellComponent {
  protected readonly year = new Date().getFullYear();
  private readonly main = viewChild.required<ElementRef<HTMLElement>>('main');

  protected skipToMain(event: Event): void {
    event.preventDefault(); // a plain #main href would trigger router navigation
    this.main().nativeElement.focus();
  }
}

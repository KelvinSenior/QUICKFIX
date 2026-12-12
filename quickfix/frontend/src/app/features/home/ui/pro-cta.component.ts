import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

import { ButtonComponent } from '../../../shared/ui/button/button.component';

/** Invitation for tradespeople to join as professionals. */
@Component({
  selector: 'qf-pro-cta',
  imports: [RouterLink, ButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="qf-container">
      <div class="band">
        <div>
          <h2>Are you a skilled professional?</h2>
          <p>Get bookings from customers near you, set your own prices and working hours, and track your earnings in one place.</p>
        </div>
        <a qfButton variant="accent" size="lg" routerLink="/auth/register" [queryParams]="{ as: 'professional' }">
          Become a Quickfix pro
        </a>
      </div>
    </div>
  `,
  styles: `
    :host { display: block; }
    .band {
      display: grid;
      gap: var(--qf-space-6);
      align-items: center;
      padding: var(--qf-space-8);
      color: #fff;
      background:
        radial-gradient(70% 120% at 100% 0%, rgb(46 163 242 / 0.35), transparent 60%),
        var(--qf-blue-900);
      border-radius: var(--qf-radius-xl);
    }
    @media (min-width: 768px) {
      .band { grid-template-columns: 1fr auto; padding: var(--qf-space-10) var(--qf-space-12); }
    }
    h2 { margin-bottom: var(--qf-space-2); font-size: var(--qf-text-2xl); }
    p { max-width: 36rem; color: rgb(255 255 255 / 0.78); }
  `,
})
export class ProCtaComponent {}

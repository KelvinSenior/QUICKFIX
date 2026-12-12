import { ChangeDetectionStrategy, Component } from '@angular/core';

import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { IconName } from '../../../shared/ui/icon/icons';

interface Step {
  icon: IconName;
  title: string;
  text: string;
}

/** The three-step explanation of how Quickfix works. */
@Component({
  selector: 'qf-how-it-works',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-labelledby': 'how-heading', role: 'region' },
  template: `
    <div class="qf-container">
      <h2 id="how-heading">How Quickfix works</h2>
      <ol class="steps">
        @for (step of steps; track step.title; let i = $index) {
          <li class="step">
            <span class="step-number" aria-hidden="true">{{ i + 1 }}</span>
            <qf-icon class="step-icon" [name]="step.icon" [size]="24" />
            <h3>{{ step.title }}</h3>
            <p>{{ step.text }}</p>
          </li>
        }
      </ol>
    </div>
  `,
  styles: `
    :host { display: block; }
    h2 { margin-bottom: var(--qf-space-5); font-size: var(--qf-text-2xl); }
    .steps { display: grid; gap: var(--qf-space-4); padding: 0; margin: 0; list-style: none; }
    @media (min-width: 768px) { .steps { grid-template-columns: repeat(3, 1fr); } }
    .step {
      position: relative;
      display: grid;
      gap: var(--qf-space-2);
      padding: var(--qf-space-6);
      background: var(--qf-color-surface);
      border: 1px solid var(--qf-color-border);
      border-radius: var(--qf-radius-lg);
      box-shadow: var(--qf-shadow-sm);
    }
    h3 { margin-top: var(--qf-space-2); font-size: var(--qf-text-lg); }
    p { color: var(--qf-color-text-secondary); }
    .step-number {
      position: absolute;
      top: var(--qf-space-5);
      right: var(--qf-space-6);
      font-size: var(--qf-text-3xl);
      font-weight: var(--qf-weight-bold);
      color: var(--qf-gray-200);
    }
    .step-icon { color: var(--qf-color-primary); }
  `,
})
export class HowItWorksComponent {
  protected readonly steps: Step[] = [
    {
      icon: 'search',
      title: 'Find the right professional',
      text: 'Compare verified professionals by service, location, rating and price.',
    },
    {
      icon: 'calendar',
      title: 'Book a time that suits you',
      text: 'Pick an open slot, describe the job and add photos so they arrive prepared.',
    },
    {
      icon: 'shield-check',
      title: 'Get it fixed with confidence',
      text: 'Follow your booking from confirmation to completion, then rate the work.',
    },
  ];
}

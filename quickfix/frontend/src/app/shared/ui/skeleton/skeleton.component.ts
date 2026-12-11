import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Shimmering placeholder shown while content loads. Hidden from assistive technology. */
@Component({
  selector: 'qf-skeleton',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    'aria-hidden': 'true',
    '[style.height]': 'height()',
    '[style.width]': 'width()',
    '[style.border-radius]': 'radius()',
  },
  template: '',
  styles: `
    :host {
      display: block;
      background: linear-gradient(90deg, var(--qf-gray-100) 25%, var(--qf-gray-50) 50%, var(--qf-gray-100) 75%);
      background-size: 200% 100%;
      animation: qf-shimmer 1.4s ease-in-out infinite;
    }
    @keyframes qf-shimmer { from { background-position: 200% 0; } to { background-position: -200% 0; } }
  `,
})
export class SkeletonComponent {
  readonly height = input('1rem');
  readonly width = input('100%');
  readonly radius = input('var(--qf-radius-sm)');
}

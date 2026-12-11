import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'qf-spinner',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'status',
    '[attr.aria-label]': 'label()',
    '[style.width.px]': 'size()',
    '[style.height.px]': 'size()',
  },
  template: `<span class="ring"></span>`,
  styles: `
    :host { display: inline-flex; }
    .ring {
      width: 100%;
      height: 100%;
      border: 2px solid currentColor;
      border-right-color: transparent;
      border-radius: 50%;
      animation: qf-spin 0.7s linear infinite;
    }
    @keyframes qf-spin { to { transform: rotate(360deg); } }
  `,
})
export class SpinnerComponent {
  readonly size = input(20);
  readonly label = input('Loading');
}

import { ChangeDetectionStrategy, Component, booleanAttribute, input } from '@angular/core';

import { SpinnerComponent } from '../spinner/spinner.component';

export type ButtonVariant = 'primary' | 'accent' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

/**
 * Quickfix button, applied to native <button> and <a> elements so semantics and
 * keyboard behaviour stay native.
 *   primary   blue: the main action on a screen
 *   accent    orange: booking and payment actions (the Quickfix call to action)
 *   secondary outlined, for alternatives
 *   ghost     text-only, for low-emphasis actions
 */
@Component({
  selector: 'button[qfButton], a[qfButton]',
  imports: [SpinnerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'qf-button',
    '[class]': '"qf-button--" + variant() + " qf-button--" + size()',
    '[class.qf-button--block]': 'block()',
    '[class.qf-button--loading]': 'loading()',
    '[attr.aria-busy]': 'loading() || null',
    '[attr.disabled]': 'loading() || disabled() ? "" : null',
  },
  template: `
    @if (loading()) {
      <qf-spinner class="qf-button__spinner" [size]="size() === 'sm' ? 14 : 18" />
    }
    <span class="qf-button__label"><ng-content /></span>
  `,
  styleUrl: './button.component.scss',
})
export class ButtonComponent {
  readonly variant = input<ButtonVariant>('primary');
  readonly size = input<ButtonSize>('md');
  readonly block = input(false, { transform: booleanAttribute });
  readonly loading = input(false, { transform: booleanAttribute });
  readonly disabled = input(false, { transform: booleanAttribute });
}

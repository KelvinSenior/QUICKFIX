import { Directive, input, signal } from '@angular/core';

/**
 * Show/hide toggle for a password input:
 *   <input qfInput #pw type="password" ... />
 *   <button qfFieldSuffix type="button" [qfPasswordToggle]="pw" #t="qfPasswordToggle">
 */
@Directive({
  selector: 'button[qfPasswordToggle]',
  exportAs: 'qfPasswordToggle',
  host: {
    type: 'button',
    class: 'qf-password-toggle',
    '[attr.aria-label]': 'visible() ? "Hide password" : "Show password"',
    '[attr.aria-pressed]': 'visible()',
    '(click)': 'toggle()',
  },
})
export class PasswordToggleDirective {
  readonly target = input.required<HTMLInputElement>({ alias: 'qfPasswordToggle' });
  readonly visible = signal(false);

  toggle(): void {
    this.visible.update((v) => !v);
    this.target().type = this.visible() ? 'text' : 'password';
  }
}

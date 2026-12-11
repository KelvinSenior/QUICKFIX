import { ChangeDetectionStrategy, Component, booleanAttribute, input } from '@angular/core';
import { RouterLink } from '@angular/router';

/**
 * The Quickfix lock-up: logo mark plus the serif "QuickFix" wordmark from the brand
 * references. The mark is a flat vector rendering of the original logo for use on
 * light backgrounds; the original artwork is used as-is on dark brand panels.
 */
@Component({
  selector: 'qf-logo',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a class="logo" routerLink="/" [class.inverse]="inverse()" aria-label="Quickfix home">
      <img src="brand/quickfix-mark.svg" alt="" [style.height.px]="height()" />
      @if (!markOnly()) {
        <span class="wordmark" [style.font-size.px]="height() * 0.72">QuickFix</span>
      }
    </a>
  `,
  styles: `
    .logo {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      color: var(--qf-blue-800);
      text-decoration: none;
      border-radius: var(--qf-radius-sm);
    }
    .logo:hover { text-decoration: none; color: var(--qf-blue-800); }
    .logo.inverse, .logo.inverse:hover { color: #fff; }
    img { width: auto; }
    .wordmark {
      font-family: var(--qf-font-brand);
      font-weight: 400;
      letter-spacing: 0.01em;
      line-height: 1;
    }
  `,
})
export class LogoComponent {
  readonly height = input(34);
  readonly markOnly = input(false, { transform: booleanAttribute });
  readonly inverse = input(false, { transform: booleanAttribute });
}

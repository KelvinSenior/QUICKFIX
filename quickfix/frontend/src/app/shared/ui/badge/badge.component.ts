import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type BadgeTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger' | 'accent';

/** Small status pill: verification states, booking statuses, roles. */
@Component({
  selector: 'qf-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': '"tone-" + tone()' },
  template: `<span class="dot" aria-hidden="true"></span><ng-content />`,
  styles: `
    :host {
      --_fg: var(--qf-gray-700);
      --_bg: var(--qf-gray-100);
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 3px 10px;
      font-size: var(--qf-text-xs);
      font-weight: var(--qf-weight-semibold);
      line-height: 1.4;
      color: var(--_fg);
      background: var(--_bg);
      border-radius: var(--qf-radius-full);
      white-space: nowrap;
    }
    :host(.tone-info) { --_fg: var(--qf-blue-800); --_bg: var(--qf-blue-50); }
    :host(.tone-success) { --_fg: #166534; --_bg: var(--qf-color-success-soft); }
    :host(.tone-warning) { --_fg: #92400e; --_bg: var(--qf-color-warning-soft); }
    :host(.tone-danger) { --_fg: #991b1b; --_bg: var(--qf-color-danger-soft); }
    :host(.tone-accent) { --_fg: var(--qf-orange-700); --_bg: var(--qf-orange-50); }
    .dot { width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
  `,
})
export class BadgeComponent {
  readonly tone = input<BadgeTone>('neutral');
}

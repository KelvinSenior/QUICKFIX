import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { IconComponent } from '../icon/icon.component';
import { IconName } from '../icon/icons';

export type AlertTone = 'info' | 'success' | 'warning' | 'danger';

const ICON: Record<AlertTone, IconName> = {
  info: 'info',
  success: 'circle-check',
  warning: 'triangle-alert',
  danger: 'circle-alert',
};

@Component({
  selector: 'qf-alert',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class]': '"tone-" + tone()',
    // Errors interrupt screen readers; other tones are announced politely.
    '[attr.role]': 'tone() === "danger" ? "alert" : "status"',
  },
  template: `
    <qf-icon class="icon" [name]="icon()" [size]="20" />
    <div class="body">
      @if (title()) {
        <p class="title">{{ title() }}</p>
      }
      <div class="content"><ng-content /></div>
    </div>
  `,
  styles: `
    :host {
      --_fg: var(--qf-color-primary-strong);
      --_bg: var(--qf-color-primary-soft);
      --_border: var(--qf-color-primary-soft-border);
      display: flex;
      gap: var(--qf-space-3);
      padding: var(--qf-space-3) var(--qf-space-4);
      color: var(--qf-color-text);
      background: var(--_bg);
      border: 1px solid var(--_border);
      border-radius: var(--qf-radius-md);
      font-size: var(--qf-text-sm);
      line-height: var(--qf-leading-snug);
    }
    :host(.tone-success) { --_fg: var(--qf-color-success); --_bg: var(--qf-color-success-soft); --_border: #bbf7d0; }
    :host(.tone-warning) { --_fg: var(--qf-color-warning); --_bg: var(--qf-color-warning-soft); --_border: #fde68a; }
    :host(.tone-danger) { --_fg: var(--qf-color-danger); --_bg: var(--qf-color-danger-soft); --_border: #fecaca; }
    .icon { color: var(--_fg); margin-top: 1px; }
    .body { display: grid; gap: 2px; min-width: 0; }
    .title { font-weight: var(--qf-weight-semibold); }
  `,
})
export class AlertComponent {
  readonly tone = input<AlertTone>('info');
  readonly title = input<string>();
  protected readonly icon = computed(() => ICON[this.tone()]);
}

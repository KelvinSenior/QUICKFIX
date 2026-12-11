import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { IconComponent } from '../icon/icon.component';
import { IconName } from '../icon/icons';

/** Friendly placeholder when a list has nothing in it yet, with a next step. */
@Component({
  selector: 'qf-empty-state',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="icon"><qf-icon [name]="icon()" [size]="26" /></span>
    <h2>{{ title() }}</h2>
    @if (description()) {
      <p>{{ description() }}</p>
    }
    <div class="actions"><ng-content /></div>
  `,
  styles: `
    :host {
      display: grid;
      justify-items: center;
      gap: var(--qf-space-2);
      padding: var(--qf-space-10) var(--qf-space-6);
      text-align: center;
      background: var(--qf-color-surface);
      border: 1px dashed var(--qf-color-border-strong);
      border-radius: var(--qf-radius-lg);
    }
    .icon {
      display: grid;
      place-items: center;
      width: 56px;
      height: 56px;
      margin-bottom: var(--qf-space-2);
      color: var(--qf-color-primary);
      background: var(--qf-color-primary-soft);
      border-radius: 50%;
    }
    h2 { font-size: var(--qf-text-lg); }
    p { max-width: 28rem; color: var(--qf-color-text-secondary); }
    .actions { margin-top: var(--qf-space-3); }
    .actions:empty { display: none; }
  `,
})
export class EmptyStateComponent {
  readonly icon = input<IconName>('info');
  readonly title = input.required<string>();
  readonly description = input<string>();
}

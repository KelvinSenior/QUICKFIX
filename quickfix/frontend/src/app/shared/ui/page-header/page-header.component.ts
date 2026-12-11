import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Title block at the top of a page, with optional actions on the right. */
@Component({
  selector: 'qf-page-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="text">
      @if (eyebrow()) {
        <p class="qf-eyebrow">{{ eyebrow() }}</p>
      }
      <h1>{{ title() }}</h1>
      @if (description()) {
        <p class="description">{{ description() }}</p>
      }
    </div>
    <div class="actions"><ng-content /></div>
  `,
  styles: `
    :host {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      justify-content: space-between;
      gap: var(--qf-space-4);
      margin-bottom: var(--qf-space-6);
    }
    h1 { margin-top: var(--qf-space-1); font-size: var(--qf-text-2xl); }
    .description { margin-top: var(--qf-space-1); max-width: 40rem; color: var(--qf-color-text-secondary); }
    .actions { display: flex; gap: var(--qf-space-2); }
    .actions:empty { display: none; }
  `,
})
export class PageHeaderComponent {
  readonly title = input.required<string>();
  readonly description = input<string>();
  readonly eyebrow = input<string>();
}

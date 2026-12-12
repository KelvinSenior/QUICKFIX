import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { IconComponent } from '../icon/icon.component';

/** "★ 4.9 (128)", or "New" for professionals without reviews yet. */
@Component({
  selector: 'qf-rating',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (count() > 0) {
      <span class="visible" aria-hidden="true">
        <qf-icon class="star" name="star" [size]="size()" />
        <span class="value">{{ display() }}</span>
        <span class="count">({{ count() }})</span>
      </span>
      <span class="qf-visually-hidden">Rated {{ display() }} out of 5 from {{ count() }} reviews</span>
    } @else {
      <span class="new">New<span class="qf-visually-hidden"> professional, no reviews yet</span></span>
    }
  `,
  styles: `
    :host { display: inline-flex; align-items: center; gap: 4px; font-size: var(--qf-text-sm); }
    .star { color: #f59e0b; fill: #f59e0b; }
    :host ::ng-deep .star svg { fill: currentColor; }
    .value { font-weight: var(--qf-weight-semibold); color: var(--qf-color-text); }
    .count { color: var(--qf-color-text-muted); }
    .visible { display: inline-flex; align-items: center; gap: 4px; }
    .new {
      padding: 1px 8px;
      font-size: var(--qf-text-xs);
      font-weight: var(--qf-weight-semibold);
      color: var(--qf-blue-800);
      background: var(--qf-color-primary-soft);
      border-radius: var(--qf-radius-full);
    }
  `,
})
export class RatingComponent {
  readonly value = input.required<string | number>();
  readonly count = input(0);
  readonly size = input(16);

  protected readonly display = computed(() => Number(this.value()).toFixed(1));
}

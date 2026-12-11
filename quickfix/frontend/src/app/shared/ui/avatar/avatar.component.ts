import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

const BACKGROUNDS = ['#1f57d6', '#0b3f9e', '#0f766e', '#7c3aed', '#b45309', '#be185d', '#334155'];

/** Profile photo, falling back to initials on a colour derived from the name. */
@Component({
  selector: 'qf-avatar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[style.width.px]': 'size()',
    '[style.height.px]': 'size()',
    '[style.font-size.px]': 'size() * 0.4',
    '[style.background]': 'src() ? null : background()',
  },
  template: `
    @if (src()) {
      <img [src]="src()" [alt]="name()" />
    } @else {
      <span aria-hidden="true">{{ initials() }}</span>
      <span class="qf-visually-hidden">{{ name() }}</span>
    }
  `,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      overflow: hidden;
      color: #fff;
      font-weight: var(--qf-weight-semibold);
      border-radius: 50%;
      user-select: none;
    }
    img { width: 100%; height: 100%; object-fit: cover; }
  `,
})
export class AvatarComponent {
  readonly name = input.required<string>();
  readonly src = input<string | null>(null);
  readonly size = input(40);

  protected readonly initials = computed(() =>
    this.name()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]!.toUpperCase())
      .join(''),
  );

  protected readonly background = computed(() => {
    let hash = 0;
    for (const char of this.name()) {
      hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
    }
    return BACKGROUNDS[hash % BACKGROUNDS.length];
  });
}

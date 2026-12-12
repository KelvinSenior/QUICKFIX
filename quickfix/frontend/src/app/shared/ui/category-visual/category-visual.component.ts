import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { IconComponent } from '../icon/icon.component';
import { ICONS, IconName } from '../icon/icons';

/** Brand gradients per trade, used until a licensed photo is uploaded for the category. */
const PALETTES: Record<string, [string, string]> = {
  electrical: ['#1f57d6', '#0b3f9e'],
  plumbing: ['#0e7490', '#155e75'],
  carpentry: ['#b45309', '#78350f'],
  painting: ['#7c3aed', '#5b21b6'],
  'auto-mechanics': ['#334155', '#0f172a'],
  cleaning: ['#0f766e', '#115e59'],
  'ac-cooling': ['#0284c7', '#075985'],
  'appliance-repair': ['#be185d', '#831843'],
  handyman: ['#cf3f0a', '#9a3412'],
};

/**
 * The picture for a service: a real photo when one exists (the professional's work, or
 * the category's licensed photo), otherwise a branded gradient with the trade's icon.
 */
@Component({
  selector: 'qf-category-visual',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[style.--qf-a]': 'palette()[0]', '[style.--qf-b]': 'palette()[1]' },
  template: `
    @if (photo()) {
      <img [src]="photo()" [alt]="alt()" loading="lazy" />
    } @else {
      <span class="pattern" aria-hidden="true"></span>
      <qf-icon class="glyph" [name]="iconName()" [size]="iconSize()" />
    }
  `,
  styles: `
    :host {
      position: relative;
      display: grid;
      place-items: center;
      overflow: hidden;
      color: #fff;
      background: linear-gradient(135deg, var(--qf-a), var(--qf-b));
    }
    img { width: 100%; height: 100%; object-fit: cover; }
    .pattern {
      position: absolute;
      inset: 0;
      background:
        radial-gradient(circle at 85% 15%, rgb(255 255 255 / 0.22), transparent 40%),
        radial-gradient(circle at 10% 90%, rgb(255 255 255 / 0.12), transparent 35%);
    }
    .glyph { position: relative; opacity: 0.95; filter: drop-shadow(0 4px 10px rgb(0 0 0 / 0.2)); }
  `,
})
export class CategoryVisualComponent {
  readonly category = input<{ slug: string; icon: string; image?: string | null } | null>(null);
  readonly photo = input<string | null>(null);
  readonly alt = input('');
  readonly iconSize = input(40);

  protected readonly palette = computed(
    () => PALETTES[this.category()?.slug ?? ''] ?? ['#1f57d6', '#0b3f9e'],
  );
  protected readonly iconName = computed<IconName>(() => {
    const icon = this.category()?.icon ?? '';
    return (icon in ICONS ? icon : 'wrench') as IconName;
  });
}

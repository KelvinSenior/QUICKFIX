import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Renderer2,
  effect,
  inject,
  input,
} from '@angular/core';

import { ICONS, IconName } from './icons';

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * Renders a Lucide icon as inline SVG. Icons are decorative (aria-hidden) unless a
 * `label` is given, in which case they're exposed to assistive technology.
 */
@Component({
  selector: 'qf-icon',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'qf-icon',
    '[attr.aria-hidden]': 'label() ? null : "true"',
    '[attr.role]': 'label() ? "img" : null',
    '[attr.aria-label]': 'label() || null',
    '[style.--qf-icon-size.px]': 'size()',
  },
  styles: `
    :host {
      display: inline-flex;
      flex-shrink: 0;
      width: var(--qf-icon-size, 20px);
      height: var(--qf-icon-size, 20px);
      line-height: 0;
    }
    :host ::ng-deep svg { width: 100%; height: 100%; }
  `,
})
export class IconComponent {
  readonly name = input.required<IconName>();
  readonly size = input(20);
  readonly strokeWidth = input(2);
  readonly label = input<string>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly renderer = inject(Renderer2);

  constructor() {
    effect(() => this.render(this.name(), this.strokeWidth()));
  }

  private render(name: IconName, strokeWidth: number): void {
    const el = this.host.nativeElement;
    el.replaceChildren();
    const svg = this.renderer.createElement('svg', SVG_NS) as SVGElement;
    const attrs: Record<string, string> = {
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': String(strokeWidth),
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      focusable: 'false',
    };
    for (const [key, value] of Object.entries(attrs)) {
      this.renderer.setAttribute(svg, key, value);
    }
    for (const [tag, nodeAttrs] of ICONS[name]) {
      const child = this.renderer.createElement(tag, SVG_NS) as SVGElement;
      for (const [key, value] of Object.entries(nodeAttrs)) {
        if (value !== undefined) {
          this.renderer.setAttribute(child, key, String(value));
        }
      }
      this.renderer.appendChild(svg, child);
    }
    this.renderer.appendChild(el, svg);
  }
}

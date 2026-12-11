import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

import { ButtonComponent } from '../../shared/ui/button/button.component';
import { IconComponent } from '../../shared/ui/icon/icon.component';

@Component({
  selector: 'qf-not-found-page',
  imports: [RouterLink, ButtonComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="qf-container page">
      <span class="icon"><qf-icon name="map-pin" [size]="30" /></span>
      <h1>We couldn't find that page</h1>
      <p>The link may be broken, or the page may have moved.</p>
      <a qfButton routerLink="/">Back to home</a>
    </div>
  `,
  styles: `
    .page {
      display: grid;
      justify-items: center;
      gap: var(--qf-space-4);
      padding-top: var(--qf-space-20);
      text-align: center;
    }
    .icon {
      display: grid;
      place-items: center;
      width: 72px;
      height: 72px;
      color: var(--qf-color-primary);
      background: var(--qf-color-primary-soft);
      border-radius: 50%;
    }
    h1 { font-size: var(--qf-text-2xl); }
    p { color: var(--qf-color-text-secondary); }
  `,
})
export class NotFoundPage {}

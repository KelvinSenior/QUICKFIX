import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { ProfessionalListing } from '../../data-access/discovery.models';
import { MoneyPipe } from '../../../../shared/format/money';
import { AvatarComponent } from '../../../../shared/ui/avatar/avatar.component';
import { IconComponent } from '../../../../shared/ui/icon/icon.component';
import { RatingComponent } from '../../../../shared/ui/rating/rating.component';

/** A professional on the homepage and in lists. The whole card links to their profile. */
@Component({
  selector: 'qf-pro-card',
  imports: [RouterLink, MoneyPipe, AvatarComponent, IconComponent, RatingComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a class="card" [routerLink]="['/pros', pro().slug]">
      <div class="top">
        <qf-avatar [name]="pro().display_name" [src]="pro().photo" [size]="56" />
        @if (pro().is_featured) {
          <span class="featured">Featured</span>
        }
      </div>
      <div class="name-row">
        <h3>{{ pro().display_name }}</h3>
        @if (pro().is_verified) {
          <qf-icon class="verified" name="badge-check" [size]="18" label="Verified by Quickfix" />
        }
      </div>
      <p class="meta">{{ pro().primary_category }}<span aria-hidden="true"> · </span>{{ pro().base_locality }}</p>
      <qf-rating [value]="pro().rating_average" [count]="pro().rating_count" />
      <p class="price">
        @if (pro().from_price) {
          From <strong>{{ pro().from_price | money }}</strong>
        } @else {
          <strong>Quote on request</strong>
        }
      </p>
    </a>
  `,
  styleUrl: './pro-card.component.scss',
})
export class ProCardComponent {
  readonly pro = input.required<ProfessionalListing>();
}

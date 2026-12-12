import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { SearchResult } from '../../data-access/discovery.models';
import { DurationPipe, PricePipe } from '../../../../shared/format/money';
import { AvatarComponent } from '../../../../shared/ui/avatar/avatar.component';
import { CategoryVisualComponent } from '../../../../shared/ui/category-visual/category-visual.component';
import { IconComponent } from '../../../../shared/ui/icon/icon.component';
import { RatingComponent } from '../../../../shared/ui/rating/rating.component';

/** A bookable service in search results. Links to its details page. */
@Component({
  selector: 'qf-offering-card',
  imports: [
    RouterLink,
    DurationPipe,
    PricePipe,
    AvatarComponent,
    CategoryVisualComponent,
    IconComponent,
    RatingComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a class="card" [routerLink]="['/services', item().id]">
      <qf-category-visual
        class="visual"
        [category]="item().category"
        [photo]="photo()"
        [alt]="item().title"
        [iconSize]="44"
      />
      <div class="body">
        <p class="category">{{ item().category.name }}</p>
        <h3>{{ item().title }}</h3>
        <div class="pro">
          <qf-avatar [name]="item().professional.display_name" [src]="item().professional.photo" [size]="28" />
          <span class="pro-name">{{ item().professional.display_name }}</span>
          @if (item().professional.is_verified) {
            <qf-icon class="verified" name="badge-check" [size]="16" label="Verified" />
          }
        </div>
        <div class="facts">
          <qf-rating [value]="item().professional.rating_average" [count]="item().professional.rating_count" />
          @if (item().distance_km !== null) {
            <span class="fact"><qf-icon name="map-pin" [size]="14" /> {{ item().distance_km }} km</span>
          } @else if (item().professional.base_locality) {
            <span class="fact"><qf-icon name="map-pin" [size]="14" /> {{ item().professional.base_locality }}</span>
          }
        </div>
        <div class="footer">
          <span class="price">{{ item() | price }}</span>
          <span class="duration"><qf-icon name="clock" [size]="14" /> ~{{ item().duration_minutes | duration }}</span>
        </div>
      </div>
    </a>
  `,
  styleUrl: './offering-card.component.scss',
})
export class OfferingCardComponent {
  readonly item = input.required<SearchResult>();
  protected readonly photo = computed(
    () => this.item().photos[0]?.url ?? this.item().category.image ?? null,
  );
}

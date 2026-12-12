import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';

import { toApiError } from '../../../core/api/api';
import { DurationPipe, PricePipe } from '../../../shared/format/money';
import { AlertComponent } from '../../../shared/ui/alert/alert.component';
import { AvatarComponent } from '../../../shared/ui/avatar/avatar.component';
import { BadgeComponent } from '../../../shared/ui/badge/badge.component';
import { ButtonComponent } from '../../../shared/ui/button/button.component';
import { CategoryVisualComponent } from '../../../shared/ui/category-visual/category-visual.component';
import { EmptyStateComponent } from '../../../shared/ui/empty-state/empty-state.component';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { RatingComponent } from '../../../shared/ui/rating/rating.component';
import { SkeletonComponent } from '../../../shared/ui/skeleton/skeleton.component';
import { DiscoveryApi } from '../data-access/discovery.api';
import { PublicOffering } from '../data-access/discovery.models';

const PRICING_EXPLAINED = {
  fixed: 'One price for the job as described. Extra work is agreed with you first.',
  hourly: 'Charged for the time spent on the job. The typical duration helps you estimate.',
  quote: 'The professional prices the job after reviewing your details and photos.',
};

/** Service details: what's offered, by whom, how it's priced and where it's available. */
@Component({
  selector: 'qf-offering-detail-page',
  imports: [
    RouterLink,
    DurationPipe,
    PricePipe,
    AlertComponent,
    AvatarComponent,
    BadgeComponent,
    ButtonComponent,
    CategoryVisualComponent,
    EmptyStateComponent,
    IconComponent,
    RatingComponent,
    SkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './offering-detail.page.html',
  styleUrl: './offering-detail.page.scss',
})
export class OfferingDetailPage {
  readonly id = input.required<string>();

  private readonly api = inject(DiscoveryApi);
  private readonly title = inject(Title);

  protected readonly offering = signal<PublicOffering | null>(null);
  protected readonly notFound = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly activePhoto = signal(0);

  protected readonly pricingExplained = computed(() => {
    const o = this.offering();
    return o ? PRICING_EXPLAINED[o.pricing_model] : '';
  });

  constructor() {
    effect(() => this.load(this.id()));
  }

  private load(id: string): void {
    this.offering.set(null);
    this.notFound.set(false);
    this.error.set(null);
    this.activePhoto.set(0);
    this.api.offering(id).subscribe({
      next: (offering) => {
        this.offering.set(offering);
        this.title.setTitle(`${offering.title} by ${offering.professional.display_name} · Quickfix`);
      },
      error: (error: unknown) => {
        const apiError = toApiError(error);
        apiError.status === 404 ? this.notFound.set(true) : this.error.set(apiError.detail);
      },
    });
  }
}

import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, effect, inject, input, signal } from '@angular/core';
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
import { PublicProfessional } from '../data-access/discovery.models';

/** A professional's public profile. */
@Component({
  selector: 'qf-professional-page',
  imports: [
    DatePipe,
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
  templateUrl: './professional.page.html',
  styleUrl: './professional.page.scss',
})
export class ProfessionalPage {
  readonly slug = input.required<string>();

  private readonly api = inject(DiscoveryApi);
  private readonly title = inject(Title);

  protected readonly pro = signal<PublicProfessional | null>(null);
  protected readonly notFound = signal(false);
  protected readonly error = signal<string | null>(null);

  constructor() {
    effect(() => this.load(this.slug()));
  }

  private load(slug: string): void {
    this.pro.set(null);
    this.notFound.set(false);
    this.error.set(null);
    this.api.professional(slug).subscribe({
      next: (pro) => {
        this.pro.set(pro);
        this.title.setTitle(`${pro.display_name} · Quickfix`);
      },
      error: (error: unknown) => {
        const apiError = toApiError(error);
        apiError.status === 404 ? this.notFound.set(true) : this.error.set(apiError.detail);
      },
    });
  }
}

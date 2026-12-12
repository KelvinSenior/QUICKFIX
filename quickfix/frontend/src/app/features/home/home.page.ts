import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { toApiError } from '../../core/api/api';
import { AuthService } from '../../core/auth/auth.service';
import { LocationStore } from '../../core/locations/location.store';
import { REGIONS, Region } from '../../core/locations/regions';
import { MoneyPipe } from '../../shared/format/money';
import { AlertComponent } from '../../shared/ui/alert/alert.component';
import { ButtonComponent } from '../../shared/ui/button/button.component';
import { CategoryVisualComponent } from '../../shared/ui/category-visual/category-visual.component';
import { IconComponent } from '../../shared/ui/icon/icon.component';
import { SkeletonComponent } from '../../shared/ui/skeleton/skeleton.component';
import { ToastService } from '../../shared/ui/toast/toast.service';
import { DiscoveryApi } from '../discovery/data-access/discovery.api';
import { HomeData } from '../discovery/data-access/discovery.models';
import { ProCardComponent } from '../discovery/ui/pro-card/pro-card.component';
import { HowItWorksComponent } from './ui/how-it-works.component';
import { ProCtaComponent } from './ui/pro-cta.component';

/** Customer homepage: search, popular services, categories and professionals nearby. */
@Component({
  selector: 'qf-home-page',
  imports: [
    FormsModule,
    RouterLink,
    MoneyPipe,
    AlertComponent,
    ButtonComponent,
    CategoryVisualComponent,
    IconComponent,
    HowItWorksComponent,
    ProCardComponent,
    ProCtaComponent,
    SkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './home.page.html',
  styleUrl: './home.page.scss',
})
export class HomePage {
  protected readonly auth = inject(AuthService);
  protected readonly location = inject(LocationStore);
  private readonly api = inject(DiscoveryApi);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected readonly regions = REGIONS;
  protected readonly data = signal<HomeData | null>(null);
  protected readonly error = signal<string | null>(null);
  protected query = '';

  protected readonly placeName = computed(() => this.location.regionLabel() ?? 'Ghana');
  protected readonly hasProfessionals = computed(() => {
    const d = this.data();
    return !!d && d.featured.length + d.top_rated.length + d.newest.length > 0;
  });


  constructor() {
    effect(() => this.load(this.location.region()));
  }

  protected load(region: Region | null = this.location.region()): void {
    this.error.set(null);
    this.api.home(region).subscribe({
      next: (data) => this.data.set(data),
      error: (error: unknown) => this.error.set(toApiError(error).detail),
    });
  }

  protected search(): void {
    const loc = this.location.location();
    void this.router.navigate(['/search'], {
      queryParams: {
        q: this.query.trim() || null,
        region: loc && loc.source === 'manual' ? loc.region : null,
        lat: loc?.source === 'device' ? loc.lat : null,
        lng: loc?.source === 'device' ? loc.lng : null,
      },
    });
  }

  protected chooseRegion(value: string): void {
    this.location.setRegion((value || null) as Region | null);
  }

  protected async useMyLocation(): Promise<void> {
    const problem = await this.location.useDeviceLocation();
    if (problem) {
      this.toast.error(problem);
    } else {
      this.toast.success(`Showing professionals near you in ${this.location.regionLabel()}.`);
    }
  }
}

import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { toApiError } from '../../../core/api/api';
import { LocationStore } from '../../../core/locations/location.store';
import { REGIONS, Region } from '../../../core/locations/regions';
import { PricingModel } from '../../../shared/format/money';
import { AlertComponent } from '../../../shared/ui/alert/alert.component';
import { ButtonComponent } from '../../../shared/ui/button/button.component';
import { EmptyStateComponent } from '../../../shared/ui/empty-state/empty-state.component';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { SkeletonComponent } from '../../../shared/ui/skeleton/skeleton.component';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { CatalogApi } from '../../catalog/data-access/catalog.api';
import { PRICING_MODELS } from '../../catalog/data-access/catalog.models';
import { DiscoveryApi } from '../data-access/discovery.api';
import { SORT_OPTIONS, SearchFilters, SearchResult, SearchSort } from '../data-access/discovery.models';
import { OfferingCardComponent } from '../ui/offering-card/offering-card.component';

interface Chip {
  key: keyof SearchFilters | 'location';
  label: string;
}

const PARAM_KEYS: (keyof SearchFilters)[] = [
  'q', 'category', 'service', 'region', 'locality', 'min_price', 'max_price',
  'pricing_model', 'min_rating', 'accepting', 'lat', 'lng', 'sort',
];

/**
 * Search results. The URL is the source of truth for filters (shareable, back-button
 * friendly); controls update the URL and the results follow.
 */
@Component({
  selector: 'qf-search-page',
  imports: [
    FormsModule,
    RouterLink,
    AlertComponent,
    ButtonComponent,
    EmptyStateComponent,
    IconComponent,
    OfferingCardComponent,
    SkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './search.page.html',
  styleUrl: './search.page.scss',
})
export class SearchPage {
  // Query parameters, bound by the router.
  readonly q = input<string>();
  readonly category = input<string>();
  readonly service = input<string>();
  readonly region = input<string>();
  readonly locality = input<string>();
  readonly min_price = input<string>();
  readonly max_price = input<string>();
  readonly pricing_model = input<string>();
  readonly min_rating = input<string>();
  readonly accepting = input<string>();
  readonly lat = input<string>();
  readonly lng = input<string>();
  readonly sort = input<string>();

  private readonly api = inject(DiscoveryApi);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  protected readonly location = inject(LocationStore);

  protected readonly categories = toSignal(inject(CatalogApi).categories(), { initialValue: [] });
  protected readonly regions = REGIONS;
  protected readonly pricingModels = PRICING_MODELS;
  protected readonly ratings = [
    { value: '', label: 'Any rating' },
    { value: '4', label: '4.0 and up' },
    { value: '4.5', label: '4.5 and up' },
  ];

  protected readonly filters = computed<SearchFilters>(() => ({
    q: this.q()?.trim() || '',
    category: this.category() ?? '',
    service: this.service() ?? '',
    region: (this.region() ?? '') as Region | '',
    locality: this.locality() ?? '',
    min_price: this.min_price() ?? '',
    max_price: this.max_price() ?? '',
    pricing_model: (this.pricing_model() ?? '') as PricingModel | '',
    min_rating: this.min_rating() ?? '',
    accepting: this.accepting() === 'true',
    lat: this.lat() ? Number(this.lat()) : undefined,
    lng: this.lng() ? Number(this.lng()) : undefined,
    sort: (this.sort() ?? '') as SearchSort | '',
  }));
  protected readonly located = computed(() => this.filters().lat !== undefined);
  protected readonly sortOptions = computed(() =>
    SORT_OPTIONS.filter(
      (o) => (!o.needsLocation || this.located()) && (!o.needsQuery || !!this.filters().q),
    ),
  );
  protected readonly activeSort = computed(() => {
    const f = this.filters();
    return f.sort || (f.q ? 'relevance' : f.lat !== undefined ? 'distance' : 'rating');
  });

  protected readonly results = signal<SearchResult[]>([]);
  protected readonly count = signal<number | null>(null);
  protected readonly page = signal(1);
  protected readonly hasMore = signal(false);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly filtersOpen = signal(false);

  // Free-text inputs edited locally and applied on submit/blur.
  protected queryText = '';
  protected minPrice = '';
  protected maxPrice = '';
  protected localityText = '';

  protected readonly heading = computed(() => {
    const f = this.filters();
    const category = this.categories().find((c) => c.slug === f.category)?.name;
    if (f.q) {
      return `Results for “${f.q}”`;
    }
    return category ?? 'All services';
  });

  protected readonly chips = computed<Chip[]>(() => {
    const f = this.filters();
    const chips: Chip[] = [];
    const category = this.categories().find((c) => c.slug === f.category);
    if (f.category) chips.push({ key: 'category', label: category?.name ?? f.category });
    if (f.service) {
      const words = f.service.replace(/-/g, ' ');
      chips.push({ key: 'service', label: words.charAt(0).toUpperCase() + words.slice(1) });
    }
    if (f.region) chips.push({ key: 'region', label: REGIONS.find((r) => r.value === f.region)?.label ?? f.region });
    if (f.locality) chips.push({ key: 'locality', label: `Near ${f.locality}` });
    if (f.lat !== undefined) chips.push({ key: 'location', label: 'Near my location' });
    if (f.min_price) chips.push({ key: 'min_price', label: `From GH₵${f.min_price}` });
    if (f.max_price) chips.push({ key: 'max_price', label: `Up to GH₵${f.max_price}` });
    if (f.pricing_model) chips.push({ key: 'pricing_model', label: PRICING_MODELS.find((m) => m.value === f.pricing_model)?.label ?? '' });
    if (f.min_rating) chips.push({ key: 'min_rating', label: `${f.min_rating}★ and up` });
    if (f.accepting) chips.push({ key: 'accepting', label: 'Taking new bookings' });
    return chips;
  });
  protected readonly filterCount = computed(() => this.chips().length);

  constructor() {
    effect(() => {
      const filters = this.filters();
      untracked(() => {
        this.queryText = filters.q ?? '';
        this.minPrice = filters.min_price ?? '';
        this.maxPrice = filters.max_price ?? '';
        this.localityText = filters.locality ?? '';
        this.fetch(filters, 1);
      });
    });
  }

  protected update(changes: Partial<Record<keyof SearchFilters, string | number | boolean | null>>): void {
    const queryParams: Record<string, string | number | null> = {};
    for (const key of PARAM_KEYS) {
      queryParams[key] = null;
    }
    const merged = { ...this.filters(), ...changes };
    for (const key of PARAM_KEYS) {
      const value = merged[key];
      if (value !== undefined && value !== null && value !== '' && value !== false) {
        queryParams[key] = value === true ? 'true' : (value as string | number);
      }
    }
    void this.router.navigate([], { queryParams });
  }

  protected submitQuery(): void {
    this.update({ q: this.queryText.trim() || null, sort: null });
  }

  protected applyPrices(): void {
    const clean = (value: string) => (value && Number(value) >= 0 ? String(Number(value)) : null);
    if (clean(this.minPrice) !== (this.filters().min_price || null) || clean(this.maxPrice) !== (this.filters().max_price || null)) {
      this.update({ min_price: clean(this.minPrice), max_price: clean(this.maxPrice) });
    }
  }

  protected applyLocality(): void {
    const value = this.localityText.trim();
    if (value !== (this.filters().locality ?? '')) {
      this.update({ locality: value || null });
    }
  }

  protected remove(chip: Chip): void {
    if (chip.key === 'location') {
      this.update({ lat: null, lng: null, sort: this.activeSort() === 'distance' ? null : this.filters().sort ?? null });
    } else {
      this.update({ [chip.key]: null });
    }
  }

  protected clearAll(): void {
    void this.router.navigate([], { queryParams: this.filters().q ? { q: this.filters().q } : {} });
  }

  protected async nearMe(): Promise<void> {
    const problem = await this.location.useDeviceLocation();
    const loc = this.location.location();
    if (problem || !loc?.lat || !loc.lng) {
      this.toast.error(problem ?? "We couldn't find your location.");
      return;
    }
    this.update({ lat: loc.lat, lng: loc.lng, region: null, sort: null });
  }

  protected loadMore(): void {
    this.fetch(this.filters(), this.page() + 1);
  }

  private fetch(filters: SearchFilters, page: number): void {
    this.loading.set(true);
    this.error.set(null);
    if (page === 1) {
      this.results.set([]);
      this.count.set(null);
    }
    this.api
      .search(filters, page)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (result) => {
          this.results.update((list) => (page === 1 ? result.results : [...list, ...result.results]));
          this.count.set(result.count);
          this.page.set(page);
          this.hasMore.set(!!result.next);
        },
        error: (error: unknown) => this.error.set(toApiError(error).detail),
      });
  }
}

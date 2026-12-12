import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, TestRequest, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { searchParams } from '../data-access/discovery.api';
import { SearchResult } from '../data-access/discovery.models';
import { SearchPage } from './search.page';

function result(id: string): SearchResult {
  return {
    id,
    title: `Service ${id}`,
    description: '',
    pricing_model: 'fixed',
    pricing_model_label: 'Fixed price',
    price: '150.00',
    currency: 'GHS',
    duration_minutes: 60,
    service: { id: 's', name: 'Leak repair', slug: 'leak-repair' },
    category: { id: 'c', name: 'Plumbing', slug: 'plumbing', icon: 'droplets', image: null },
    photos: [],
    distance_km: null,
    professional: {
      slug: 'pro', display_name: 'Boateng Plumbing', headline: '', photo: null, is_verified: true,
      years_experience: 5, rating_average: '4.80', rating_count: 10, completed_jobs_count: 3,
      base_locality: 'Bantama', base_region: 'ashanti', base_region_label: 'Ashanti',
      is_accepting_bookings: true,
    },
  };
}

describe('searchParams', () => {
  it('leaves out empty filters and adds paging', () => {
    const params = searchParams({ q: 'leak', category: '', accepting: false, min_price: '50', lat: undefined }, 2);
    expect(params.toString()).toBe('page=2&page_size=12&q=leak&min_price=50');
  });
});

describe('SearchPage', () => {
  let fixture: ComponentFixture<SearchPage>;
  let http: HttpTestingController;
  let navigate: ReturnType<typeof vi.spyOn>;

  function searchRequest(): TestRequest {
    return http.expectOne((r) => r.url === '/api/v1/search/');
  }

  async function render(inputs: Record<string, string> = {}): Promise<void> {
    fixture = TestBed.createComponent(SearchPage);
    for (const [key, value] of Object.entries(inputs)) {
      fixture.componentRef.setInput(key, value);
    }
    fixture.detectChanges();
    http.expectOne('/api/v1/categories/').flush([
      { id: 'c', name: 'Plumbing', slug: 'plumbing', icon: 'droplets', image: null, description: '', service_count: 5 },
    ]);
    await fixture.whenStable();
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [SearchPage],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  });

  afterEach(() => http.verify());

  it('searches with the filters in the URL', async () => {
    await render({ q: 'leak', category: 'plumbing', max_price: '200', accepting: 'true' });
    const request = searchRequest();
    expect(request.request.params.get('q')).toBe('leak');
    expect(request.request.params.get('category')).toBe('plumbing');
    expect(request.request.params.get('max_price')).toBe('200');
    expect(request.request.params.get('accepting')).toBe('true');
    request.flush({ count: 1, next: null, previous: null, results: [result('1')] });
    await fixture.whenStable();

    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('h1')?.textContent).toContain('Results for “leak”');
    expect(el.querySelectorAll('qf-offering-card').length).toBe(1);
    const chips = [...el.querySelectorAll('.chips button')].map((b) => b.textContent?.trim());
    expect(chips).toEqual(['Plumbing', 'Up to GH₵200', 'Taking new bookings', 'Clear all']);
  });

  it('removing a filter updates the URL and keeps the others', async () => {
    await render({ category: 'plumbing', region: 'ashanti' });
    searchRequest().flush({ count: 0, next: null, previous: null, results: [] });
    await fixture.whenStable();

    const regionChip = [...fixture.nativeElement.querySelectorAll('.chips button')].find((b: Element) =>
      b.textContent?.includes('Ashanti'),
    ) as HTMLButtonElement;
    regionChip.click();

    const [, extras] = navigate.mock.calls[0] as [unknown, { queryParams: Record<string, unknown> }];
    expect(extras.queryParams['category']).toBe('plumbing');
    expect(extras.queryParams['region']).toBeNull();
  });

  it('shows an empty state with a way out', async () => {
    await render({ q: 'zzz', category: 'plumbing' });
    searchRequest().flush({ count: 0, next: null, previous: null, results: [] });
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('No services match');
    expect(fixture.nativeElement.textContent).toContain('Clear filters');
  });

  it('loads more results onto the same list', async () => {
    await render();
    searchRequest().flush({ count: 13, next: 'next', previous: null, results: [result('1')] });
    await fixture.whenStable();

    (fixture.nativeElement.querySelector('.more button') as HTMLButtonElement).click();
    const second = searchRequest();
    expect(second.request.params.get('page')).toBe('2');
    second.flush({ count: 13, next: null, previous: 'prev', results: [result('2')] });
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelectorAll('qf-offering-card').length).toBe(2);
    expect(fixture.nativeElement.querySelector('.more')).toBeNull();
  });
});

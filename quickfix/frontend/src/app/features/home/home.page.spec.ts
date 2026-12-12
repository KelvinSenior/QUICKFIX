import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { LocationStore } from '../../core/locations/location.store';
import { HomeData } from '../discovery/data-access/discovery.models';
import { HomePage } from './home.page';

const EMPTY: HomeData = {
  region: null,
  categories: [],
  popular_services: [],
  featured: [],
  top_rated: [],
  newest: [],
};

describe('HomePage', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [HomePage],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads the homepage for the chosen region and reloads when it changes', async () => {
    TestBed.inject(LocationStore).setRegion('ashanti');
    const fixture = TestBed.createComponent(HomePage);
    fixture.detectChanges();
    const first = http.expectOne((r) => r.url === '/api/v1/home/');
    expect(first.request.params.get('region')).toBe('ashanti');
    first.flush({ ...EMPTY, region: 'ashanti' });
    await fixture.whenStable();

    expect(fixture.nativeElement.textContent).toContain('No professionals in Ashanti yet');

    TestBed.inject(LocationStore).setRegion(null);
    fixture.detectChanges();
    const second = http.expectOne((r) => r.url === '/api/v1/home/');
    expect(second.request.params.has('region')).toBe(false);
    second.flush(EMPTY);
  });

  it('sends the search to the results page with the region', async () => {
    TestBed.inject(LocationStore).setRegion('volta');
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(HomePage);
    fixture.detectChanges();
    http.expectOne((r) => r.url === '/api/v1/home/').flush(EMPTY);
    await fixture.whenStable();

    const input = fixture.nativeElement.querySelector('input[name=q]') as HTMLInputElement;
    input.value = '  fridge repair ';
    input.dispatchEvent(new Event('input'));
    fixture.nativeElement.querySelector('form.search').dispatchEvent(new Event('submit'));

    expect(navigate).toHaveBeenCalledWith(['/search'], {
      queryParams: { q: 'fridge repair', region: 'volta', lat: null, lng: null },
    });
  });
});

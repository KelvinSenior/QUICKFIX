import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { LocationStore } from './location.store';

describe('LocationStore', () => {
  let http: HttpTestingController;

  function create(): LocationStore {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    return TestBed.inject(LocationStore);
  }

  function mockGeolocation(impl: (ok: PositionCallback, fail: PositionErrorCallback) => void): void {
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition: impl },
    });
  }

  beforeEach(() => localStorage.clear());
  afterEach(() => http?.verify());

  it('remembers a chosen region on this device', () => {
    create().setRegion('ashanti');
    expect(JSON.parse(localStorage.getItem('qf.location')!).region).toBe('ashanti');

    TestBed.resetTestingModule();
    const again = create();
    expect(again.region()).toBe('ashanti');
    expect(again.regionLabel()).toBe('Ashanti');
  });

  it('ignores corrupted saved values', () => {
    localStorage.setItem('qf.location', '{"region":"atlantis"}');
    expect(create().region()).toBeNull();
  });

  it('maps the device location to a region', async () => {
    mockGeolocation((ok) =>
      ok({ coords: { latitude: 5.635212, longitude: -0.161234 } } as GeolocationPosition),
    );
    const store = create();
    const done = store.useDeviceLocation();
    await Promise.resolve();
    const request = http.expectOne((r) => r.url === '/api/v1/locations/nearest-region/');
    expect(request.request.params.get('lat')).toBe('5.6352'); // rounded: ~10 m is plenty
    request.flush({ value: 'greater_accra' });

    expect(await done).toBeNull();
    expect(store.location()).toEqual({ region: 'greater_accra', lat: 5.6352, lng: -0.1612, source: 'device' });
    expect(store.hasCoordinates()).toBe(true);
  });

  it('explains when location access is blocked', async () => {
    mockGeolocation((_ok, fail) =>
      fail!({ code: 1, PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3, message: '' } as GeolocationPositionError),
    );
    const store = create();
    expect(await store.useDeviceLocation()).toContain('Location access is blocked');
    expect(store.location()).toBeNull();
    expect(store.locating()).toBe(false);
  });
});

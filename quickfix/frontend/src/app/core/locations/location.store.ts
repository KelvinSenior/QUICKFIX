import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { API_URL, toApiError } from '../api/api';
import { REGIONS, Region } from './regions';

export interface CustomerLocation {
  region: Region;
  /** Device coordinates, only when the customer chose "Use my location". */
  lat?: number;
  lng?: number;
  source: 'manual' | 'device';
}

const STORAGE_KEY = 'qf.location';
const PERMISSION_DENIED = 1;

/** GeolocationPositionError isn't defined in every environment, so check the shape. */
function isGeolocationError(error: unknown): error is { code: number } {
  return typeof error === 'object' && error !== null && 'code' in error && 'PERMISSION_DENIED' in error;
}

function isRegion(value: unknown): value is Region {
  return REGIONS.some((r) => r.value === value);
}

function read(): CustomerLocation | null {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    return parsed && isRegion(parsed.region) ? (parsed as CustomerLocation) : null;
  } catch {
    return null;
  }
}

/**
 * Where the customer is looking for services. Remembered on this device only (never
 * sent anywhere except as search parameters). Device coordinates come from the
 * browser's geolocation permission and are mapped to a region by the API.
 */
@Injectable({ providedIn: 'root' })
export class LocationStore {
  private readonly http = inject(HttpClient);
  private readonly state = signal<CustomerLocation | null>(read());

  readonly location = this.state.asReadonly();
  readonly region = computed(() => this.state()?.region ?? null);
  readonly regionLabel = computed(() => REGIONS.find((r) => r.value === this.region())?.label ?? null);
  readonly hasCoordinates = computed(() => {
    const s = this.state();
    return s?.lat !== undefined && s?.lng !== undefined;
  });
  readonly locating = signal(false);

  setRegion(region: Region | null): void {
    this.save(region ? { region, source: 'manual' } : null);
  }

  /** Ask the browser for the device location. Resolves to an error message, or null. */
  async useDeviceLocation(): Promise<string | null> {
    if (!('geolocation' in navigator)) {
      return "This browser can't share your location. Choose your region instead.";
    }
    this.locating.set(true);
    try {
      const position = await new Promise<GeolocationPosition>((resolve, reject) =>
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: false,
          timeout: 10000,
          maximumAge: 5 * 60 * 1000,
        }),
      );
      const lat = Number(position.coords.latitude.toFixed(4));
      const lng = Number(position.coords.longitude.toFixed(4));
      const params = new HttpParams().set('lat', lat).set('lng', lng);
      const region = await firstValueFrom(
        this.http.get<{ value: Region }>(`${API_URL}/locations/nearest-region/`, { params }),
      );
      this.save({ region: region.value, lat, lng, source: 'device' });
      return null;
    } catch (error) {
      if (isGeolocationError(error)) {
        return error.code === PERMISSION_DENIED
          ? 'Location access is blocked. Allow it in your browser settings, or choose your region.'
          : "We couldn't find your location. Choose your region instead.";
      }
      return toApiError(error).detail;
    } finally {
      this.locating.set(false);
    }
  }

  private save(location: CustomerLocation | null): void {
    this.state.set(location);
    try {
      if (location) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(location));
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // Storage can be unavailable (private mode); the choice still applies this session.
    }
  }
}

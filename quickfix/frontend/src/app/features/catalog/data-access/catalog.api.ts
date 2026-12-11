import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, shareReplay } from 'rxjs';

import { API_URL } from '../../../core/api/api';
import { CatalogService, Category } from './catalog.models';

/** Public catalogue. The category and service lists rarely change, so they're cached. */
@Injectable({ providedIn: 'root' })
export class CatalogApi {
  private readonly http = inject(HttpClient);
  private categories$?: Observable<Category[]>;
  private services$?: Observable<CatalogService[]>;

  categories(): Observable<Category[]> {
    this.categories$ ??= this.http.get<Category[]>(`${API_URL}/categories/`).pipe(shareReplay(1));
    return this.categories$;
  }

  /** Every active catalogue service, optionally for one category. */
  services(category?: string): Observable<CatalogService[]> {
    if (category) {
      const params = new HttpParams().set('category', category);
      return this.http.get<CatalogService[]>(`${API_URL}/services/`, { params });
    }
    this.services$ ??= this.http.get<CatalogService[]>(`${API_URL}/services/`).pipe(shareReplay(1));
    return this.services$;
  }
}

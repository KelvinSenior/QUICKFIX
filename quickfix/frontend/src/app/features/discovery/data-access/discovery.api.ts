import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { API_URL } from '../../../core/api/api';
import { Page } from '../../../core/api/pagination';
import { Region } from '../../../core/locations/regions';
import {
  HomeData,
  PublicOffering,
  PublicProfessional,
  SearchFilters,
  SearchResult,
} from './discovery.models';

export const SEARCH_PAGE_SIZE = 12;

/** Turn filters into query parameters, leaving out anything empty. */
export function searchParams(filters: SearchFilters, page = 1): HttpParams {
  let params = new HttpParams().set('page', page).set('page_size', SEARCH_PAGE_SIZE);
  for (const [key, value] of Object.entries(filters)) {
    if (value === undefined || value === null || value === '' || value === false) {
      continue;
    }
    params = params.set(key, String(value));
  }
  return params;
}

@Injectable({ providedIn: 'root' })
export class DiscoveryApi {
  private readonly http = inject(HttpClient);

  home(region?: Region | null): Observable<HomeData> {
    const params = region ? new HttpParams().set('region', region) : undefined;
    return this.http.get<HomeData>(`${API_URL}/home/`, { params });
  }

  search(filters: SearchFilters, page = 1): Observable<Page<SearchResult>> {
    return this.http.get<Page<SearchResult>>(`${API_URL}/search/`, {
      params: searchParams(filters, page),
    });
  }

  offering(id: string): Observable<PublicOffering> {
    return this.http.get<PublicOffering>(`${API_URL}/offerings/${id}/`);
  }

  professional(slug: string): Observable<PublicProfessional> {
    return this.http.get<PublicProfessional>(`${API_URL}/professionals/${slug}/`);
  }
}

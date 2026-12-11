import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { API_URL } from '../../../core/api/api';
import { Page } from '../../../core/api/pagination';
import { SubmissionStatus } from '../../pro/data-access/pro.models';
import { AdminVerification, AdminVerificationDetail } from './admin.models';

const VERIFICATIONS = `${API_URL}/admin/verifications`;

@Injectable({ providedIn: 'root' })
export class AdminApi {
  private readonly http = inject(HttpClient);

  verifications(status: SubmissionStatus, page = 1): Observable<Page<AdminVerification>> {
    const params = new HttpParams().set('status', status).set('page', page);
    return this.http.get<Page<AdminVerification>>(`${VERIFICATIONS}/`, { params });
  }

  verification(id: string): Observable<AdminVerificationDetail> {
    return this.http.get<AdminVerificationDetail>(`${VERIFICATIONS}/${id}/`);
  }

  approve(id: string): Observable<AdminVerificationDetail> {
    return this.http.post<AdminVerificationDetail>(`${VERIFICATIONS}/${id}/approve/`, null);
  }

  reject(id: string, reason: string): Observable<AdminVerificationDetail> {
    return this.http.post<AdminVerificationDetail>(`${VERIFICATIONS}/${id}/reject/`, { reason });
  }

  /**
   * Identity documents need the bearer token, so they're fetched as blobs rather than
   * linked directly. `url` is the API path returned with the verification.
   */
  document(url: string): Observable<Blob> {
    return this.http.get(url, { responseType: 'blob' });
  }
}

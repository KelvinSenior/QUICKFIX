import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { API_URL } from '../../../core/api/api';
import { OfferingPhoto } from '../../catalog/data-access/catalog.models';
import {
  ProOffering,
  ProOfferingInput,
  ProProfile,
  ProProfileUpdate,
  ProVerification,
  ServiceArea,
  VerificationSubmission,
} from './pro.models';

const PRO = `${API_URL}/pro`;

/** HTTP client for a professional's own data. The server scopes everything to them. */
@Injectable({ providedIn: 'root' })
export class ProApi {
  private readonly http = inject(HttpClient);

  profile(): Observable<ProProfile> {
    return this.http.get<ProProfile>(`${PRO}/profile/`);
  }

  updateProfile(body: ProProfileUpdate): Observable<ProProfile> {
    return this.http.patch<ProProfile>(`${PRO}/profile/`, body);
  }

  uploadPhoto(file: File): Observable<ProProfile> {
    const form = new FormData();
    form.append('photo', file);
    return this.http.put<ProProfile>(`${PRO}/profile/photo/`, form);
  }

  removePhoto(): Observable<ProProfile> {
    return this.http.delete<ProProfile>(`${PRO}/profile/photo/`);
  }

  offerings(): Observable<ProOffering[]> {
    return this.http.get<ProOffering[]>(`${PRO}/offerings/`);
  }

  offering(id: string): Observable<ProOffering> {
    return this.http.get<ProOffering>(`${PRO}/offerings/${id}/`);
  }

  createOffering(body: ProOfferingInput): Observable<ProOffering> {
    return this.http.post<ProOffering>(`${PRO}/offerings/`, body);
  }

  updateOffering(id: string, body: ProOfferingInput): Observable<ProOffering> {
    return this.http.patch<ProOffering>(`${PRO}/offerings/${id}/`, body);
  }

  /** Resolves to `{ detail }` when the listing had bookings and was deactivated instead. */
  deleteOffering(id: string): Observable<{ detail: string } | null> {
    return this.http.delete<{ detail: string } | null>(`${PRO}/offerings/${id}/`);
  }

  addOfferingPhoto(id: string, file: File, caption = ''): Observable<OfferingPhoto> {
    const form = new FormData();
    form.append('image', file);
    form.append('caption', caption);
    return this.http.post<OfferingPhoto>(`${PRO}/offerings/${id}/photos/`, form);
  }

  deleteOfferingPhoto(offeringId: string, photoId: string): Observable<void> {
    return this.http.delete<void>(`${PRO}/offerings/${offeringId}/photos/${photoId}/`);
  }

  serviceAreas(): Observable<ServiceArea[]> {
    return this.http.get<ServiceArea[]>(`${PRO}/service-areas/`);
  }

  addServiceArea(body: Pick<ServiceArea, 'locality' | 'region' | 'radius_km'>): Observable<ServiceArea> {
    return this.http.post<ServiceArea>(`${PRO}/service-areas/`, body);
  }

  deleteServiceArea(id: string): Observable<void> {
    return this.http.delete<void>(`${PRO}/service-areas/${id}/`);
  }

  verification(): Observable<ProVerification | null> {
    return this.http.get<ProVerification | null>(`${PRO}/verification/`);
  }

  submitVerification(submission: VerificationSubmission): Observable<ProVerification> {
    const form = new FormData();
    form.append('id_type', submission.id_type);
    form.append('id_number', submission.id_number);
    form.append('business_registration_number', submission.business_registration_number);
    for (const [kind, file] of Object.entries(submission.documents)) {
      if (file) {
        form.append(kind, file);
      }
    }
    return this.http.post<ProVerification>(`${PRO}/verification/`, form);
  }
}

import { VerificationStatus } from '../../../core/auth/auth.models';
import { Region } from '../../../core/locations/regions';
import { PricingModel } from '../../../shared/format/money';
import { CatalogService, OfferingPhoto } from '../../catalog/data-access/catalog.models';

export interface ProfileCompletion {
  profile: boolean;
  services: boolean;
  service_areas: boolean;
  submitted: boolean;
  can_submit: boolean;
}

export interface ProProfile {
  id: string;
  slug: string;
  display_name: string;
  business_name: string;
  headline: string;
  bio: string;
  photo: string | null;
  years_experience: number;
  skills: string[];
  base_locality: string;
  base_region: Region | '';
  is_accepting_bookings: boolean;
  verification_status: VerificationStatus;
  verified_at: string | null;
  rating_average: string;
  rating_count: number;
  completed_jobs_count: number;
  completion: ProfileCompletion;
}

export type ProProfileUpdate = Partial<
  Pick<
    ProProfile,
    | 'display_name'
    | 'business_name'
    | 'headline'
    | 'bio'
    | 'years_experience'
    | 'skills'
    | 'base_locality'
    | 'base_region'
    | 'is_accepting_bookings'
  >
>;

export interface ProOffering {
  id: string;
  service: CatalogService;
  title: string;
  display_title: string;
  description: string;
  pricing_model: PricingModel;
  price: string | null;
  currency: string;
  duration_minutes: number;
  is_active: boolean;
  photos: OfferingPhoto[];
  created_at: string;
}

export interface ProOfferingInput {
  service_id?: string;
  title?: string;
  description?: string;
  pricing_model?: PricingModel;
  price?: string | null;
  duration_minutes?: number;
  is_active?: boolean;
}

export interface ServiceArea {
  id: string;
  locality: string;
  region: Region;
  region_label: string;
  radius_km: number;
}

export type IdType = 'ghana_card' | 'passport' | 'drivers_licence' | 'voter_id';
export type DocumentKind = 'id_front' | 'id_back' | 'selfie' | 'business_certificate' | 'trade_certificate';
export type SubmissionStatus = 'pending' | 'approved' | 'rejected';

export const ID_TYPES: { value: IdType; label: string; example: string }[] = [
  { value: 'ghana_card', label: 'Ghana Card', example: 'GHA-123456789-0' },
  { value: 'passport', label: 'Passport', example: 'G1234567' },
  { value: 'drivers_licence', label: "Driver's licence", example: 'ABC-12345678-12345' },
  { value: 'voter_id', label: 'Voter ID card', example: '1234567890' },
];

export interface VerificationDocumentSummary {
  id: string;
  kind: DocumentKind;
  kind_label: string;
  content_type: string;
}

export interface ProVerification {
  id: string;
  status: SubmissionStatus;
  status_label: string;
  id_type: IdType;
  id_type_label: string;
  id_number: string;
  business_registration_number: string;
  submitted_at: string;
  reviewed_at: string | null;
  rejection_reason: string;
  documents: VerificationDocumentSummary[];
}

export interface VerificationSubmission {
  id_type: IdType;
  id_number: string;
  business_registration_number: string;
  documents: Partial<Record<DocumentKind, File>>;
}

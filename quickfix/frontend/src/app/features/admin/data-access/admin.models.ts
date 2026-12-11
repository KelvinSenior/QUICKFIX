import { VerificationStatus } from '../../../core/auth/auth.models';
import { OfferingSummary } from '../../catalog/data-access/catalog.models';
import { IdType, SubmissionStatus } from '../../pro/data-access/pro.models';

export interface AdminProfessionalSummary {
  id: string;
  slug: string;
  display_name: string;
  full_name: string;
  email: string;
  phone_number: string | null;
  photo: string | null;
  verification_status: VerificationStatus;
}

export interface AdminVerification {
  id: string;
  status: SubmissionStatus;
  status_label: string;
  id_type: IdType;
  id_type_label: string;
  submitted_at: string;
  reviewed_at: string | null;
  professional: AdminProfessionalSummary;
}

export interface AdminDocument {
  id: string;
  kind: string;
  kind_label: string;
  content_type: string;
  url: string;
}

export interface AdminVerificationDetail extends AdminVerification {
  id_number: string;
  business_registration_number: string;
  rejection_reason: string;
  reviewed_by: string | null;
  documents: AdminDocument[];
  profile: {
    headline: string;
    bio: string;
    photo: string | null;
    years_experience: number;
    skills: string[];
    base_locality: string;
    base_region_label: string;
    business_name: string;
    service_areas: { locality: string; region_label: string; radius_km: number }[];
    offerings: OfferingSummary[];
  };
}

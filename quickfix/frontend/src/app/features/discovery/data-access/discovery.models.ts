import { Region } from '../../../core/locations/regions';
import { PricingModel } from '../../../shared/format/money';
import { Category, CategoryRef, OfferingSummary, ServiceRef } from '../../catalog/data-access/catalog.models';

export interface ProfessionalCard {
  slug: string;
  display_name: string;
  headline: string;
  photo: string | null;
  is_verified: boolean;
  years_experience: number;
  rating_average: string;
  rating_count: number;
  completed_jobs_count: number;
  base_locality: string;
  base_region: Region | '';
  base_region_label: string;
  is_accepting_bookings: boolean;
}

export interface ProfessionalListing extends ProfessionalCard {
  from_price: string | null;
  offering_count: number;
  primary_category: string | null;
  is_featured: boolean;
}

export interface PublicServiceArea {
  locality: string;
  region: Region;
  region_label: string;
  radius_km: number;
}

export interface PublicProfessional extends ProfessionalCard {
  bio: string;
  skills: string[];
  verified_since: string | null;
  member_since: string;
  service_areas: PublicServiceArea[];
  offerings: OfferingSummary[];
}

export interface PublicOffering extends OfferingSummary {
  professional: ProfessionalCard;
  service_areas: PublicServiceArea[];
}

export interface SearchResult extends OfferingSummary {
  professional: ProfessionalCard;
  distance_km: number | null;
}

export interface PopularService extends ServiceRef {
  category: CategoryRef;
  offering_count: number;
  from_price: string | null;
  currency: string;
}

export interface CategoryListing extends Category {
  offering_count: number;
}

export interface HomeData {
  region: Region | null;
  categories: CategoryListing[];
  popular_services: PopularService[];
  featured: ProfessionalListing[];
  top_rated: ProfessionalListing[];
  newest: ProfessionalListing[];
}

export type SearchSort = 'relevance' | 'distance' | 'rating' | 'price_low' | 'price_high' | 'newest';

/** Everything the search page can filter by; mirrors the URL query parameters. */
export interface SearchFilters {
  q?: string;
  category?: string;
  service?: string;
  region?: Region | '';
  locality?: string;
  min_price?: string;
  max_price?: string;
  pricing_model?: PricingModel | '';
  min_rating?: string;
  accepting?: boolean;
  lat?: number;
  lng?: number;
  sort?: SearchSort | '';
}

export const SORT_OPTIONS: { value: SearchSort; label: string; needsLocation?: boolean; needsQuery?: boolean }[] = [
  { value: 'relevance', label: 'Best match', needsQuery: true },
  { value: 'distance', label: 'Nearest', needsLocation: true },
  { value: 'rating', label: 'Highest rated' },
  { value: 'price_low', label: 'Price: low to high' },
  { value: 'price_high', label: 'Price: high to low' },
  { value: 'newest', label: 'Newest' },
];

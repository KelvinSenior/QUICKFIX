import { PricingModel } from '../../../shared/format/money';

export interface CategoryRef {
  id: string;
  name: string;
  slug: string;
  icon: string;
  /** Licensed category photo, when an administrator has uploaded one. */
  image: string | null;
}

export interface Category extends CategoryRef {
  description: string;
  service_count: number;
}

export interface ServiceRef {
  id: string;
  name: string;
  slug: string;
}

export interface CatalogService extends ServiceRef {
  description: string;
  default_duration_minutes: number;
  category: CategoryRef;
}

export interface OfferingPhoto {
  id: string;
  url: string;
  caption: string;
}

export interface OfferingSummary {
  id: string;
  title: string;
  description: string;
  pricing_model: PricingModel;
  pricing_model_label: string;
  price: string | null;
  currency: string;
  duration_minutes: number;
  service: ServiceRef;
  category: CategoryRef;
  photos: OfferingPhoto[];
}

export const PRICING_MODELS: { value: PricingModel; label: string; hint: string }[] = [
  { value: 'fixed', label: 'Fixed price', hint: 'One price for the whole job.' },
  { value: 'hourly', label: 'Hourly', hint: 'Charged per hour of work.' },
  { value: 'quote', label: 'Quote', hint: 'You price each job after seeing it.' },
];

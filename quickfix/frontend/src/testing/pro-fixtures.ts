import { ProOffering, ProProfile } from '../app/features/pro/data-access/pro.models';

export function makeProProfile(overrides: Partial<ProProfile> = {}): ProProfile {
  return {
    id: 'pro-1',
    slug: 'djan-electricals-abc123',
    display_name: 'Djan Electricals',
    business_name: 'Djan Electricals',
    headline: '',
    bio: '',
    photo: null,
    years_experience: 0,
    skills: [],
    base_locality: '',
    base_region: '',
    is_accepting_bookings: true,
    verification_status: 'draft',
    verified_at: null,
    rating_average: '0.00',
    rating_count: 0,
    completed_jobs_count: 0,
    completion: { profile: false, services: false, service_areas: false, submitted: false, can_submit: false },
    ...overrides,
  };
}

export function makeOffering(overrides: Partial<ProOffering> = {}): ProOffering {
  return {
    id: 'off-1',
    service: {
      id: 'svc-1',
      name: 'Socket and switch installation',
      slug: 'socket-and-switch-installation',
      description: '',
      default_duration_minutes: 60,
      category: { id: 'cat-1', name: 'Electrical', slug: 'electrical', icon: 'zap', image: null },
    },
    title: '',
    display_title: 'Socket and switch installation',
    description: '',
    pricing_model: 'fixed',
    price: '150.00',
    currency: 'GHS',
    duration_minutes: 60,
    is_active: true,
    photos: [],
    created_at: '2026-12-01T10:00:00Z',
    ...overrides,
  };
}

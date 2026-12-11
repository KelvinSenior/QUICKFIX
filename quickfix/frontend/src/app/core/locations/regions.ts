/** Ghana's 16 regions, matching apps/locations/regions.py on the server. */
export const REGIONS = [
  { value: 'ahafo', label: 'Ahafo' },
  { value: 'ashanti', label: 'Ashanti' },
  { value: 'bono', label: 'Bono' },
  { value: 'bono_east', label: 'Bono East' },
  { value: 'central', label: 'Central' },
  { value: 'eastern', label: 'Eastern' },
  { value: 'greater_accra', label: 'Greater Accra' },
  { value: 'north_east', label: 'North East' },
  { value: 'northern', label: 'Northern' },
  { value: 'oti', label: 'Oti' },
  { value: 'savannah', label: 'Savannah' },
  { value: 'upper_east', label: 'Upper East' },
  { value: 'upper_west', label: 'Upper West' },
  { value: 'volta', label: 'Volta' },
  { value: 'western', label: 'Western' },
  { value: 'western_north', label: 'Western North' },
] as const;

export type Region = (typeof REGIONS)[number]['value'];

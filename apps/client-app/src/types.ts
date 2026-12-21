export type Lang = 'en' | 'am';

export type PriceLevel = 'Budget' | 'Standard' | 'Premium';

export interface Category {
  id: string;
  name: string;
  am: string;
  icon: string;
  count: number;
  group: string;
  subs: string[];
}

export type LocationScope = 'addis_ababa' | 'outside_addis';

/** Public approved past-work tile (guests never see pending/rejected/removed). */
export interface PastWorkImage {
  id: string;
  url: string;
  caption?: string | null;
  sortOrder?: number;
}

export interface Provider {
  id: string;
  name: string;
  service: string;
  categoryId: string;
  rating: number;
  reviewCount: number;
  area: string;
  verified: boolean;
  adminReviewed: boolean;
  availableToday: boolean;
  hasPastWork: boolean;
  exp: number;
  price: PriceLevel;
  description: string;
  /** Absent on public DTOs under contact privacy — never dial from browse. */
  phone?: string;
  whatsapp?: string;
  imageUrl?: string;
  /** individual | business — omitted when the backend hasn't returned it (never fabricated). */
  providerType?: 'individual' | 'business';
  /** Subset of {temporary, permanent} — omitted when the backend hasn't returned it. */
  engagementTypes?: ('temporary' | 'permanent')[];
  /** Rounded km from visitor when GPS nearby matched; never raw coordinates. */
  distanceKm?: number;
  locationScope?: LocationScope;
  regionSlug?: string;
  cityName?: string;
  /** Approved past-work images from the public detail payload (guest-safe). */
  pastWorkImages?: PastWorkImage[];
}

export interface Review {
  providerId: string;
  userName: string;
  area: string;
  rating: number;
  text: string;
}

export interface PastWork {
  providerId: string;
  title: string;
  category: string;
  area: string;
  icon: string;
  bg: string;
  note: string;
  /** Live gallery image URL when present; mock mode may omit. */
  imageUrl?: string;
  id?: string;
}

export interface Filters {
  areas: string[];
  avail: string[];
  trust: string[];
  rating: string;
  contact: string[];
  price: string[];
  exp: string[];
  /** '' = All, else 'temporary' | 'permanent' — single-select, mirrors areas[0]. */
  engagement: string;
}

/** Service request payload (mirrors service_requests in the spec). */
export interface ServiceRequest {
  categoryId: string;
  area: string;
  description: string;
  /** '' | 'Temporary' | 'Permanent' — optional, distinct from `when` (urgency). */
  engagement: string;
  when: string;
  budget: string;
  preferredContact: string;
}

/** Sort options for provider lists. */
export type SortKey = 'Recommended' | 'Rating' | 'Nearest' | 'Recently added';

export interface ProviderQuery {
  /** Foreground GPS for Near me — routed through POST /nearby, never query-string. */
  lat?: number;
  lng?: number;
  radiusKm?: number;
  search?: string;
  categoryId?: string;
  area?: string;
  filters?: Filters;
  sort?: SortKey;
  locationScope?: LocationScope;
  regionSlug?: string;
  cityName?: string;
}

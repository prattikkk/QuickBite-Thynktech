/**
 * Vendor and Menu DTOs - aligned with backend
 */

export interface VendorDTO {
  id: string;
  userId: string;
  name: string;
  description: string;
  address: string;
  lat: number;
  lng: number;
  openHours: Record<string, string>;
  rating: number;
  reviewCount: number;
  active: boolean;
  menuItemCount: number;
  deliveryRadiusKm?: number;
  imageUrl?: string;
  cuisineType?: string;
  estimatedDeliveryMins?: number;
  avgPrepTimeMins?: number;
  activeOrderCount?: number;
  vendorType?: 'RESTAURANT' | 'GROCERY' | 'SHOP' | 'CAFE';
  isCurrentlyOpen?: boolean;
  opensAt?: string;
  estimatedDeliveryMinutesMin?: number;
  estimatedDeliveryMinutesMax?: number;
  createdAt: string;
  updatedAt: string;
}

export type VendorStatus = 'PENDING' | 'APPROVED' | 'SUSPENDED' | 'REJECTED';

export interface AddressDTO {
  id?: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postal: string;
  country: string;
  lat?: number;
  lng?: number;
}

export interface MenuItemDTO {
  id: string;
  vendorId: string;
  name: string;
  description: string;
  priceCents: number;
  price: number;
  category: string;
  imageUrl?: string;
  available: boolean;
  prepTimeMins: number;
  allergens?: string[];
  dietaryTags?: string[];
  orderCount?: number;
  isPopular?: boolean;
  isNew?: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Request body to create a restaurant profile */
export interface VendorCreateRequest {
  name: string;
  description?: string;
  address?: string;
  lat?: number;
  lng?: number;
  openHours?: Record<string, string>;
  deliveryRadiusKm?: number;
  imageUrl?: string;
  cuisineType?: string;
}

/** Request body to update a restaurant profile */
export interface VendorUpdateRequest {
  name?: string;
  description?: string;
  address?: string;
  lat?: number;
  lng?: number;
  openHours?: Record<string, string>;
  active?: boolean;
  deliveryRadiusKm?: number;
  imageUrl?: string;
  cuisineType?: string;
}

/** Request body to create/update a menu item */
export interface MenuItemCreateRequest {
  name: string;
  description?: string;
  priceCents: number;
  available?: boolean;
  prepTimeMins?: number;
  category?: string;
  imageUrl?: string;
  allergens?: string[];
  dietaryTags?: string[];
}

export interface VendorListResponse {
  content: VendorDTO[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface MenuListResponse {
  content: MenuItemDTO[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

// ── Phase 2 Types ────────────────────────────────────────────────────

export interface CollectionDTO {
  id: string;
  title: string;
  description?: string;
  imageUrl?: string;
  slug: string;
  sortOrder: number;
  isActive: boolean;
  vendorCount: number;
  vendorIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface CollectionCreateRequest {
  title: string;
  description?: string;
  imageUrl?: string;
  slug?: string;
  sortOrder?: number;
  isActive?: boolean;
  vendorIds?: string[];
}

export interface VendorOfferDTO {
  id: string;
  vendorId: string;
  vendorName: string;
  title: string;
  discountPercent?: number;
  description?: string;
  validFrom?: string;
  validUntil?: string;
  minOrderCents?: number;
  isActive: boolean;
  createdAt: string;
}

export interface VendorOfferCreateRequest {
  title: string;
  discountPercent?: number;
  description?: string;
  validFrom?: string;
  validUntil?: string;
  minOrderCents?: number;
  isActive?: boolean;
}

export interface SearchSuggestions {
  vendors: Array<{ id: string; name: string; cuisineType?: string; rating?: number }>;
  dishes: Array<{ id: string; name: string; vendorId: string; vendorName: string; priceCents: number }>;
  cuisines: string[];
}


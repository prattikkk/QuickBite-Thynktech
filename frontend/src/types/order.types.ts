/**
 * Order DTOs - aligned with backend
 */

import { AddressDTO } from './vendor.types';

export interface OrderDTO {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  vendorId: string;
  vendorName: string;
  vendorLat?: number;
  vendorLng?: number;
  driverId?: string;
  driverName?: string;
  driverPhone?: string;
  status: OrderStatus;
  items: OrderItemDTO[];
  deliveryAddress: AddressDTO;
  subtotalCents: number;
  deliveryFeeCents: number;
  taxCents: number;
  discountCents?: number;
  totalCents: number;
  promoCode?: string;
  paymentMethod: string;
  paymentStatus: string;
  providerPaymentId?: string;
  /** Stripe PaymentIntent client secret — only present if card/online payment is pending */
  paymentClientSecret?: string;
  specialInstructions?: string;
  cancellationReason?: string;
  refundStatus?: string;
  scheduledTime?: string;
  createdAt: string;
  updatedAt: string;
  deliveredAt?: string;
  estimatedDeliveryAt?: string;
  estimatedPrepMins?: number;
  deliveryType?: 'PICKUP' | 'DELIVERY';
  tipCents?: number;
  customerAvatarUrl?: string;

  // ── Phase 3 fields ──────────────────────
  /** 3.2: Detailed delivery instructions (buzzer, floor, etc.) */
  deliveryInstructions?: string;
  /** 3.2: Drop-off preference */
  dropOffPreference?: 'MEET_AT_DOOR' | 'LEAVE_AT_DOOR' | 'MEET_OUTSIDE';
  /** 3.5: Delivery priority */
  deliveryPriority?: 'STANDARD' | 'EXPRESS';
  /** 3.5: Express surcharge in cents */
  expressFeeCents?: number;
  /** 3.4: Parent order ID for split orders */
  parentOrderId?: string;
  /** 3.4: Whether this is a child of a multi-vendor split */
  isSplitChild?: boolean;
}

export type OrderStatus =
  | 'PLACED'
  | 'ACCEPTED'
  | 'PREPARING'
  | 'READY'
  | 'ASSIGNED'
  | 'PICKED_UP'
  | 'ENROUTE'
  | 'DELIVERED'
  | 'CANCELLED'
  | 'REJECTED';

export type PaymentMethod = 'CASH_ON_DELIVERY' | 'CARD' | 'UPI';
export type PaymentStatus =
  | 'PENDING'
  | 'AUTHORIZED'
  | 'CAPTURED'
  | 'FAILED'
  | 'REFUNDED'
  | 'CANCELLED';

export interface OrderItemDTO {
  id?: string;
  menuItemId: string;
  name: string;
  quantity: number;
  unitPriceCents: number;
  totalCents: number;
  specialInstructions?: string;
  /** 3.6: Per-item note */
  itemNote?: string;
}

export interface OrderCreateRequest {
  items: OrderItemCreateRequest[];
  addressId?: string;
  paymentMethod: PaymentMethod;
  specialInstructions?: string;
  promoCode?: string;
  scheduledTime?: string;
  deliveryType?: 'PICKUP' | 'DELIVERY';
  // ── Phase 3 ──
  deliveryInstructions?: string;
  dropOffPreference?: 'MEET_AT_DOOR' | 'LEAVE_AT_DOOR' | 'MEET_OUTSIDE';
  deliveryPriority?: 'STANDARD' | 'EXPRESS';
}

export interface OrderItemCreateRequest {
  menuItemId: string;
  quantity: number;
  specialInstructions?: string;
}

export interface OrderListResponse {
  content: OrderDTO[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface OrderStatusUpdateRequest {
  status: OrderStatus;
  note?: string;
}

/**
 * Timeline entry from GET /api/admin/orders/:id/timeline
 */
export interface TimelineEntry {
  id: string;
  eventType: string;
  oldStatus?: string;
  newStatus?: string;
  actorId?: string;
  actorRole: string;
  meta?: Record<string, unknown>;
  createdAt: string;
}

/**
 * Structured error returned when an invalid order transition is attempted (400).
 */
export interface TransitionError {
  message: string;
  status: number;
  currentStatus?: string;
  targetStatus?: string;
  reason?: string;
}

/**
 * Delivery proof DTO — Phase 3
 */
export interface DeliveryProofDTO {
  id: string;
  orderId: string;
  driverId: string;
  proofType: 'PHOTO' | 'OTP' | 'SIGNATURE';
  photoUrl?: string;
  otpVerified?: boolean;
  notes?: string;
  lat?: number;
  lng?: number;
  submittedAt: string;
  createdAt: string;
}

// ── Phase 3: Group Orders (3.1) ──────────────────────────

export type GroupOrderStatus = 'OPEN' | 'LOCKED' | 'SUBMITTED' | 'EXPIRED' | 'CANCELLED';

export interface GroupOrderDTO {
  id: string;
  hostUserId: string;
  hostName: string;
  vendorId: string;
  vendorName: string;
  shareCode: string;
  status: GroupOrderStatus;
  expiresAt: string;
  orderId?: string;
  items: ParticipantItemDTO[];
  participants: ParticipantSummary[];
  totalCents: number;
  itemCount: number;
  createdAt: string;
}

export interface ParticipantItemDTO {
  id: string;
  userId: string;
  userName: string;
  menuItemId: string;
  menuItemName: string;
  quantity: number;
  priceCents: number;
  totalCents: number;
  specialInstructions?: string;
}

export interface ParticipantSummary {
  userId: string;
  userName: string;
  itemCount: number;
  subtotalCents: number;
}

export interface GroupOrderCreateRequest {
  vendorId: string;
  expiryMinutes?: number;
}

export interface GroupOrderItemCreateRequest {
  menuItemId: string;
  quantity?: number;
  specialInstructions?: string;
}

// ── Phase 3: Recurring Orders (3.3) ─────────────────────

export interface RecurringOrderDTO {
  id: string;
  userId: string;
  vendorId: string;
  vendorName: string;
  addressId?: string;
  addressLine1?: string;
  items: RecurringItemDTO[];
  daysOfWeek: number[];
  timeSlot: string;
  paymentMethod: string;
  specialInstructions?: string;
  deliveryType: string;
  isActive: boolean;
  lastTriggeredAt?: string;
  nextTriggerAt?: string;
  createdAt: string;
}

export interface RecurringItemDTO {
  menuItemId: string;
  menuItemName: string;
  quantity: number;
  specialInstructions?: string;
}

export interface RecurringOrderCreateRequest {
  vendorId: string;
  addressId?: string;
  items: RecurringItemInput[];
  daysOfWeek: number[];
  timeSlot: string;
  paymentMethod?: string;
  specialInstructions?: string;
  deliveryType?: string;
}

export interface RecurringItemInput {
  menuItemId: string;
  quantity?: number;
  specialInstructions?: string;
}

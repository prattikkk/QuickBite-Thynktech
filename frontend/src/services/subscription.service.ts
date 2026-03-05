import api from './api';

export interface TierInfo {
  tier: string;
  displayName: string;
  monthlyPriceCents: number;
  annualPriceCents: number;
  freeDeliveryMinCents: number;
  benefits: string[];
}

export interface SubscriptionDTO {
  id?: string;
  userId?: string;
  tier: string;
  status: string;
  billingCycle?: string;
  priceCents?: number;
  freeDeliveryMinCents?: number;
  autoRenew?: boolean;
  startsAt?: string;
  endsAt?: string;
  cancelledAt?: string;
  createdAt?: string;
  tierDisplayName?: string;
  priceDisplay?: string;
  freeDeliveryEligible?: boolean;
}

export interface GiftCardDTO {
  id: string;
  code: string;
  valueCents: number;
  balanceCents: number;
  currency: string;
  senderEmail?: string;
  recipientEmail: string;
  recipientName?: string;
  personalMessage?: string;
  status: string;
  expiresAt?: string;
  redeemedAt?: string;
  createdAt?: string;
  valueDisplay?: string;
  balanceDisplay?: string;
}

export interface GiftCardBalance {
  balanceCents: number;
  balanceDisplay: string;
}

const subscriptionService = {
  // ─── Subscriptions ───
  getTiers: (): Promise<TierInfo[]> =>
    api.get('/subscriptions/tiers'),

  getMySubscription: (): Promise<SubscriptionDTO> =>
    api.get('/subscriptions/me'),

  getHistory: (): Promise<SubscriptionDTO[]> =>
    api.get('/subscriptions/history'),

  subscribe: (tier: string, billingCycle: string = 'MONTHLY'): Promise<SubscriptionDTO> =>
    api.post('/subscriptions/subscribe', { tier, billingCycle }),

  cancel: (): Promise<SubscriptionDTO> =>
    api.post('/subscriptions/cancel'),

  upgrade: (tier: string): Promise<SubscriptionDTO> =>
    api.post('/subscriptions/upgrade', { tier }),

  checkFreeDelivery: (orderTotalCents: number): Promise<{ eligible: boolean; orderTotalCents: number }> =>
    api.get(`/subscriptions/free-delivery-check?orderTotalCents=${orderTotalCents}`),

  // ─── Razorpay Subscription Payments ───
  createSubscriptionOrder: (tier: string, billingCycle: string = 'MONTHLY'): Promise<{
    razorpayOrderId: string;
    amountCents: number;
    currency: string;
    tier: string;
    billingCycle: string;
    description: string;
  }> => api.post('/subscriptions/create-order', { tier, billingCycle }),

  verifySubscriptionPayment: (data: {
    razorpay_payment_id: string;
    razorpay_order_id: string;
    razorpay_signature: string;
    tier: string;
    billingCycle: string;
  }): Promise<SubscriptionDTO> =>
    api.post('/subscriptions/verify-payment', data),

  createUpgradeOrder: (tier: string): Promise<{
    razorpayOrderId: string;
    amountCents: number;
    currency: string;
    tier: string;
    description: string;
  }> => api.post('/subscriptions/create-upgrade-order', { tier }),

  verifyUpgradePayment: (data: {
    razorpay_payment_id: string;
    razorpay_order_id: string;
    razorpay_signature: string;
    tier: string;
  }): Promise<SubscriptionDTO> =>
    api.post('/subscriptions/verify-upgrade', data),

  // ─── Gift Cards ───
  purchaseGiftCard: (data: {
    valueCents: number;
    recipientEmail: string;
    recipientName?: string;
    personalMessage?: string;
  }): Promise<GiftCardDTO> => api.post('/gift-cards', data),

  redeemGiftCard: (code: string): Promise<GiftCardDTO> =>
    api.post('/gift-cards/redeem', { code }),

  getGiftCardBalance: (): Promise<GiftCardBalance> =>
    api.get('/gift-cards/balance'),

  getSentGiftCards: (): Promise<GiftCardDTO[]> =>
    api.get('/gift-cards/sent'),

  getRedeemedGiftCards: (): Promise<GiftCardDTO[]> =>
    api.get('/gift-cards/redeemed'),

  // ─── Razorpay Gift Card Payments ───
  createGiftCardOrder: (data: {
    valueCents: number;
    recipientEmail: string;
    recipientName?: string;
    personalMessage?: string;
  }): Promise<{
    razorpayOrderId: string;
    amountCents: number;
    currency: string;
    description: string;
  }> => api.post('/gift-cards/create-order', data),

  verifyGiftCardPurchase: (data: {
    razorpay_payment_id: string;
    razorpay_order_id: string;
    razorpay_signature: string;
    valueCents: number;
    recipientEmail: string;
    recipientName?: string;
    personalMessage?: string;
  }): Promise<GiftCardDTO> =>
    api.post('/gift-cards/verify-purchase', data),
};

export default subscriptionService;

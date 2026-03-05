-- V37: Deliveroo Plus subscriptions + Gift Cards
-- Phase 1.1 & 1.2

-- ────────────────── Subscriptions ──────────────────
CREATE TABLE IF NOT EXISTS subscriptions (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id           UUID NOT NULL REFERENCES users(id),
    tier              VARCHAR(20)  NOT NULL DEFAULT 'SILVER',   -- SILVER, GOLD
    status            VARCHAR(20)  NOT NULL DEFAULT 'ACTIVE',   -- ACTIVE, CANCELLED, EXPIRED, PAST_DUE
    billing_cycle     VARCHAR(10)  NOT NULL DEFAULT 'MONTHLY',  -- MONTHLY, ANNUAL
    price_cents       BIGINT       NOT NULL DEFAULT 349,
    free_delivery_min_cents BIGINT NOT NULL DEFAULT 2500,       -- Min order for free delivery
    stripe_subscription_id VARCHAR(255),
    stripe_customer_id     VARCHAR(255),
    starts_at         TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    ends_at           TIMESTAMP WITH TIME ZONE,
    auto_renew        BOOLEAN NOT NULL DEFAULT TRUE,
    cancelled_at      TIMESTAMP WITH TIME ZONE,
    created_at        TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_subscription_user ON subscriptions(user_id);
CREATE INDEX IF NOT EXISTS idx_subscription_status ON subscriptions(status);
CREATE INDEX IF NOT EXISTS idx_subscription_stripe ON subscriptions(stripe_subscription_id);

-- ────────────────── Gift Cards ──────────────────
CREATE TABLE IF NOT EXISTS gift_cards (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code              VARCHAR(20) NOT NULL UNIQUE,
    value_cents       BIGINT NOT NULL,
    balance_cents     BIGINT NOT NULL,
    currency          VARCHAR(3) NOT NULL DEFAULT 'USD',
    sender_user_id    UUID REFERENCES users(id),
    sender_email      VARCHAR(255),
    recipient_email   VARCHAR(255) NOT NULL,
    recipient_name    VARCHAR(255),
    personal_message  TEXT,
    redeemed_by_user_id UUID REFERENCES users(id),
    redeemed_at       TIMESTAMP WITH TIME ZONE,
    status            VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',  -- ACTIVE, REDEEMED, EXPIRED, DEPLETED
    expires_at        TIMESTAMP WITH TIME ZONE,
    created_at        TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_giftcard_code ON gift_cards(code);
CREATE INDEX IF NOT EXISTS idx_giftcard_recipient ON gift_cards(recipient_email);
CREATE INDEX IF NOT EXISTS idx_giftcard_redeemed_by ON gift_cards(redeemed_by_user_id);
CREATE INDEX IF NOT EXISTS idx_giftcard_status ON gift_cards(status);

-- Gift card transaction ledger (for partial usage)
CREATE TABLE IF NOT EXISTS gift_card_transactions (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    gift_card_id      UUID NOT NULL REFERENCES gift_cards(id),
    order_id          UUID REFERENCES orders(id),
    amount_cents      BIGINT NOT NULL,
    type              VARCHAR(20) NOT NULL,  -- PURCHASE, REDEEM, USAGE, REFUND
    description       TEXT,
    created_at        TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_gctx_giftcard ON gift_card_transactions(gift_card_id);
CREATE INDEX IF NOT EXISTS idx_gctx_order ON gift_card_transactions(order_id);

-- Add subscription_tier to users for quick lookup
ALTER TABLE users ADD COLUMN IF NOT EXISTS subscription_tier VARCHAR(20) DEFAULT 'FREE';
-- Add gift_card_balance_cents to users for quick balance lookup
ALTER TABLE users ADD COLUMN IF NOT EXISTS gift_card_balance_cents BIGINT DEFAULT 0;

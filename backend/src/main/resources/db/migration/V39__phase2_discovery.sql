-- ============================================================
-- V39: Phase 2 — Discovery & Engagement tables
-- ============================================================

-- 2.1 Curated Collections
CREATE TABLE collections (
    id              UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    title           VARCHAR(255)  NOT NULL,
    description     TEXT,
    image_url       TEXT,
    slug            VARCHAR(100)  NOT NULL UNIQUE,
    sort_order      INTEGER       NOT NULL DEFAULT 0,
    is_active       BOOLEAN       NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE TABLE collection_vendors (
    id              UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    collection_id   UUID NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
    vendor_id       UUID NOT NULL REFERENCES vendors(id)    ON DELETE CASCADE,
    sort_order      INTEGER NOT NULL DEFAULT 0,
    UNIQUE (collection_id, vendor_id)
);

CREATE INDEX idx_collection_active  ON collections(is_active, sort_order);
CREATE INDEX idx_collvendor_coll    ON collection_vendors(collection_id);

-- 2.2 Vendor Offers
CREATE TABLE vendor_offers (
    id              UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    vendor_id       UUID          NOT NULL REFERENCES vendors(id) ON DELETE CASCADE,
    title           VARCHAR(255)  NOT NULL,
    discount_percent INTEGER      NOT NULL DEFAULT 0,
    description     TEXT,
    valid_from      TIMESTAMPTZ,
    valid_until     TIMESTAMPTZ,
    min_order_cents BIGINT        NOT NULL DEFAULT 0,
    is_active       BOOLEAN       NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE INDEX idx_vendor_offer_vendor ON vendor_offers(vendor_id);
CREATE INDEX idx_vendor_offer_active ON vendor_offers(is_active, valid_until);

-- 2.4 Search History
CREATE TABLE search_history (
    id          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id     UUID         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    query       VARCHAR(500) NOT NULL,
    searched_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX idx_search_history_user ON search_history(user_id, searched_at DESC);

-- 2.6 Item-level favorites: extend favorites table
ALTER TABLE favorites
    ADD COLUMN type         VARCHAR(20)  NOT NULL DEFAULT 'VENDOR',
    ADD COLUMN menu_item_id UUID         REFERENCES menu_items(id) ON DELETE CASCADE;

-- Drop the old unique constraint and create a broader one
ALTER TABLE favorites DROP CONSTRAINT IF EXISTS uq_favorite_user_vendor;

-- New unique: a user can favorite a vendor once AND a menu item once
CREATE UNIQUE INDEX uq_favorite_user_target
    ON favorites (user_id, COALESCE(vendor_id, '00000000-0000-0000-0000-000000000000'),
                           COALESCE(menu_item_id, '00000000-0000-0000-0000-000000000000'));

CREATE INDEX idx_favorite_type ON favorites(user_id, type);

-- Make vendor_id nullable (item favorites don't need a vendor_id directly)
ALTER TABLE favorites ALTER COLUMN vendor_id DROP NOT NULL;

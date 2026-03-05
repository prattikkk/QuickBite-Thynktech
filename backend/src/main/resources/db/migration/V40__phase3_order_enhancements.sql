-- ============================================================
-- V40: Phase 3 — Order & Checkout Enhancements
-- Features: 3.1 Group Ordering, 3.2 Delivery Instructions,
--           3.3 Recurring Orders, 3.4 Multi-Vendor Cart,
--           3.5 Express Delivery, 3.6 Per-item Notes
-- ============================================================

-- ── 3.2: Delivery Instructions ──────────────────────────────
ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_instructions TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS drop_off_preference VARCHAR(30) DEFAULT 'MEET_AT_DOOR';

-- ── 3.5: Express / Priority Delivery ───────────────────────
ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_priority VARCHAR(20) DEFAULT 'STANDARD';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS express_fee_cents BIGINT DEFAULT 0;

-- ── 3.4: Multi-Vendor Cart (parent order tracking) ─────────
ALTER TABLE orders ADD COLUMN IF NOT EXISTS parent_order_id UUID REFERENCES orders(id);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS is_split_child BOOLEAN DEFAULT FALSE;
CREATE INDEX IF NOT EXISTS idx_orders_parent ON orders(parent_order_id) WHERE parent_order_id IS NOT NULL;

-- ── 3.6: Per-item notes ────────────────────────────────────
-- order_items.special_instructions already exists — add note alias column for clarity
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS item_note TEXT;

-- ── 3.1: Group Ordering ────────────────────────────────────
CREATE TABLE IF NOT EXISTS group_orders (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    host_user_id    UUID NOT NULL REFERENCES users(id),
    vendor_id       UUID NOT NULL REFERENCES vendors(id),
    share_code      VARCHAR(20) UNIQUE NOT NULL,
    status          VARCHAR(30) NOT NULL DEFAULT 'OPEN',
    expires_at      TIMESTAMPTZ NOT NULL,
    order_id        UUID REFERENCES orders(id),
    created_at      TIMESTAMPTZ DEFAULT now(),
    updated_at      TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS group_order_items (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    group_order_id      UUID NOT NULL REFERENCES group_orders(id) ON DELETE CASCADE,
    user_id             UUID NOT NULL REFERENCES users(id),
    user_name           VARCHAR(200),
    menu_item_id        UUID NOT NULL REFERENCES menu_items(id),
    quantity            INTEGER NOT NULL DEFAULT 1,
    special_instructions TEXT,
    price_cents         BIGINT NOT NULL,
    created_at          TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_group_orders_share_code ON group_orders(share_code);
CREATE INDEX IF NOT EXISTS idx_group_orders_host ON group_orders(host_user_id);
CREATE INDEX IF NOT EXISTS idx_group_order_items_group ON group_order_items(group_order_id);

-- ── 3.3: Recurring / Weekly Orders ─────────────────────────
CREATE TABLE IF NOT EXISTS recurring_orders (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id             UUID NOT NULL REFERENCES users(id),
    vendor_id           UUID NOT NULL REFERENCES vendors(id),
    address_id          UUID REFERENCES addresses(id),
    items_json          JSONB NOT NULL,
    days_of_week        INTEGER[] NOT NULL,       -- 1=Mon … 7=Sun (ISO)
    time_slot           VARCHAR(10) NOT NULL,      -- "12:30"
    payment_method      VARCHAR(30) NOT NULL DEFAULT 'CARD',
    special_instructions TEXT,
    delivery_type       VARCHAR(20) NOT NULL DEFAULT 'DELIVERY',
    is_active           BOOLEAN DEFAULT TRUE,
    last_triggered_at   TIMESTAMPTZ,
    next_trigger_at     TIMESTAMPTZ,
    created_at          TIMESTAMPTZ DEFAULT now(),
    updated_at          TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_recurring_orders_user ON recurring_orders(user_id);
CREATE INDEX IF NOT EXISTS idx_recurring_orders_active_next ON recurring_orders(is_active, next_trigger_at);

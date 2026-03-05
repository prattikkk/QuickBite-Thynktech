-- V36: Add allergen/dietary labels to menu items + popular/trending tracking
-- Phase 1 features: 1.3 Allergens, 1.4 Popular badges

-- Allergen & dietary tags on menu items
ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS allergens TEXT[];
ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS dietary_tags TEXT[];

-- Popular tracking: order count per item (updated periodically or on order)
ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS order_count BIGINT DEFAULT 0;
ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS order_count_week BIGINT DEFAULT 0;
ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS is_popular BOOLEAN DEFAULT FALSE;
ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS is_new BOOLEAN DEFAULT FALSE;

-- Smart ETA: vendor-level fields
ALTER TABLE vendors ADD COLUMN IF NOT EXISTS avg_prep_time_mins INTEGER DEFAULT 20;
ALTER TABLE vendors ADD COLUMN IF NOT EXISTS active_order_count INTEGER DEFAULT 0;
ALTER TABLE vendors ADD COLUMN IF NOT EXISTS vendor_type VARCHAR(20) DEFAULT 'RESTAURANT';
ALTER TABLE vendors ADD COLUMN IF NOT EXISTS is_currently_open BOOLEAN DEFAULT TRUE;
ALTER TABLE vendors ADD COLUMN IF NOT EXISTS opens_at VARCHAR(10);

-- Indexes for filtering
CREATE INDEX IF NOT EXISTS idx_menuitem_dietary ON menu_items USING GIN (dietary_tags);
CREATE INDEX IF NOT EXISTS idx_menuitem_allergens ON menu_items USING GIN (allergens);
CREATE INDEX IF NOT EXISTS idx_menuitem_popular ON menu_items (is_popular);
CREATE INDEX IF NOT EXISTS idx_vendor_type ON vendors (vendor_type);

-- Seed some allergens on existing items for testing
UPDATE menu_items SET allergens = ARRAY['GLUTEN', 'DAIRY'] WHERE category = 'Pizza' AND allergens IS NULL;
UPDATE menu_items SET allergens = ARRAY['DAIRY'] WHERE category = 'Desserts' AND allergens IS NULL;
UPDATE menu_items SET dietary_tags = ARRAY['VEGETARIAN'] WHERE LOWER(name) LIKE '%paneer%' OR LOWER(name) LIKE '%veg%';
UPDATE menu_items SET dietary_tags = ARRAY['VEGAN'] WHERE LOWER(name) LIKE '%vegan%';

-- Mark items created in last 7 days as new
UPDATE menu_items SET is_new = TRUE WHERE created_at > NOW() - INTERVAL '7 days';

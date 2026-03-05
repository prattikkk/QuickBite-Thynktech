-- V35: Add imageUrl, cuisineType, estimatedDeliveryMins to vendors table

ALTER TABLE vendors ADD COLUMN IF NOT EXISTS image_url TEXT;
ALTER TABLE vendors ADD COLUMN IF NOT EXISTS cuisine_type VARCHAR(50);
ALTER TABLE vendors ADD COLUMN IF NOT EXISTS estimated_delivery_mins INTEGER DEFAULT 30;

-- Index for cuisine filtering
CREATE INDEX IF NOT EXISTS idx_vendor_cuisine_type ON vendors(cuisine_type);

-- Seed cuisine types for existing vendors
UPDATE vendors SET cuisine_type = 'Burgers' WHERE LOWER(name) LIKE '%burger%' AND cuisine_type IS NULL;
UPDATE vendors SET cuisine_type = 'Pizza' WHERE LOWER(name) LIKE '%pizza%' AND cuisine_type IS NULL;
UPDATE vendors SET cuisine_type = 'Indian' WHERE LOWER(name) LIKE '%curry%' AND cuisine_type IS NULL;
UPDATE vendors SET cuisine_type = 'Cafe' WHERE LOWER(name) LIKE '%tito%' AND cuisine_type IS NULL;
UPDATE vendors SET cuisine_type = 'Other' WHERE cuisine_type IS NULL;

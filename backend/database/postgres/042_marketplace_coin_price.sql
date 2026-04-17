-- 042: Add U2Coin price column to indicator_catalog
-- Allows marketplace items to be purchased with U2Coin balance
ALTER TABLE indicator_catalog ADD COLUMN IF NOT EXISTS coin_price NUMERIC(10,0) NULL;

-- Default: 1 USD = 100 coins (price_usd * 100)
UPDATE indicator_catalog SET coin_price = ROUND(price_usd * 100) WHERE coin_price IS NULL AND is_free = false;
UPDATE indicator_catalog SET coin_price = 0 WHERE coin_price IS NULL AND is_free = true;

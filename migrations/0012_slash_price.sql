-- Change 4: Slash Price / Discounted Price.
-- Adds an optional original price that sellers can enter when submitting a product.
-- When present, it is displayed with a strikethrough beside the current selling price.
-- If absent (NULL), the product shows only its selling price with no discount elements.
ALTER TABLE listings ADD COLUMN slash_price_naira INTEGER CHECK (slash_price_naira IS NULL OR slash_price_naira >= 0);

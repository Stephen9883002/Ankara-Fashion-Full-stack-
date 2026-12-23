BEGIN;

-- 1. New columns on products
ALTER TABLE products ADD COLUMN IF NOT EXISTS description text;
ALTER TABLE products ADD COLUMN IF NOT EXISTS slug text;
ALTER TABLE products ADD COLUMN IF NOT EXISTS compare_at_price integer;
ALTER TABLE products ADD COLUMN IF NOT EXISTS is_featured boolean NOT NULL DEFAULT false;
ALTER TABLE products ADD COLUMN IF NOT EXISTS legacy_category text;
ALTER TABLE products ADD COLUMN IF NOT EXISTS created_at timestamp without time zone NOT NULL DEFAULT now();
ALTER TABLE products ADD COLUMN IF NOT EXISTS updated_at timestamp without time zone NOT NULL DEFAULT now();

-- 2. Categories table
CREATE TABLE IF NOT EXISTS categories (
	id serial PRIMARY KEY,
	slug text NOT NULL UNIQUE,
	name text NOT NULL
);

INSERT INTO categories (slug, name) VALUES
	('menswear', 'Men''s wear'),
	('womenswear', 'Women''s wear'),
	('shoes', 'Shoes'),
	('jewelry', 'Jewelry'),
	('bags', 'Bags'),
	('watches', 'Watches'),
	('ankara', 'Ankara')
ON CONFLICT (slug) DO NOTHING;

-- 3. Save old category, then remap to new values
UPDATE products
SET legacy_category = category
WHERE legacy_category IS NULL AND category IS NOT NULL;

UPDATE products SET category = 'womenswear' WHERE category = 'dresses';
UPDATE products SET category = 'ankara'     WHERE category = 'natives';
UPDATE products SET category = 'bags'       WHERE category = 'hand bag';
UPDATE products SET category = 'jewelry'    WHERE category = 'jewelry';

-- 4. Backfill slug from title (dedupe duplicates like "Best Native")
WITH base AS (
	SELECT
		id,
		lower(regexp_replace(title, '[^a-zA-Z0-9]+', '-', 'g')) AS raw_slug
	FROM products
	WHERE slug IS NULL
),
numbered AS (
	SELECT
		id,
		trim(both '-' from raw_slug) AS clean_slug,
		row_number() OVER (
			PARTITION BY trim(both '-' from raw_slug)
			ORDER BY id
		) AS rn
	FROM base
)
UPDATE products p
SET slug = CASE WHEN n.rn = 1 THEN n.clean_slug
                ELSE n.clean_slug || '-' || n.rn END
FROM numbered n
WHERE p.id = n.id;

CREATE UNIQUE INDEX IF NOT EXISTS products_slug_key ON products (slug);

-- 5. Product images table (gallery) + backfill current image as primary
CREATE TABLE IF NOT EXISTS product_images (
	id serial PRIMARY KEY,
	product_id integer NOT NULL REFERENCES products(id) ON DELETE CASCADE,
	url text NOT NULL,
	alt text,
	position integer NOT NULL DEFAULT 0,
	is_primary boolean NOT NULL DEFAULT false,
	public_id text,
	created_at timestamp without time zone NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS product_images_product_id_idx ON product_images (product_id);

INSERT INTO product_images (product_id, url, alt, position, is_primary)
SELECT p.id, p.image, p.title, 0, true
FROM products p
WHERE NOT EXISTS (
	SELECT 1 FROM product_images pi WHERE pi.product_id = p.id
);

-- 6. Product variants table (empty for now; products.stock stays authoritative)
CREATE TABLE IF NOT EXISTS product_variants (
	id serial PRIMARY KEY,
	product_id integer NOT NULL REFERENCES products(id) ON DELETE CASCADE,
	size text NOT NULL,
	stock integer NOT NULL DEFAULT 0 CHECK (stock >= 0),
	sku text,
	price_delta integer NOT NULL DEFAULT 0,
	created_at timestamp without time zone NOT NULL DEFAULT now(),
	UNIQUE (product_id, size)
);

CREATE INDEX IF NOT EXISTS product_variants_product_id_idx ON product_variants (product_id);

-- 7. Auto-update updated_at
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS trigger AS $$
BEGIN
	NEW.updated_at = now();
	RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS products_set_updated_at ON products;
CREATE TRIGGER products_set_updated_at
BEFORE UPDATE ON products
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

COMMIT;
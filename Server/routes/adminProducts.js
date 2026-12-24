const express = require('express');
const multer = require('multer');
const pool = require('../db');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { uploadBuffer, destroy } = require('../lib/cloudinary');

const router = express.Router();
const upload = multer({
	storage: multer.memoryStorage(),
	limits: { fileSize: 8 * 1024 * 1024 },
});
const productsLegacy = require('./productsLegacy');

function clearProductCache() {
	if (productsLegacy._cache) productsLegacy._cache.clear();
}
router.use(requireAuth, requireAdmin);

function slugify(text) {
	return (
		String(text || '')
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, '-')
			.replace(/^-+|-+$/g, '')
			.slice(0, 80) || 'product'
	);
}

async function uniqueSlug(base, excludeId = null) {
	let slug = base;
	let i = 1;
	while (true) {
		const res = await pool.query(
			'SELECT id FROM products WHERE slug = $1 AND ($2::int IS NULL OR id <> $2)',
			[slug, excludeId],
		);
		if (res.rows.length === 0) return slug;
		slug = `${base}-${++i}`;
	}
}

// GET /api/admin/products  (list)
router.get('/', async (req, res) => {
	try {
		const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
		const pageSize = Math.min(
			Math.max(parseInt(req.query.pageSize, 10) || 20, 1),
			100,
		);
		const search = String(req.query.search || '').trim();
		const category = String(req.query.category || '').trim();

		const conditions = [];
		const values = [];
		if (search) {
			values.push('%' + search + '%');
			conditions.push(
				`(title ILIKE $${values.length} OR slug ILIKE $${values.length})`,
			);
		}
		if (category) {
			values.push(category);
			conditions.push(`category = $${values.length}`);
		}
		const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';

		const count = await pool.query(
			`SELECT COUNT(*) FROM products ${where}`,
			values,
		);
		const total = Number(count.rows[0].count);

		const list = await pool.query(
			`SELECT id, title, slug, price, compare_at_price, image, status_text, status_class,
			        section, category, stock, is_featured, created_at, updated_at
			   FROM products ${where}
			  ORDER BY created_at DESC, id DESC
			  LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
			[...values, pageSize, (page - 1) * pageSize],
		);

		res.json({
			products: list.rows,
			page,
			pageSize,
			total,
			totalPages: Math.max(Math.ceil(total / pageSize), 1),
		});
	} catch (e) {
		console.error(e);
		res.status(500).json({ error: 'Something went wrong' });
	}
});

// GET /api/admin/products/:id  (single + images + variants)
router.get('/:id', async (req, res) => {
	try {
		const id = Number(req.params.id);
		const p = await pool.query('SELECT * FROM products WHERE id = $1', [id]);
		if (p.rows.length === 0)
			return res.status(404).json({ error: 'Product not found' });

		const images = await pool.query(
			'SELECT id, url, alt, position, is_primary, public_id FROM product_images WHERE product_id = $1 ORDER BY is_primary DESC, position ASC, id ASC',
			[id],
		);
		const variants = await pool.query(
			'SELECT id, size, stock, sku, price_delta FROM product_variants WHERE product_id = $1 ORDER BY size',
			[id],
		);

		res.json({
			product: p.rows[0],
			images: images.rows,
			variants: variants.rows,
		});
	} catch (e) {
		console.error(e);
		res.status(500).json({ error: 'Something went wrong' });
	}
});

// POST /api/admin/products  (create)
router.post('/', async (req, res) => {
	try {
		const {
			title,
			price,
			description,
			compare_at_price,
			category,
			section,
			stock,
			status_text,
			status_class,
			is_featured,
			bundle_items,
		} = req.body;
		const cleanTitle = String(title || '').trim();
		if (!cleanTitle)
			return res.status(400).json({ error: 'Title is required' });
		const cleanPrice = Number(price);
		if (!Number.isFinite(cleanPrice) || cleanPrice < 0)
			return res.status(400).json({ error: 'Valid price is required' });

		const slug = await uniqueSlug(slugify(cleanTitle));
		const cleanStock = Number.isFinite(Number(stock)) ? Number(stock) : 10;

		const inserted = await pool.query(
			`INSERT INTO products (title, slug, price, compare_at_price, image, description, status_text, status_class, section, category, stock, is_featured, bundle_items)
			 VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
			 RETURNING *`,
			[
				cleanTitle,
				slug,
				cleanPrice,
				compare_at_price != null ? Number(compare_at_price) : null,
				'', // image filled after first upload
				description || null,
				status_text || 'Available',
				status_class || 'available',
				section || 'category',
				category || null,
				cleanStock,
				!!is_featured,
				bundle_items ? JSON.stringify(bundle_items) : null,
			],
		);
		res.status(201).json({ product: inserted.rows[0] });
	} catch (e) {
		if (e.code === '23505')
			return res
				.status(409)
				.json({ error: 'A product with this slug already exists' });
		console.error(e);
		res.status(500).json({ error: 'Something went wrong' });
	}
});

// PATCH /api/admin/products/:id  (edit)
router.patch('/:id', async (req, res) => {
	try {
		const id = Number(req.params.id);
		const existing = await pool.query('SELECT * FROM products WHERE id = $1', [
			id,
		]);
		if (existing.rows.length === 0)
			return res.status(404).json({ error: 'Product not found' });

		const allowed = [
			'title',
			'price',
			'compare_at_price',
			'description',
			'category',
			'section',
			'stock',
			'status_text',
			'status_class',
			'is_featured',
			'bundle_items',
		];
		const sets = [];
		const values = [];
		let i = 1;
		for (const key of allowed) {
			if (req.body[key] !== undefined) {
				let value = req.body[key];
				if (key === 'bundle_items' && value !== null) {
					value = JSON.stringify(value);
				}
				values.push(value);
				sets.push(`${key} = $${i++}`);
			}
		}
		if (req.body.title !== undefined) {
			const base = slugify(req.body.title);
			const slug = await uniqueSlug(base, id);
			values.push(slug);
			sets.push(`slug = $${i++}`);
		}
		if (sets.length === 0)
			return res.status(400).json({ error: 'No fields to update' });

		values.push(id);
		const updated = await pool.query(
			`UPDATE products SET ${sets.join(', ')} WHERE id = $${i} RETURNING *`,
			values,
		);
		res.json({ product: updated.rows[0] });
	} catch (e) {
		console.error(e);
		res.status(500).json({ error: 'Something went wrong' });
	}
});

// DELETE /api/admin/products/:id  (soft: mark as hidden via section='archived' + stock=0)
router.delete('/:id', async (req, res) => {
	try {
		const id = Number(req.params.id);
		const refs = await pool.query(
			'SELECT COUNT(*) FROM orders WHERE items @> $1::jsonb',
			[JSON.stringify([{ id }])],
		);
		if (Number(refs.rows[0].count) > 0) {
			return res.status(409).json({
				error:
					'Product is referenced by existing orders. Hide it instead by setting stock to 0.',
			});
		}
		await pool.query('DELETE FROM products WHERE id = $1', [id]);
		res.json({ ok: true });
	} catch (e) {
		console.error(e);
		res.status(500).json({ error: 'Something went wrong' });
	}
});

// POST /api/admin/products/:id/images  (upload, gallery)
router.post('/:id/images', upload.array('images', 10), async (req, res) => {
	try {
		const id = Number(req.params.id);
		const p = await pool.query('SELECT id, image FROM products WHERE id = $1', [
			id,
		]);
		if (p.rows.length === 0)
			return res.status(404).json({ error: 'Product not found' });
		if (!req.files || req.files.length === 0)
			return res.status(400).json({ error: 'No files uploaded' });

		const hasPrimary = await pool.query(
			'SELECT 1 FROM product_images WHERE product_id = $1 AND is_primary LIMIT 1',
			[id],
		);
		let isFirstPrimary = hasPrimary.rows.length === 0;

		const inserted = [];
		for (const file of req.files) {
			const uploaded = await uploadBuffer(file.buffer);
			const pos = await pool.query(
				'SELECT COALESCE(MAX(position), -1) + 1 AS next FROM product_images WHERE product_id = $1',
				[id],
			);
			const row = await pool.query(
				`INSERT INTO product_images (product_id, url, alt, position, is_primary, public_id)
				 VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
				[
					id,
					uploaded.secure_url,
					p.rows[0].title,
					pos.rows[0].next,
					isFirstPrimary,
					uploaded.public_id,
				],
			);
			inserted.push(row.rows[0]);
			isFirstPrimary = false;
		}

		// keep products.image synced to the primary image
		const primary = await pool.query(
			'SELECT url FROM product_images WHERE product_id = $1 AND is_primary ORDER BY id LIMIT 1',
			[id],
		);
		if (primary.rows.length) {
			await pool.query('UPDATE products SET image = $1 WHERE id = $2', [
				primary.rows[0].url,
				id,
			]);
		}

		res.status(201).json({ images: inserted });
	} catch (e) {
		console.error(e);
		res.status(500).json({ error: 'Image upload failed' });
	}
});

// DELETE /api/admin/products/:id/images/:imageId
router.delete('/:id/images/:imageId', async (req, res) => {
	try {
		const id = Number(req.params.id);
		const imageId = Number(req.params.imageId);
		const found = await pool.query(
			'SELECT * FROM product_images WHERE id = $1 AND product_id = $2',
			[imageId, id],
		);
		if (found.rows.length === 0)
			return res.status(404).json({ error: 'Image not found' });
		const img = found.rows[0];

		if (img.public_id) {
			try {
				await destroy(img.public_id);
			} catch (e) {
				console.error('Cloudinary delete failed:', e.message);
			}
		}
		await pool.query('DELETE FROM product_images WHERE id = $1', [imageId]);

		// if we deleted the primary, promote the next one
		if (img.is_primary) {
			const next = await pool.query(
				'SELECT id, url FROM product_images WHERE product_id = $1 ORDER BY position ASC, id ASC LIMIT 1',
				[id],
			);
			if (next.rows.length) {
				await pool.query(
					'UPDATE product_images SET is_primary = true WHERE id = $1',
					[next.rows[0].id],
				);
				await pool.query('UPDATE products SET image = $1 WHERE id = $2', [
					next.rows[0].url,
					id,
				]);
			} else {
				await pool.query("UPDATE products SET image = '' WHERE id = $1", [id]);
			}
		}
		res.json({ ok: true });
	} catch (e) {
		console.error(e);
		res.status(500).json({ error: 'Something went wrong' });
	}
});

// PATCH /api/admin/products/:id/images/:imageId/primary
router.patch('/:id/images/:imageId/primary', async (req, res) => {
	try {
		const id = Number(req.params.id);
		const imageId = Number(req.params.imageId);
		const found = await pool.query(
			'SELECT * FROM product_images WHERE id = $1 AND product_id = $2',
			[imageId, id],
		);
		if (found.rows.length === 0)
			return res.status(404).json({ error: 'Image not found' });

		await pool.query(
			'UPDATE product_images SET is_primary = false WHERE product_id = $1',
			[id],
		);
		await pool.query(
			'UPDATE product_images SET is_primary = true WHERE id = $1',
			[imageId],
		);
		await pool.query('UPDATE products SET image = $1 WHERE id = $2', [
			found.rows[0].url,
			id,
		]);

		res.json({ ok: true });
	} catch (e) {
		console.error(e);
		res.status(500).json({ error: 'Something went wrong' });
	}
});

module.exports = router;

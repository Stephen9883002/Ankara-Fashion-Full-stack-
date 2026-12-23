const express = require('express');
const pool = require('../db');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router({ mergeParams: true });
router.use(requireAuth, requireAdmin);

// Size sets the admin can pick from — used by the frontend later

const SIZE_SETS = {
	clothing: ['S', 'M', 'L', 'XL', 'XXL'],
	shoes: ['40', '41', '42', '43', '44', '45'],
};

function getSizeSet(category) {
	const cat = String(category || '').toLowerCase();
	if (cat === 'shoes') return SIZE_SETS.shoes;
	if (cat === 'menswear' || cat === 'womenswear' || cat === 'ankara')
		return SIZE_SETS.clothing;
	return [];
}
// GET /api/admin/products/:productId/variants
router.get('/', async (req, res) => {
	try {
		const productId = Number(req.params.productId);
		const p = await pool.query(
			'SELECT id, category FROM products WHERE id = $1',
			[productId],
		);
		if (p.rows.length === 0)
			return res.status(404).json({ error: 'Product not found' });

		const variants = await pool.query(
			'SELECT id, size, stock, sku, price_delta FROM product_variants WHERE product_id = $1 ORDER BY size',
			[productId],
		);

		res.json({
			productId,
			category: p.rows[0].category,
			suggestedSizes: getSizeSet(p.rows[0].category),
			variants: variants.rows,
		});
	} catch (e) {
		console.error(e);
		res.status(500).json({ error: 'Something went wrong' });
	}
});

// POST /api/admin/products/:productId/variants  (add one size)
router.post('/', async (req, res) => {
	try {
		const productId = Number(req.params.productId);
		const { size, stock, sku, price_delta } = req.body;

		const cleanSize = String(size || '').trim();
		if (!cleanSize) return res.status(400).json({ error: 'Size is required' });

		const p = await pool.query(
			'SELECT id, category FROM products WHERE id = $1',
			[productId],
		);
		if (p.rows.length === 0)
			return res.status(404).json({ error: 'Product not found' });

		const allowed = getSizeSet(p.rows[0].category);
		if (!allowed.includes(cleanSize)) {
			return res.status(400).json({
				error: `Size "${cleanSize}" is not valid for this category. Allowed: ${allowed.join(', ') || 'none (bags/jewelry/watches have no sizes)'}`,
			});
		}

		const cleanStock = Number.isFinite(Number(stock)) ? Number(stock) : 0;
		if (cleanStock < 0)
			return res.status(400).json({ error: 'Stock must be 0 or more' });

		const inserted = await pool.query(
			`INSERT INTO product_variants (product_id, size, stock, sku, price_delta)
			 VALUES ($1, $2, $3, $4, $5)
			 RETURNING id, size, stock, sku, price_delta`,
			[productId, cleanSize, cleanStock, sku || null, Number(price_delta) || 0],
		);

		res.status(201).json({ variant: inserted.rows[0] });
	} catch (e) {
		if (e.code === '23505') {
			return res
				.status(409)
				.json({ error: 'That size already exists for this product' });
		}
		console.error(e);
		res.status(500).json({ error: 'Something went wrong' });
	}
});

// PATCH /api/admin/products/:productId/variants/:variantId
router.patch('/:variantId', async (req, res) => {
	try {
		const productId = Number(req.params.productId);
		const variantId = Number(req.params.variantId);
		const found = await pool.query(
			'SELECT * FROM product_variants WHERE id = $1 AND product_id = $2',
			[variantId, productId],
		);
		if (found.rows.length === 0)
			return res.status(404).json({ error: 'Variant not found' });

		const allowed = ['stock', 'sku', 'price_delta'];
		const sets = [];
		const values = [];
		let i = 1;
		for (const key of allowed) {
			if (req.body[key] !== undefined) {
				values.push(req.body[key]);
				sets.push(`${key} = $${i++}`);
			}
		}
		if (sets.length === 0)
			return res.status(400).json({ error: 'No fields to update' });

		values.push(variantId);
		const updated = await pool.query(
			`UPDATE product_variants SET ${sets.join(', ')} WHERE id = $${i} RETURNING id, size, stock, sku, price_delta`,
			values,
		);
		res.json({ variant: updated.rows[0] });
	} catch (e) {
		console.error(e);
		res.status(500).json({ error: 'Something went wrong' });
	}
});

// DELETE /api/admin/products/:productId/variants/:variantId
router.delete('/:variantId', async (req, res) => {
	try {
		const productId = Number(req.params.productId);
		const variantId = Number(req.params.variantId);
		const del = await pool.query(
			'DELETE FROM product_variants WHERE id = $1 AND product_id = $2 RETURNING id',
			[variantId, productId],
		);
		if (del.rows.length === 0)
			return res.status(404).json({ error: 'Variant not found' });
		res.json({ ok: true });
	} catch (e) {
		console.error(e);
		res.status(500).json({ error: 'Something went wrong' });
	}
});

module.exports = router;

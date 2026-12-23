const express = require('express');
const pool = require('../db');

const router = express.Router();

// GET /api/products?category=&section=&search=&page=&pageSize=
router.get('/', async (req, res) => {
	try {
		const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
		const pageSize = Math.min(
			Math.max(parseInt(req.query.pageSize, 10) || 20, 1),
			100,
		);
		const search = String(req.query.search || '').trim();
		const category = String(req.query.category || '').trim();
		const section = String(req.query.section || '').trim();

		const conditions = [];
		const values = [];

		if (category) {
			values.push(category);
			conditions.push(`category = $${values.length}`);
		}
		if (section) {
			values.push(section);
			conditions.push(`section = $${values.length}`);
		}
		if (search) {
			values.push('%' + search + '%');
			conditions.push(`title ILIKE $${values.length}`);
		}

		const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';

		const count = await pool.query(
			`SELECT COUNT(*) FROM products ${where}`,
			values,
		);
		const total = Number(count.rows[0].count);

		const list = await pool.query(
			`SELECT id, title, slug, price, compare_at_price, image, status_text, status_class,
			        section, category, stock, is_featured, description
			   FROM products ${where}
			  ORDER BY created_at DESC, id DESC
			  LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
			[...values, pageSize, (page - 1) * pageSize],
		);

		// fetch images + variants for the returned product ids in one query each
		const ids = list.rows.map((r) => r.id);
		let imagesByProduct = {};
		let variantsByProduct = {};
		if (ids.length > 0) {
			const imgs = await pool.query(
				'SELECT id, product_id, url, alt, position, is_primary FROM product_images WHERE product_id = ANY($1::int[]) ORDER BY is_primary DESC, position ASC, id ASC',
				[ids],
			);
			for (const img of imgs.rows) {
				if (!imagesByProduct[img.product_id])
					imagesByProduct[img.product_id] = [];
				imagesByProduct[img.product_id].push({
					id: img.id,
					url: img.url,
					alt: img.alt,
					position: img.position,
					is_primary: img.is_primary,
				});
			}

			const vars = await pool.query(
				'SELECT id, product_id, size, stock, sku, price_delta FROM product_variants WHERE product_id = ANY($1::int[]) ORDER BY size',
				[ids],
			);
			for (const v of vars.rows) {
				if (!variantsByProduct[v.product_id])
					variantsByProduct[v.product_id] = [];
				variantsByProduct[v.product_id].push({
					id: v.id,
					size: v.size,
					stock: v.stock,
					sku: v.sku,
					price_delta: v.price_delta,
				});
			}
		}

		const products = list.rows.map((row) => {
			const soldOut = row.stock <= 0;
			return {
				id: row.id,
				title: row.title,
				slug: row.slug,
				price: row.price,
				compareAtPrice: row.compare_at_price,
				image: row.image,
				statusText: soldOut ? 'Out Of Stock' : row.status_text,
				statusClass: soldOut ? 'sold-out' : row.status_class,
				section: row.section,
				category: row.category,
				stock: row.stock,
				isFeatured: row.is_featured,
				description: row.description,
				images: imagesByProduct[row.id] || [],
				variants: variantsByProduct[row.id] || [],
			};
		});

		res.json({
			products,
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

// GET /api/products/:slug  (single product page — uses slug, nice URLs)
router.get('/:slug', async (req, res) => {
	try {
		const slug = String(req.params.slug || '').trim();
		const p = await pool.query('SELECT * FROM products WHERE slug = $1', [
			slug,
		]);
		if (p.rows.length === 0)
			return res.status(404).json({ error: 'Product not found' });

		const row = p.rows[0];
		const images = await pool.query(
			'SELECT id, url, alt, position, is_primary FROM product_images WHERE product_id = $1 ORDER BY is_primary DESC, position ASC, id ASC',
			[row.id],
		);
		const variants = await pool.query(
			'SELECT id, size, stock, sku, price_delta FROM product_variants WHERE product_id = $1 ORDER BY size',
			[row.id],
		);

		const soldOut = row.stock <= 0;
		res.json({
			id: row.id,
			title: row.title,
			slug: row.slug,
			price: row.price,
			compareAtPrice: row.compare_at_price,
			image: row.image,
			statusText: soldOut ? 'Out Of Stock' : row.status_text,
			statusClass: soldOut ? 'sold-out' : row.status_class,
			section: row.section,
			category: row.category,
			stock: row.stock,
			isFeatured: row.is_featured,
			description: row.description,
			images: images.rows,
			variants: variants.rows,
		});
	} catch (e) {
		console.error(e);
		res.status(500).json({ error: 'Something went wrong' });
	}
});

module.exports = router;

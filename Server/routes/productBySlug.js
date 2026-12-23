const express = require('express');
const pool = require('../db');

const router = express.Router();

router.get('/:slug', async (req, res) => {
	try {
		const slug = String(req.params.slug || '').trim();
		const p = await pool.query('SELECT * FROM products WHERE slug = $1', [
			slug,
		]);
		if (p.rows.length === 0) {
			return res.status(404).json({ error: 'Product not found' });
		}
		const row = p.rows[0];

		const images = await pool.query(
			'SELECT id, url, alt, position, is_primary FROM product_images WHERE product_id = $1 ORDER BY is_primary DESC, position ASC, id ASC',
			[row.id],
		);
		const variants = await pool.query(
			'SELECT id, size, stock, sku, price_delta FROM product_variants WHERE product_id = $1 ORDER BY size',
			[row.id],
		);

		// Related products — same category, exclude current, limit 4
		let related = [];
		if (row.category) {
			const rel = await pool.query(
				`SELECT id, title, slug, price, compare_at_price, image, status_text, status_class, section, category, stock, description, is_featured
				 FROM products
				 WHERE category = $1 AND id <> $2
				 ORDER BY created_at DESC
				 LIMIT 4`,
				[row.category, row.id],
			);
			const relIds = rel.rows.map((r) => r.id);

			if (relIds.length > 0) {
				const relImgs = await pool.query(
					'SELECT product_id, url, alt, is_primary FROM product_images WHERE product_id = ANY($1::int[]) ORDER BY is_primary DESC, position ASC',
					[relIds],
				);
				const imgMap = {};
				for (const im of relImgs.rows) {
					if (!imgMap[im.product_id]) imgMap[im.product_id] = [];
					imgMap[im.product_id].push({
						url: im.url,
						alt: im.alt,
						is_primary: im.is_primary,
					});
				}
				const relVars = await pool.query(
					'SELECT product_id, size, stock FROM product_variants WHERE product_id = ANY($1::int[]) ORDER BY size',
					[relIds],
				);
				const varMap = {};
				for (const v of relVars.rows) {
					if (!varMap[v.product_id]) varMap[v.product_id] = [];
					varMap[v.product_id].push({ size: v.size, stock: v.stock });
				}
				related = rel.rows.map((r) => ({
					id: r.id,
					title: r.title,
					slug: r.slug,
					price: r.price,
					compareAtPrice: r.compare_at_price,
					image: r.image,
					images: imgMap[r.id] || [],
					variants: varMap[r.id] || [],
					statusText: r.stock <= 0 ? 'Out Of Stock' : r.status_text,
					statusClass: r.stock <= 0 ? 'sold-out' : r.status_class,
					category: r.category,
					stock: r.stock,
					description: r.description,
				}));
			}
		}

		const soldOut = row.stock <= 0;
		res.json({
			product: {
				id: row.id,
				title: row.title,
				slug: row.slug,
				price: row.price,
				compareAtPrice: row.compare_at_price,
				image: row.image,
				description: row.description,
				category: row.category,
				section: row.section,
				stock: row.stock,
				isFeatured: row.is_featured,
				statusText: soldOut ? 'Out Of Stock' : row.status_text,
				statusClass: soldOut ? 'sold-out' : row.status_class,
			},
			images: images.rows,
			variants: variants.rows,
			related,
		});
	} catch (e) {
		console.error(e);
		res.status(500).json({ error: 'Something went wrong' });
	}
});

module.exports = router;

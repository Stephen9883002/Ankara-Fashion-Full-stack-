const express = require('express');
const pool = require('../db');

const router = express.Router();

const BASE_URL = 'https://kwik-fashiondev.vercel.app';

router.get('/sitemap.xml', async (req, res) => {
	try {
		const products = await pool.query(
			'SELECT slug, updated_at FROM products ORDER BY updated_at DESC',
		);
		const categories = await pool.query(
			'SELECT slug FROM categories ORDER BY name',
		);

		const urls = [];

		// Homepage
		urls.push({
			loc: BASE_URL,
			changefreq: 'daily',
			priority: '1.0',
		});

		// Products
		for (const p of products.rows) {
			urls.push({
				loc: `${BASE_URL}/product/${p.slug}`,
				lastmod: p.updated_at ? p.updated_at.toISOString() : undefined,
				changefreq: 'weekly',
				priority: '0.8',
			});
		}

		// Categories
		for (const c of categories.rows) {
			urls.push({
				loc: `${BASE_URL}/category/${c.slug}`,
				changefreq: 'weekly',
				priority: '0.7',
			});
		}

		const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
	.map(
		(u) => `  <url>
    <loc>${u.loc}</loc>${u.lastmod ? `\n    <lastmod>${u.lastmod}</lastmod>` : ''}
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`,
	)
	.join('\n')}
</urlset>`;

		res.set('Content-Type', 'application/xml');
		res.send(xml);
	} catch (e) {
		console.error('[sitemap] error:', e.message);
		res.status(500).send('Error generating sitemap');
	}
});

module.exports = router;

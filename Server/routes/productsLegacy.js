const express = require('express');
const pool = require('../db');

const router = express.Router();

// Smart search — maps common search terms to category slugs
// So searching "watches", "shoes", "men", "women" returns the whole category,
// not just titles that literally contain the word.
const SEARCH_CATEGORY_MAP = {
	watch: 'watches',
	watches: 'watches',
	shoe: 'shoes',
	shoes: 'shoes',
	sneaker: 'shoes',
	sneakers: 'shoes',
	sandal: 'shoes',
	sandals: 'shoes',
	boot: 'shoes',
	boots: 'shoes',
	bag: 'bags',
	bags: 'bags',
	handbag: 'bags',
	handbags: 'bags',
	purse: 'bags',
	purses: 'bags',
	jewel: 'jewelry',
	jewelry: 'jewelry',
	jewellery: 'jewelry',
	necklace: 'jewelry',
	necklaces: 'jewelry',
	ring: 'jewelry',
	rings: 'jewelry',
	earring: 'jewelry',
	earrings: 'jewelry',
	bracelet: 'jewelry',
	bracelets: 'jewelry',
	pendant: 'jewelry',
	pendants: 'jewelry',
	men: 'menswear',
	mens: 'menswear',
	man: 'menswear',
	male: 'menswear',
	menswear: 'menswear',
	women: 'womenswear',
	womens: 'womenswear',
	woman: 'womenswear',
	female: 'womenswear',
	womenswear: 'womenswear',
	ladies: 'womenswear',
	ladieswear: 'womenswear',
	dress: 'womenswear',
	dresses: 'womenswear',
	gown: 'womenswear',
	gowns: 'womenswear',
	ankara: 'ankara',
	native: 'ankara',
	natives: 'ankara',
	traditional: 'ankara',
	// Add these entries to SEARCH_CATEGORY_MAP:
	wedding: 'wedding',
	weddings: 'wedding',
	bride: 'wedding',
	bridal: 'wedding',
	engagement: 'wedding',
	corporate: 'corporate',
	office: 'corporate',
	work: 'corporate',
	professional: 'corporate',
	boardroom: 'corporate',
	business: 'corporate',
	party: 'party',
	parties: 'party',
	birthday: 'party',
	celebration: 'party',
	event: 'party',
	senate: 'senate',
	senator: 'senate',
	native: 'senate',
	modern: 'modern',
	casual: 'modern',
	everyday: 'modern',
	street: 'modern',
};
const cache = new Map();

function getCached(key, ttlMs = 60000) {
	const entry = cache.get(key);
	if (entry && Date.now() - entry.at < ttlMs) return entry.data;
	return null;
}

function setCached(key, data) {
	cache.set(key, { data, at: Date.now() });
}
// GET /bundles — returns all bundles with their included products
router.get('/bundles', async (req, res) => {
	try {
		const result = await pool.query(
			`SELECT id, title, slug, price, compare_at_price, image, description, category, status_text, status_class
			 FROM products
			 WHERE section = 'bundles'
			 ORDER BY created_at DESC
			 LIMIT 20`,
		);

		if (result.rows.length === 0) {
			return res.json([]);
		}

		// Fetch all included products + their primary images
		const allBundleItemIds = new Set();
		for (const row of result.rows) {
			if (Array.isArray(row.bundle_items)) {
				row.bundle_items.forEach((id) => allBundleItemIds.add(id));
			}
		}

		const itemIds = [...allBundleItemIds];
		let itemsMap = {};

		if (itemIds.length > 0) {
			const itemsResult = await pool.query(
				'SELECT id, title, price, image, slug, category, stock FROM products WHERE id = ANY($1::int[])',
				[itemIds],
			);
			const itemsImages = await pool.query(
				`SELECT product_id, url FROM product_images
				 WHERE product_id = ANY($1::int[]) AND is_primary = true`,
				[itemIds],
			);
			const imgMap = {};
			for (const im of itemsImages.rows) {
				imgMap[im.product_id] = im.url;
			}
			for (const p of itemsResult.rows) {
				itemsMap[p.id] = {
					id: p.id,
					title: p.title,
					price: p.price,
					image: imgMap[p.id] || p.image,
					slug: p.slug,
					category: p.category,
					stock: p.stock,
				};
			}
		}

		const bundles = result.rows.map((row) => ({
			id: row.id,
			title: row.title,
			slug: row.slug,
			price: row.price,
			compareAtPrice: row.compare_at_price,
			image: row.image,
			description: row.description,
			category: row.category,
			statusText: row.status_text,
			statusClass: row.status_class,
			items: (row.bundle_items || []).map((id) => itemsMap[id]).filter(Boolean),
		}));

		res.json(bundles);
	} catch (error) {
		console.error('[bundles] error:', error.message);
		res.status(500).json({ error: 'Something went wrong' });
	}
});

router.get('/', async (req, res) => {
	try {
		const search = String(req.query.search || '').trim();
		const category = String(req.query.category || '').trim();
		const section = String(req.query.section || '').trim();
		const minPrice =
			req.query.minPrice != null ? Number(req.query.minPrice) : null;
		const maxPrice =
			req.query.maxPrice != null ? Number(req.query.maxPrice) : null;
		const sort = String(req.query.sort || '').trim();

		const cacheKey = JSON.stringify({
			search,
			category,
			section,
			minPrice,
			maxPrice,
			sort,
		});
		const cached = getCached(cacheKey);
		if (cached) {
			return res.json(cached);
		}

		const conditions = [];
		const values = [];

		// Search — matches title OR description, OR category if term maps to a slug
		if (search) {
			const lower = search.toLowerCase();
			values.push('%' + search + '%');
			const titleParam = `$${values.length}`;

			values.push('%' + search + '%');
			const descParam = `$${values.length}`;

			// Check if the search term maps to a category slug
			const mappedCategory = SEARCH_CATEGORY_MAP[lower] || null;
			let catCondition = '';

			if (mappedCategory) {
				values.push(mappedCategory);
				catCondition = ` OR category = $${values.length}`;
			}

			// Also check if the search term itself is a category slug or contains one
			// e.g. "women's wear", "women's" — normalize and test
			const normalized = lower.replace(/[^a-z]/g, '');
			const mappedNormalized = SEARCH_CATEGORY_MAP[normalized] || null;
			if (mappedNormalized && mappedNormalized !== mappedCategory) {
				values.push(mappedNormalized);
				catCondition += ` OR category = $${values.length}`;
			}

			conditions.push(
				`(title ILIKE ${titleParam} OR description ILIKE ${descParam}${catCondition})`,
			);
		}

		if (category) {
			values.push(category);
			conditions.push(`category = $${values.length}`);
		}
		if (section) {
			values.push(section);
			conditions.push(`section = $${values.length}`);
		}
		if (minPrice != null && Number.isFinite(minPrice)) {
			values.push(minPrice);
			conditions.push(`price >= $${values.length}`);
		}
		if (maxPrice != null && Number.isFinite(maxPrice)) {
			values.push(maxPrice);
			conditions.push(`price <= $${values.length}`);
		}

		const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';

		let order = 'ORDER BY created_at DESC, id DESC';
		if (sort === 'price_asc') order = 'ORDER BY price ASC, id DESC';
		else if (sort === 'price_desc') order = 'ORDER BY price DESC, id DESC';
		else if (sort === 'newest') order = 'ORDER BY created_at DESC, id DESC';
		else if (sort === 'title_asc') order = 'ORDER BY title ASC';

		const result = await pool.query(
			`SELECT * FROM products ${where} ${order}`,
			values,
		);

		const ids = result.rows.map((r) => r.id);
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
					url: img.url,
					alt: img.alt,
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
				});
			}
		}

		const products = result.rows.map((row) => {
			const soldOut = row.stock <= 0;
			return {
				id: row.id,
				title: row.title,
				slug: row.slug,
				price: row.price,
				compareAtPrice: row.compare_at_price,
				image: row.image,
				images: imagesByProduct[row.id] || [],
				variants: variantsByProduct[row.id] || [],
				statusText: soldOut ? 'Out Of Stock' : row.status_text,
				statusClass: soldOut ? 'sold-out' : row.status_class,
				section: row.section,
				category: row.category,
				stock: row.stock,
				description: row.description,
				isFeatured: row.is_featured,
			};
		});

		setCached(cacheKey, products);

		res.json(products);
	} catch (error) {
		console.error(error);
		res.status(500).json({ error: 'Something went wrong' });
	}
});

module.exports = router;

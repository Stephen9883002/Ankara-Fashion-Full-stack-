const express = require('express');
const pool = require('../db');

const router = express.Router();

// GET /api/categories
router.get('/', async (req, res) => {
	try {
		const result = await pool.query(
			'SELECT id, slug, name FROM categories ORDER BY name',
		);
		res.json({ categories: result.rows });
	} catch (e) {
		console.error(e);
		res.status(500).json({ error: 'Something went wrong' });
	}
});
// GET /categories/occasions — only occasion categories
router.get('/occasions', async (req, res) => {
	try {
		const result = await pool.query(
			'SELECT id, slug, name FROM categories WHERE is_occasion = true ORDER BY name',
		);
		res.json({ categories: result.rows });
	} catch (e) {
		console.error(e);
		res.status(500).json({ error: 'Something went wrong' });
	}
});
module.exports = router;

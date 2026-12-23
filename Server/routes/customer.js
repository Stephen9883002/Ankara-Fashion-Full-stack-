const express = require('express');
const pool = require('../db');

const router = express.Router();

const POD_THRESHOLD = 3; // need 3+ paid orders
const PAID_STATUSES = ['paid', 'processing', 'shipped', 'delivered'];

// GET /customer/pod-eligibility?email=...
router.get('/pod-eligibility', async (req, res) => {
	try {
		const email = String(req.query.email || '')
			.trim()
			.toLowerCase();

		if (!email) {
			return res.json({
				eligible: false,
				orderCount: 0,
				threshold: POD_THRESHOLD,
			});
		}

		const result = await pool.query(
			`SELECT COUNT(*) AS count FROM orders
			 WHERE email = $1
			   AND status = ANY($2::text[])`,
			[email, PAID_STATUSES],
		);

		const count = Number(result.rows[0].count);

		res.json({
			eligible: count >= POD_THRESHOLD,
			orderCount: count,
			threshold: POD_THRESHOLD,
			remaining: Math.max(0, POD_THRESHOLD - count),
		});
	} catch (e) {
		console.error(e);
		res.status(500).json({ error: 'Something went wrong' });
	}
});

module.exports = router;

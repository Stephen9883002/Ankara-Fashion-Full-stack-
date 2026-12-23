const express = require('express');
const pool = require('../db');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();

/* ===== PUBLIC ===== */

// GET /delivery-zones  — active zones for the customer checkout
router.get('/', async (req, res) => {
	try {
		const result = await pool.query(
			'SELECT id, name, description, fee, sort_order FROM delivery_zones WHERE is_active = true ORDER BY sort_order ASC, id ASC',
		);
		res.json({ zones: result.rows });
	} catch (e) {
		console.error(e);
		res.status(500).json({ error: 'Something went wrong' });
	}
});

/* ===== ADMIN ===== */

// GET /delivery-zones/admin  — all zones (including inactive)
router.get('/admin', requireAuth, requireAdmin, async (req, res) => {
	try {
		const result = await pool.query(
			'SELECT * FROM delivery_zones ORDER BY sort_order ASC, id ASC',
		);
		res.json({ zones: result.rows });
	} catch (e) {
		console.error(e);
		res.status(500).json({ error: 'Something went wrong' });
	}
});

// POST /delivery-zones/admin  — create
router.post('/admin', requireAuth, requireAdmin, async (req, res) => {
	try {
		const name = String(req.body.name || '').trim();
		const description = String(req.body.description || '').trim();
		const fee = Number(req.body.fee);
		const sort_order = Number(req.body.sort_order) || 0;

		if (!name || name.length < 2) {
			return res.status(400).json({ error: 'Zone name is required.' });
		}
		if (!Number.isFinite(fee) || fee < 0) {
			return res
				.status(400)
				.json({ error: 'Fee must be a number, 0 or more.' });
		}

		const inserted = await pool.query(
			'INSERT INTO delivery_zones (name, description, fee, sort_order) VALUES ($1,$2,$3,$4) RETURNING *',
			[name, description || null, fee, sort_order],
		);
		res.status(201).json({ zone: inserted.rows[0] });
	} catch (e) {
		if (e.code === '23505') {
			return res
				.status(409)
				.json({ error: 'A zone with that name already exists.' });
		}
		console.error(e);
		res.status(500).json({ error: 'Something went wrong' });
	}
});

// PATCH /delivery-zones/admin/:id  — update
router.patch('/admin/:id', requireAuth, requireAdmin, async (req, res) => {
	try {
		const id = Number(req.params.id);
		const fields = ['name', 'description', 'fee', 'is_active', 'sort_order'];
		const sets = [];
		const values = [];
		let i = 1;

		for (const f of fields) {
			if (req.body[f] !== undefined) {
				values.push(req.body[f]);
				sets.push(`${f} = $${i++}`);
			}
		}
		if (sets.length === 0) {
			return res.status(400).json({ error: 'No fields to update.' });
		}
		values.push(id);
		const updated = await pool.query(
			`UPDATE delivery_zones SET ${sets.join(', ')}, updated_at = now() WHERE id = $${i} RETURNING *`,
			values,
		);
		if (updated.rows.length === 0) {
			return res.status(404).json({ error: 'Zone not found.' });
		}
		res.json({ zone: updated.rows[0] });
	} catch (e) {
		if (e.code === '23505') {
			return res
				.status(409)
				.json({ error: 'A zone with that name already exists.' });
		}
		console.error(e);
		res.status(500).json({ error: 'Something went wrong' });
	}
});

// DELETE /delivery-zones/admin/:id
router.delete('/admin/:id', requireAuth, requireAdmin, async (req, res) => {
	try {
		const id = Number(req.params.id);
		const del = await pool.query(
			'DELETE FROM delivery_zones WHERE id = $1 RETURNING id',
			[id],
		);
		if (del.rows.length === 0) {
			return res.status(404).json({ error: 'Zone not found.' });
		}
		res.json({ ok: true });
	} catch (e) {
		console.error(e);
		res.status(500).json({ error: 'Something went wrong' });
	}
});

module.exports = router;

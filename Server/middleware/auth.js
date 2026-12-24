const jwt = require('jsonwebtoken');
const pool = require('../db');

async function requireAuth(req, res, next) {
	const authHeader = req.headers.authorization;

	if (!authHeader || !authHeader.startsWith('Bearer ')) {
		return res.status(401).json({ error: 'No token provided' });
	}

	const token = authHeader.split(' ')[1];

	try {
		const decoded = jwt.verify(token, process.env.JWT_SECRET);

		const check = await pool.query(
			'SELECT password_changed_at FROM users WHERE id = $1',
			[decoded.id],
		);

		if (check.rows.length === 0) {
			return res.status(401).json({ error: 'User no longer exists' });
		}

		const changedAt = check.rows[0]?.password_changed_at;
		if (changedAt && decoded.iat * 1000 < new Date(changedAt).getTime()) {
			return res
				.status(401)
				.json({ error: 'Token invalidated. Please log in again.' });
		}

		req.user = decoded;
		next();
	} catch (error) {
		return res.status(401).json({ error: 'Invalid or expired token' });
	}
}

async function requireAdmin(req, res, next) {
	try {
		const result = await pool.query(
			'SELECT role, full_name FROM users WHERE id = $1',
			[req.user.id],
		);

		if (result.rows.length === 0 || result.rows[0].role !== 'admin') {
			return res.status(403).json({ error: 'Admin access required' });
		}

		req.adminName = result.rows[0].full_name;
		next();
	} catch (error) {
		console.error(error);
		res
			.status(500)
			.json({ error: 'Server Error please refresh the page and retry' });
	}
}

module.exports = { requireAuth, requireAdmin };

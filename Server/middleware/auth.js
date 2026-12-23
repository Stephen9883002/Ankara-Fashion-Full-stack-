const jwt = require('jsonwebtoken');
const pool = require('../db');

function requireAuth(req, res, next) {
	const authHeader = req.headers.authorization;

	if (!authHeader || !authHeader.startsWith('Bearer ')) {
		return res.status(401).json({ error: 'No token provided' });
	}

	const token = authHeader.split(' ')[1];

	try {
		const decoded = jwt.verify(token, process.env.JWT_SECRET);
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

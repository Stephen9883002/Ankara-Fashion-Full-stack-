require('dotenv').config();

const { Pool } = require('pg');

const connectionString = process.env.DATABASE_URL;

if (!connectionString || !connectionString.trim()) {
	throw new Error(
		'DATABASE_URL is missing or empty. Set it in .env — connection cannot proceed.',
	);
}

const pool = new Pool({
	connectionString: connectionString.trim(),
	ssl: { rejectUnauthorized: false },
	max: 20,
	idleTimeoutMillis: 30000,
	connectionTimeoutMillis: 10000,
});

module.exports = pool;

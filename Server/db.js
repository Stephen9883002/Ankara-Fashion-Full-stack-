require('dotenv').config();

const { Pool } = require('pg');

const connectionString = process.env.DATABASE_URL;

const pool = connectionString
	? new Pool({
			connectionString: connectionString,
			ssl: { rejectUnauthorized: false },
		})
	: new Pool({
			user: process.env.DB_USER,
			host: process.env.DB_HOST,
			database: process.env.DB_NAME,
			password: process.env.DB_PASSWORD,
			port: process.env.DB_PORT,
		});

module.exports = pool;

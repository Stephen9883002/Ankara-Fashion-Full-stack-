const express = require('express');
const app = express();
const pool = require('./db');
const { requireAuth, requireAdmin } = require('./middleware/auth');

// Now app is initialized first, so this line will run smoothly!
app.set('trust proxy', 1);

const cors = require('cors');
const axios = require('axios');
const bcrypt = require('bcryptjs');
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);
const jwt = require('jsonwebtoken');
const crypto = require('crypto');

const {
	trackLimiter,
	loginLimiter,
	registerLimiter,
	checkoutLimiter,
	passwordLimiter,
} = require('./rateLimiters');
const failedAttempts = new Map();

function recordFailedLogin(email) {
	const now = Date.now();
	const key = String(email || '').toLowerCase();
	const entry = failedAttempts.get(key) || { count: 0, first: now };
	if (now - entry.first > 15 * 60 * 1000) {
		entry.count = 0;
		entry.first = now;
	}
	entry.count += 1;
	failedAttempts.set(key, entry);
	return entry.count;
}

function isLocked(email) {
	const entry = failedAttempts.get(String(email || '').toLowerCase());
	if (!entry) return false;
	const now = Date.now();
	if (now - entry.first > 15 * 60 * 1000) {
		failedAttempts.delete(String(email || '').toLowerCase());
		return false;
	}
	return entry.count >= 10;
}

const REVENUE_STATUSES = ['paid', 'processing', 'shipped', 'delivered'];
const EDITABLE_STATUSES = ['pending', 'paid', 'needs_attention', 'processing'];

const { generateOrderNumber, normalizeOrderNumber } = require('./orderNumber');

app.use(
	cors({
		origin: [
			'http://localhost:5173',
			'http://localhost:3000',
			'https://kwik-fashiondev.vercel.app',
			'https://kwik-fashion-dev-git-main-stephen-9fc6.vercel.app',
		],
		credentials: true,
		allowedHeaders: ['Content-Type', 'Authorization'],
		methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
		optionsSuccessStatus: 200,
	}),
);

// Block common sensitive file paths
app.use((req, res, next) => {
	const path = req.path.toLowerCase();
	const blocked = [
		'.env',
		'.git',
		'package.json',
		'package-lock',
		'backup',
		'.sql',
		'server.js',
	];
	if (blocked.some((p) => path.includes(p))) {
		return res.status(404).send('Not found');
	}
	next();
});

app.use(
	express.json({
		verify: (req, res, buf) => {
			req.rawBody = buf;
		},
	}),
);
// Generate a unique request ID for every incoming request
app.use((req, res, next) => {
	req.id = crypto.randomBytes(6).toString('hex');
	res.setHeader('X-Request-Id', req.id);
	next();
});

// Helper: consistent logging with request ID
function logReq(req, ...args) {
	console.log(`[${req.id}]`, ...args);
}

function logReqErr(req, ...args) {
	console.error(`[${req.id}]`, ...args);
}
app.get('/', (req, res) => {
	res.send('Server is alive!');
});

const MIN_PASSWORD_LENGTH = 6;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const COMMON_PASSWORDS = [
	'password',
	'password1',
	'password123',
	'123456',
	'1234567',
	'12345678',
	'qwerty',
	'qwerty123',
	'abc123',
	'iloveyou',
	'admin123',
	'letmein',
];

function getPasswordPoints(password) {
	let points = 0;
	if (password.length >= 10) points += 1;
	if (/[a-z]/.test(password) && /[A-Z]/.test(password)) points += 1;
	if (/\d/.test(password)) points += 1;
	if (/[^A-Za-z0-9]/.test(password)) points += 1;
	return points;
}

function optionalAuth(req, res, next) {
	const authHeader = req.headers.authorization;

	if (authHeader && authHeader.startsWith('Bearer ')) {
		try {
			req.user = jwt.verify(authHeader.split(' ')[1], process.env.JWT_SECRET);
		} catch {
			// bad or expired token: carry on as a guest
		}
	}

	next();
}

app.post('/admin/login', loginLimiter, async (req, res) => {
	const { password } = req.body;
	const email = String(req.body.email || '')
		.trim()
		.toLowerCase();

	if (!email || typeof password !== 'string' || !password) {
		return res.status(400).json({ error: 'Email and password are required' });
	}

	if (isLocked(email)) {
		return res.status(429).json({
			error: 'Too many failed attempts. Please wait 15 minutes and try again.',
		});
	}

	try {
		const result = await pool.query('SELECT * FROM users WHERE email = $1', [
			email,
		]);
		const user = result.rows[0];

		// Always run one bcrypt check, so an unknown email takes as long as a wrong password
		const passwordMatches = await bcrypt.compare(
			password,
			user ? user.password_hash : DUMMY_HASH,
		);

		if (!user || !passwordMatches || user.role !== 'admin') {
			return res.status(401).json({ error: 'Invalid email or password' });
		}

		const token = jwt.sign(
			{ id: user.id, email: user.email, role: user.role },
			process.env.JWT_SECRET,
			{ expiresIn: '8h' },
		);

		res.json({
			token: token,
			user: {
				id: user.id,
				fullName: user.full_name,
				email: user.email,
				role: user.role,
			},
		});
	} catch (error) {
		console.error(error);
		res.status(500).json({
			error: 'Something went wrong in the server, refresh the page and retry',
		});
	}
});
// Security headers
app.use((req, res, next) => {
	res.setHeader('X-Content-Type-Options', 'nosniff');
	res.setHeader('X-Frame-Options', 'SAMEORIGIN');
	res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
	res.setHeader(
		'Permissions-Policy',
		'geolocation=(), microphone=(), camera=()',
	);
	next();
});

app.get('/admin/email-stats', requireAuth, requireAdmin, async (req, res) => {
	try {
		const [today, lastHour, recent, blocks] = await Promise.all([
			pool.query(
				`SELECT
					COUNT(*) FILTER (WHERE status = 'sent') AS sent,
					COUNT(*) FILTER (WHERE status = 'failed') AS failed,
					COUNT(*) FILTER (WHERE status = 'blocked') AS blocked
				 FROM email_logs
				 WHERE created_at >= CURRENT_DATE`,
			),
			pool.query(
				`SELECT COUNT(*) AS sent FROM email_logs
				 WHERE status = 'sent' AND created_at >= now() - interval '1 hour'`,
			),
			pool.query(
				`SELECT id, type, recipient, subject, status, error, created_at
				 FROM email_logs ORDER BY created_at DESC LIMIT 50`,
			),
			pool.query(
				`SELECT id, kind, detail, sent_at FROM email_alerts ORDER BY sent_at DESC LIMIT 20`,
			),
		]);

		res.json({
			today: {
				sent: Number(today.rows[0].sent),
				failed: Number(today.rows[0].failed),
				blocked: Number(today.rows[0].blocked),
			},
			lastHour: Number(lastHour.rows[0].sent),
			limits: { perMinute: 10, perDay: 200, perRecipientHour: 3 },
			recent: recent.rows,
			alerts: blocks.rows,
		});
	} catch (error) {
		console.error(error);
		res.status(500).json({ error: 'Something went wrong' });
	}
});

app.get('/admin/stats', requireAuth, requireAdmin, async (req, res) => {
	try {
		const result = await pool.query(
			`SELECT
				COALESCE(SUM(total) FILTER (WHERE status = ANY($1::text[])), 0) AS revenue,
				COUNT(*) FILTER (WHERE status = ANY($1::text[])) AS paid_orders,
				COALESCE(SUM(total) FILTER (WHERE status = ANY($1::text[]) AND created_at >= CURRENT_DATE), 0) AS today_revenue,
				COUNT(*) FILTER (WHERE status = ANY($1::text[]) AND created_at >= CURRENT_DATE) AS today_orders
			FROM orders`,
			[REVENUE_STATUSES],
		);

		const row = result.rows[0];

		res.json({
			revenue: Number(row.revenue),
			paidOrders: Number(row.paid_orders),
			todayRevenue: Number(row.today_revenue),
			todayOrders: Number(row.today_orders),
		});
	} catch (error) {
		console.error(error);
		res.status(500).json({
			error: 'Something went wrong in the server, refresh the page and retry',
		});
	}
});

app.get('/admin/me', requireAuth, requireAdmin, async (req, res) => {
	try {
		const result = await pool.query(
			'SELECT id, full_name, email, role FROM users WHERE id = $1',
			[req.user.id],
		);
		const user = result.rows[0];

		res.json({
			id: user.id,
			fullName: user.full_name,
			email: user.email,
			role: user.role,
		});
	} catch (error) {
		console.error(error);
		res.status(500).json({
			error: 'Server Error please refresh the page and retry',
		});
	}
});

async function markOrderPaid(orderId) {
	const client = await pool.connect();

	try {
		await client.query('BEGIN');

		const locked = await client.query(
			'SELECT * FROM orders WHERE id = $1 FOR UPDATE',
			[orderId],
		);
		const order = locked.rows[0];

		// Already in a terminal or post-payment state — return early (no email)
		if (order.status !== 'pending') {
			await client.query('COMMIT');
			return { order, needsAttention: order.status === 'needs_attention' };
		}

		// Same order every time — prevents lock circle
		const items = [...order.items].sort((a, b) => a.id - b.id);
		for (const item of items) {
			if (item.variantId) {
				const reserved = await client.query(
					'UPDATE product_variants SET stock = stock - $1 WHERE id = $2 AND stock >= $1 RETURNING id',
					[item.qty, item.variantId],
				);
				if (reserved.rows.length === 0) {
					await client.query('ROLLBACK');
					const flagged = await pool.query(
						"UPDATE orders SET status = 'needs_attention' WHERE id = $1 AND status = 'pending' RETURNING *",
						[orderId],
					);
					return { order: flagged.rows[0] || order, needsAttention: true };
				}
			} else {
				const reserved = await client.query(
					'UPDATE products SET stock = stock - $1 WHERE id = $2 AND stock >= $1 RETURNING id',
					[item.qty, item.id],
				);
				if (reserved.rows.length === 0) {
					await client.query('ROLLBACK');
					const flagged = await pool.query(
						"UPDATE orders SET status = 'needs_attention' WHERE id = $1 AND status = 'pending' RETURNING *",
						[orderId],
					);
					const flaggedOrder = flagged.rows[0] || order;

					// Send urgent alert to admin — customer paid but stock unavailable
					(async () => {
						try {
							const mailer = require('./mailer');
							await mailer.sendEmail({
								to: { email: process.env.SUPPORT_ADMIN_EMAIL, name: 'Admin' },
								subject: `🚨 URGENT: Order #${orderId} paid but stock failed — needs refund`,
								htmlContent: `
                    <h2>URGENT: Stock Failed After Payment</h2>
                    <p>Customer paid for order <strong>#${orderId}</strong> (${flaggedOrder.order_number}) 
                    but an item is out of stock. The order is marked <code>needs_attention</code>.</p>
                    <p><strong>Customer:</strong> ${flaggedOrder.full_name} — ${flaggedOrder.email}</p>
                    <p><strong>Total paid:</strong> ₦${Number(flaggedOrder.total).toLocaleString()}</p>
                    <p><strong>Action needed:</strong> Refund the customer via Paystack dashboard or OPay dashboard, 
                    then update the order to <code>refunded</code>.</p>
                `,
								type: 'stock_failure_alert',
							});
						} catch (mailErr) {
							console.error('[stock-alert] failed:', mailErr.message);
						}
					})();
					return { order: flaggedOrder, needsAttention: true };
				}
			}
		}

		const paid = await client.query(
			"UPDATE orders SET status = 'paid' WHERE id = $1 RETURNING *",
			[orderId],
		);
		await client.query('COMMIT');

		// ✅ Email fires AFTER commit — using the newly-paid order
		const paidOrder = paid.rows[0];
		if (paidOrder && paidOrder.email) {
			(async () => {
				try {
					const mailer = require('./mailer');
					const result = await mailer.sendOrderConfirmationEmail(paidOrder);
					if (result && result.ok) {
						console.log(
							`[email] Order #${paidOrder.id} confirmation email sent to ${paidOrder.email}`,
						);
					} else {
						console.error(
							`[email] Order #${paidOrder.id} confirmation email FAILED:`,
							result,
						);
					}
				} catch (mailErr) {
					console.error(
						`[email] Order #${paidOrder.id} confirmation threw:`,
						mailErr.response?.data || mailErr.message,
					);
				}
			})();
		}

		return { order: paidOrder, needsAttention: false };
	} catch (error) {
		await client.query('ROLLBACK');
		throw error;
	} finally {
		client.release();
	}
}
async function confirmPayment(reference, fallbackOrderRef = null) {
	let orderResult = await pool.query(
		'SELECT * FROM orders WHERE payment_reference = $1',
		[reference],
	);

	// Fallback — use original order reference if Paystack reference didn't match
	if (orderResult.rows.length === 0 && fallbackOrderRef) {
		orderResult = await pool.query(
			'SELECT * FROM orders WHERE payment_reference = $1',
			[fallbackOrderRef],
		);
	}

	if (orderResult.rows.length === 0) {
		console.error(
			`[paystack] Order not found for reference=${reference} — possible fraud/typo`,
		);
		return { ok: false, reason: 'Order not found', permanent: true };
	}

	const order = orderResult.rows[0];

	// Already in a terminal or post-payment state — return idempotent result
	if (order.status !== 'pending') {
		if (order.status === 'needs_attention')
			return { ok: true, order, needsAttention: true };
		if (order.status === 'cancelled' || order.status === 'refunded') {
			return {
				ok: false,
				reason: 'Order is no longer active',
				permanent: true,
			};
		}
		return { ok: true, order, needsAttention: false };
	}

	let payment;

	try {
		const response = await axios.get(
			`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
			{
				headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}` },
				timeout: 15000,
			},
		);
		payment = response.data.data;
	} catch (error) {
		if (error.response) {
			// Paystack responded with an error — transient (network, timeout, 5xx)
			console.error(
				`[paystack] Verify failed ref=${reference} status=${error.response.status}`,
			);
			return {
				ok: false,
				reason: 'Payment not confirmed',
				transient: true,
			};
		}
		// Network error — transient
		console.error(
			`[paystack] Verify network error ref=${reference}: ${error.message}`,
		);
		return { ok: false, reason: 'Payment not confirmed', transient: true };
	}

	if (!payment) {
		return { ok: false, reason: 'Payment not confirmed', transient: true };
	}

	const amountMatches = payment.amount === order.total * 100;
	const currencyMatches = payment.currency === 'NGN';

	// ⚠️ MONEY RECEIVED BUT AMOUNT/CURRENCY MISMATCH — must not silently ignore
	if (payment.status === 'success' && (!amountMatches || !currencyMatches)) {
		console.error(
			`[paystack] AMOUNT/CURRENCY MISMATCH ref=${reference} order#${order.id} ` +
				`expected=${order.total * 100} got=${payment.amount} currency=${payment.currency}`,
		);
		// Flag the order for review — do NOT mark paid
		try {
			await pool.query(
				"UPDATE orders SET status = 'needs_attention' WHERE id = $1 AND status = 'pending'",
				[order.id],
			);
			const flagged = await pool.query('SELECT * FROM orders WHERE id = $1', [
				order.id,
			]);
			return {
				ok: false,
				reason: `Amount/currency mismatch — flagged for review (ref=${reference})`,
				permanent: true,
				order: flagged.rows[0],
				needsAttention: true,
			};
		} catch (flagErr) {
			console.error(
				`[paystack] Failed to flag order #${order.id}: ${flagErr.message}`,
			);
			return {
				ok: false,
				reason: 'Mismatch — flagging failed',
				transient: true,
			};
		}
	}

	// Paystack says success, amount + currency match → mark paid
	if (payment.status === 'success' && amountMatches && currencyMatches) {
		const result = await markOrderPaid(order.id);
		return {
			ok: true,
			order: result.order,
			needsAttention: result.needsAttention,
		};
	}

	// Payment failed / pending / abandoned on Paystack
	console.log(
		`[paystack] Verify returned status=${payment.status} ref=${reference}`,
	);
	return {
		ok: false,
		reason: 'Payment not confirmed',
		transient: payment.status === 'pending' || payment.status === 'ongoing',
	};
}

function validatePasswordRules(password) {
	if (typeof password !== 'string' || !password) return 'Password is required';
	if (password.length < MIN_PASSWORD_LENGTH)
		return `Password must be at least ${MIN_PASSWORD_LENGTH} characters`;
	if (getPasswordPoints(password) < 2)
		return 'Please choose a stronger password. Mix upper and lower case letters, numbers or symbols.';
	if (COMMON_PASSWORDS.includes(password.toLowerCase()))
		return 'That password is too common. Please choose another.';
	if (Buffer.byteLength(password, 'utf8') > 72)
		return 'Password is too long (72 bytes maximum)';
	return null;
}
app.post('/register', registerLimiter, async (req, res) => {
	try {
		const { fullName, password } = req.body;
		const email = String(req.body.email || '')
			.trim()
			.toLowerCase();

		if (
			typeof fullName !== 'string' ||
			typeof password !== 'string' ||
			!fullName.trim() ||
			!email ||
			!password
		) {
			return res.status(400).json({ error: 'All fields are required' });
		}

		if (!EMAIL_PATTERN.test(email)) {
			return res.status(400).json({ error: 'Please enter a valid email addy' });
		}

		const passwordError = validatePasswordRules(password);
		if (passwordError) {
			return res.status(400).json({ error: passwordError });
		}

		const existing = await pool.query('SELECT id FROM users WHERE email = $1', [
			email,
		]);

		if (existing.rows.length > 0) {
			return res
				.status(409)
				.json({ error: 'An account with this email already exists' });
		}

		const passwordHash = await bcrypt.hash(password, 10);

		const result = await pool.query(
			'INSERT INTO users (full_name, email, password_hash) VALUES ($1, $2, $3) RETURNING id, full_name, email, role',
			[fullName.trim(), email, passwordHash],
		);

		res.status(201).json(result.rows[0]);
	} catch (error) {
		if (error.code === '23505') {
			return res
				.status(409)
				.json({ error: 'An account with this email already exists' });
		}
		console.error(error);
		res.status(500).json({ error: 'Something went wrong' });
	}
});
app.patch('/me', requireAuth, async (req, res) => {
	try {
		const { fullName, currentPassword } = req.body;
		const email = String(req.body.email || '')
			.trim()
			.toLowerCase();

		if (typeof fullName !== 'string' || !fullName.trim() || !email) {
			return res.status(400).json({ error: 'Name and email are required' });
		}

		if (!EMAIL_PATTERN.test(email)) {
			return res
				.status(400)
				.json({ error: 'Please enter a valid email address' });
		}

		const userResult = await pool.query('SELECT * FROM users WHERE id = $1', [
			req.user.id,
		]);

		if (userResult.rows.length === 0) {
			return res.status(404).json({ error: 'User not found' });
		}

		const user = userResult.rows[0];

		if (email !== user.email) {
			if (typeof currentPassword !== 'string' || !currentPassword) {
				return res
					.status(400)
					.json({ error: 'Enter your current password to change your email' });
			}

			const matches = await bcrypt.compare(currentPassword, user.password_hash);

			if (!matches) {
				return res.status(400).json({ error: 'Current password is incorrect' });
			}

			const taken = await pool.query(
				'SELECT id FROM users WHERE email = $1 AND id <> $2',
				[email, user.id],
			);

			if (taken.rows.length > 0) {
				return res.status(409).json({ error: 'That email is already in use' });
			}
		}

		const updated = await pool.query(
			'UPDATE users SET full_name = $1, email = $2 WHERE id = $3 RETURNING id, full_name, email, role',
			[fullName.trim(), email, user.id],
		);

		const row = updated.rows[0];
		res.json({
			id: row.id,
			fullName: row.full_name,
			email: row.email,
			role: row.role,
		});
	} catch (error) {
		if (error.code === '23505') {
			return res.status(409).json({ error: 'That email is already in use' });
		}
		console.error(error);
		res.status(500).json({ error: 'Something went wrong' });
	}
});

app.patch('/me/password', passwordLimiter, requireAuth, async (req, res) => {
	try {
		const { currentPassword, newPassword } = req.body;

		if (typeof currentPassword !== 'string' || !currentPassword) {
			return res.status(400).json({ error: 'Enter your current password' });
		}

		const passwordError = validatePasswordRules(newPassword);

		if (passwordError) {
			return res.status(400).json({ error: passwordError });
		}

		const userResult = await pool.query(
			'SELECT password_hash FROM users WHERE id = $1',
			[req.user.id],
		);

		if (userResult.rows.length === 0) {
			return res.status(404).json({ error: 'User not found' });
		}

		const matches = await bcrypt.compare(
			currentPassword,
			userResult.rows[0].password_hash,
		);

		if (!matches) {
			return res.status(400).json({ error: 'Current password is incorrect' });
		}

		if (currentPassword === newPassword) {
			return res
				.status(400)
				.json({ error: 'New password must be different from the current one' });
		}

		const newHash = await bcrypt.hash(newPassword, 10);
		await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [
			newHash,
			req.user.id,
		]);

		res.json({ message: 'Password updated' });
	} catch (error) {
		console.error(error);
		res.status(500).json({ error: 'Something went wrong' });
	}
});

app.post('/login', loginLimiter, async (req, res) => {
	const { password, rememberMe } = req.body;
	const email = String(req.body.email || '')
		.trim()
		.toLowerCase();

	if (!email || typeof password !== 'string' || !password) {
		return res.status(400).json({ error: 'Email and password are required' });
	}

	if (isLocked(email)) {
		return res.status(429).json({
			error: 'Too many failed attempts. Please wait 15 minutes and try again.',
		});
	}

	try {
		const result = await pool.query('SELECT * FROM users WHERE email = $1', [
			email,
		]);
		const user = result.rows[0];

		// Always run one bcrypt check, so an unknown email takes as long as a wrong password
		const passwordMatches = await bcrypt.compare(
			password,
			user ? user.password_hash : DUMMY_HASH,
		);

		if (!passwordMatches) {
			const count = recordFailedLogin(email);
			return res.status(401).json({ error: 'Invalid email or password' });
		}

		const token = jwt.sign(
			{ id: user.id, email: user.email, role: user.role },
			process.env.JWT_SECRET,
			{ expiresIn: rememberMe === true ? '30d' : '1d' },
		);

		res.json({
			token: token,
			user: {
				id: user.id,
				fullName: user.full_name,
				email: user.email,
				role: user.role,
			},
		});
	} catch (error) {
		console.error(error);
		res.status(500).json({ error: 'Something went wrong' });
	}
});

app.get('/my-orders', requireAuth, async (req, res) => {
	try {
		const result = await pool.query(
			'SELECT * FROM orders WHERE user_id = $1 ORDER BY created_at DESC',
			[req.user.id],
		);
		res.json(result.rows);
	} catch (error) {
		console.error(error);
		res.status(500).json({ error: 'Something went wrong' });
	}
});
function getStatusFlow(order) {
	const isPickup = order.is_pickup;
	if (isPickup) {
		return (
			{
				pending: ['processing', 'cancelled'],
				paid: ['processing', 'refunded'],
				needs_attention: ['processing', 'refunded'],
				processing: ['ready_for_pickup', 'refunded'],
				ready_for_pickup: ['delivered'],
				delivered: ['refunded'],
				cancelled: [],
				refunded: ['processing'],
			}[order.status] || []
		);
	}
	// Standard delivery flow
	return (
		{
			pending: ['processing', 'cancelled'],
			paid: ['processing', 'refunded'],
			needs_attention: ['processing', 'refunded'],
			processing: ['shipped', 'refunded'],
			shipped: ['delivered'],
			delivered: ['refunded'],
			cancelled: [],
			refunded: ['processing'],
		}[order.status] || []
	);
}
app.get('/admin/orders/:id', requireAuth, requireAdmin, async (req, res) => {
	try {
		const id = Number(req.params.id);

		if (!Number.isInteger(id) || id < 1 || id > 2147483647) {
			return res.status(404).json({ error: 'Order not found' });
		}

		const result = await pool.query(
			'SELECT id, order_number, full_name, email, phone, address, items, total, status, created_at, payment_reference, user_id, delivery_zone_id, delivery_zone_name, delivery_fee, is_pickup, is_pod FROM orders WHERE id = $1',
			[id],
		);

		if (result.rows.length === 0) {
			return res.status(404).json({ error: 'Order not found' });
		}
		const order = result.rows[0];

		const events = await pool.query(
			'SELECT id, admin_name, action, changes, note, created_at FROM order_events WHERE order_id = $1 ORDER BY created_at DESC, id DESC',
			[id],
		);

		res.json({
			order: order,
			nextStatuses: getStatusFlow(order),
			canEdit: EDITABLE_STATUSES.includes(order.status),
			history: events.rows,
		});
	} catch (error) {
		console.error(error);
		res.status(500).json({ error: 'Something went wrong' });
	}
});

app.patch(
	'/admin/orders/:id/status',
	requireAuth,
	requireAdmin,
	async (req, res) => {
		const id = Number(req.params.id);
		const newStatus = String(req.body.status || '');

		if (!Number.isInteger(id) || id < 1 || id > 2147483647) {
			return res.status(404).json({ error: 'Order not found' });
		}

		const client = await pool.connect();

		try {
			await client.query('BEGIN');

			const current = await client.query(
				'SELECT * FROM orders WHERE id = $1 FOR UPDATE',
				[id],
			);

			if (current.rows.length === 0) {
				await client.query('ROLLBACK');
				return res.status(404).json({ error: 'Order not found' });
			}

			const currentStatus = current.rows[0].status;
			// fetch the full order (needed for getStatusFlow — it checks is_pickup)
			const orderRow = await client.query(
				'SELECT * FROM orders WHERE id = $1',
				[id],
			);
			const currentOrder = orderRow.rows[0];

			const allowed = getStatusFlow(currentOrder);
			if (!allowed.includes(newStatus)) {
				await client.query('ROLLBACK');
				return res.status(400).json({
					error: `An order that is ${currentStatus.replace('_', ' ')} can't be moved to ${newStatus.replace('_', ' ')}`,
				});
			}

			await client.query('UPDATE orders SET status = $1 WHERE id = $2', [
				newStatus,
				id,
			]);

			await client.query(
				'INSERT INTO order_events (order_id, admin_id, admin_name, action, changes) VALUES ($1, $2, $3, $4, $5)',
				[
					id,
					req.user.id,
					req.adminName,
					'status_changed',
					JSON.stringify({
						status: { from: currentStatus, to: newStatus },
					}),
				],
			);

			await client.query('COMMIT');
			const { rows: updatedRows } = await pool.query(
				'SELECT * FROM orders WHERE id = $1',
				[id],
			);
			const updatedOrder = updatedRows[0];

			res.json({
				status: newStatus,
				nextStatuses: getStatusFlow(updatedOrder),
			});
			if (
				newStatus === 'shipped' ||
				newStatus === 'delivered' ||
				newStatus === 'ready_for_pickup'
			) {
				(async () => {
					try {
						const { rows } = await pool.query(
							'SELECT * FROM orders WHERE id = $1',
							[id],
						);
						const order = rows[0];
						if (!order || !order.email) {
							console.warn(
								`[email] Order #${id} has no email — skipping ${newStatus} notification.`,
							);
							return;
						}

						const mailer = require('./mailer');

						let result;
						if (newStatus === 'shipped') {
							result = await mailer.sendShippedEmail(order);
						} else if (newStatus === 'delivered') {
							result = await mailer.sendDeliveredEmail(order);
						} else if (newStatus === 'ready_for_pickup') {
							result = await mailer.sendPickupReadyEmail(order);
						}

						if (result && result.ok) {
							console.log(
								`[email] Order #${id} ${newStatus} email sent to ${order.email}`,
							);
						} else {
							console.error(
								`[email] Order #${id} ${newStatus} email FAILED:`,
								result,
							);
						}
					} catch (mailErr) {
						console.error(
							`[email] Order #${id} ${newStatus} threw:`,
							mailErr.response?.data || mailErr.message,
						);
					}
				})();
			}
		} catch (error) {
			await client.query('ROLLBACK').catch(() => {});
			console.error(error);
			res.status(500).json({ error: 'Something went wrong' });
		} finally {
			client.release();
		}
	},
);
app.post('/orders/track', trackLimiter, async (req, res) => {
	try {
		const orderNumber = normalizeOrderNumber(req.body.orderNumber);

		if (!orderNumber) {
			return res.status(400).json({
				error:
					'That order number looks mistyped. Please check it and try again.',
			});
		}

		const result = await pool.query(
			'SELECT order_number, status, created_at, items, total FROM orders WHERE order_number = $1',
			[orderNumber],
		);

		if (result.rows.length === 0) {
			return res
				.status(404)
				.json({ error: "We couldn't find an order with that number." });
		}

		res.json(result.rows[0]);
	} catch (error) {
		console.error(error);
		res.status(500).json({ error: 'Something went wrong' });
	}
});

app.get('/admin/orders', requireAuth, requireAdmin, async (req, res) => {
	try {
		const page = Math.max(Number.parseInt(req.query.page, 10) || 1, 1);
		const pageSize = 10;
		const status = String(req.query.status || '').trim();
		const search = String(req.query.search || '').trim();

		const conditions = [];
		const values = [];

		if (status) {
			values.push(status);
			conditions.push(`status = $${values.length}`);
		}

		if (search) {
			values.push('%' + search + '%');
			conditions.push(
				`(order_number ILIKE $${values.length} OR email ILIKE $${values.length} OR phone ILIKE $${values.length} OR full_name ILIKE $${values.length})`,
			);
		}

		const where =
			conditions.length > 0 ? 'WHERE ' + conditions.join(' AND ') : '';

		const countResult = await pool.query(
			`SELECT COUNT(*) FROM orders ${where}`,
			values,
		);
		const total = Number(countResult.rows[0].count);

		const listValues = [...values, pageSize, (page - 1) * pageSize];
		const listResult = await pool.query(
			`SELECT id, order_number, full_name, email, phone, address, total, status, created_at, user_id FROM orders ${where} ORDER BY created_at DESC, id DESC LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
			listValues,
		);

		res.json({
			orders: listResult.rows,
			page: page,
			pageSize: pageSize,
			total: total,
			totalPages: Math.max(Math.ceil(total / pageSize), 1),
		});
	} catch (error) {
		console.error(error);
		res.status(500).json({ error: 'Something went wrong' });
	}
});

app.post('/checkout', checkoutLimiter, optionalAuth, async (req, res) => {
	try {
		const { fullName, phone, address, items } = req.body;
		const deliveryZoneId =
			req.body.deliveryZoneId != null ? Number(req.body.deliveryZoneId) : null;
		const email = String(req.body.email || '')
			.trim()
			.toLowerCase();

		// ← NEW — which payment method the customer picked (paystack | opay | pod)
		const paymentMethod = String(
			req.body.paymentMethod || 'paystack',
		).toLowerCase();

		if (
			typeof fullName !== 'string' ||
			!fullName.trim() ||
			typeof phone !== 'string' ||
			!phone.trim() ||
			typeof address !== 'string' ||
			!address.trim() ||
			!EMAIL_PATTERN.test(email)
		) {
			return res.status(400).json({
				error:
					'Please provide your name, a valid email, phone number and address',
			});
		}

		if (!Array.isArray(items) || items.length === 0 || items.length > 50) {
			return res.status(400).json({ error: 'Your cart is empty or invalid' });
		}

		const requested = new Map();

		for (const entry of items) {
			const productId = Number(entry && entry.productId);
			const qty = Number(entry && entry.qty);
			const variantId =
				entry && entry.variantId != null ? Number(entry.variantId) : null;
			const variantSize = entry && entry.size ? String(entry.size) : null;

			if (!Number.isInteger(productId) || !Number.isInteger(qty) || qty < 1) {
				return res.status(400).json({ error: 'Invalid item in your cart' });
			}
			if (variantId !== null && !Number.isInteger(variantId)) {
				return res.status(400).json({ error: 'Invalid variant in your cart' });
			}

			// Key on productId + variantId so different sizes are separate lines
			const key = variantId ? `${productId}::${variantId}` : String(productId);
			const existing = requested.get(key);
			if (existing) {
				existing.qty += qty;
			} else {
				requested.set(key, { productId, variantId, size: variantSize, qty });
			}
		}
		const entries = [...requested.values()];
		const ids = [...new Set(entries.map((e) => e.productId))];

		// ← NEW — POD eligibility check (only if paymentMethod === 'pod')
		let isPod = false;
		if (paymentMethod === 'pod') {
			const podResult = await pool.query(
				`SELECT COUNT(*) AS count FROM orders
				 WHERE email = $1
				   AND status = ANY($2::text[])`,
				[email, ['paid', 'processing', 'shipped', 'delivered']],
			);
			const paidCount = Number(podResult.rows[0].count);
			if (paidCount < 3) {
				return res.status(403).json({
					error: 'Pay on Delivery is only available after 3 successful orders.',
				});
			}
			isPod = true;
		}

		// Fetch the delivery zone if provided
		let deliveryZone = null;
		if (deliveryZoneId != null) {
			if (!Number.isInteger(deliveryZoneId)) {
				return res.status(400).json({ error: 'Invalid delivery zone.' });
			}
			const zoneResult = await pool.query(
				'SELECT id, name, fee, is_active FROM delivery_zones WHERE id = $1',
				[deliveryZoneId],
			);
			deliveryZone = zoneResult.rows[0];
			if (!deliveryZone || !deliveryZone.is_active) {
				return res.status(400).json({
					error: 'That delivery zone is not available. Please pick another.',
				});
			}
		}

		const deliveryFee = deliveryZone ? Number(deliveryZone.fee) : 0;
		const isPickup = deliveryZone
			? deliveryZone.name.toLowerCase().includes('pickup')
			: false;

		const productResult = await pool.query(
			'SELECT id, title, price, image, stock FROM products WHERE id = ANY($1::int[])',
			[ids],
		);
		if (productResult.rows.length !== ids.length) {
			return res
				.status(400)
				.json({ error: 'One or more items are no longer available' });
		}
		const productMap = Object.fromEntries(
			productResult.rows.map((p) => [p.id, p]),
		);

		// If any entry has variantId, fetch the variants in one query
		const variantIds = entries.map((e) => e.variantId).filter((v) => v);
		let variantMap = {};
		if (variantIds.length > 0) {
			const vResult = await pool.query(
				'SELECT id, product_id, size, stock FROM product_variants WHERE id = ANY($1::int[])',
				[variantIds],
			);
			variantMap = Object.fromEntries(vResult.rows.map((v) => [v.id, v]));
		}

		let total = 0;
		const orderItems = [];

		for (const entry of entries) {
			const product = productMap[entry.productId];
			const qty = entry.qty;

			if (qty > 20) {
				return res
					.status(400)
					.json({ error: `You can order at most 20 of ${product.title}` });
			}

			if (entry.variantId) {
				const variant = variantMap[entry.variantId];
				if (!variant || variant.product_id !== product.id) {
					return res
						.status(400)
						.json({ error: `${product.title}: size is no longer available` });
				}
				if (qty > variant.stock) {
					return res.status(400).json({
						error: `Only ${variant.stock} left of ${product.title} (size ${variant.size})`,
					});
				}
				total += product.price * qty;
				orderItems.push({
					id: product.id,
					title: product.title,
					price: product.price,
					image: product.image,
					qty,
					variantId: variant.id,
					size: variant.size,
				});
			} else {
				if (product.stock < 1) {
					return res
						.status(400)
						.json({ error: `${product.title} is out of stock` });
				}
				if (qty > product.stock) {
					return res
						.status(400)
						.json({ error: `Only ${product.stock} left of ${product.title}` });
				}
				total += product.price * qty;
				orderItems.push({
					id: product.id,
					title: product.title,
					price: product.price,
					image: product.image,
					qty,
				});
			}
		}

		const productsTotal = total;
		total = productsTotal + deliveryFee;

		const reference = 'ank-' + crypto.randomBytes(12).toString('hex');
		const userId = req.user ? req.user.id : null;

		// ← NEW — POD orders are created directly as "paid" (cash on delivery)
		//         Non-POD orders start as "pending" — normal flow
		const initialStatus = isPod ? 'paid' : 'pending';

		let orderResult;

		for (let attempt = 0; attempt < 5; attempt++) {
			try {
				orderResult = await pool.query(
					'INSERT INTO orders (full_name, email, phone, address, items, total, payment_reference, status, user_id, order_number, delivery_zone_id, delivery_zone_name, delivery_fee, is_pickup, is_pod) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15) RETURNING id, payment_reference, total, order_number',
					[
						fullName.trim(),
						email,
						phone.trim(),
						address.trim(),
						JSON.stringify(orderItems),
						total,
						reference,
						initialStatus, // ← NEW: 'paid' for POD, 'pending' for others
						userId,
						generateOrderNumber(),
						deliveryZone ? deliveryZone.id : null,
						deliveryZone ? deliveryZone.name : null,
						deliveryFee,
						isPickup,
						isPod, // ← NEW
					],
				);
				break;
			} catch (insertError) {
				if (insertError.code !== '23505') throw insertError;
			}
		}

		if (!orderResult) {
			throw new Error('Could not generate a unique order number');
		}

		// ← NEW — if POD, decrement stock right now (since we're not going through Paystack
		//         to do the stock decrement in markOrderPaid)
		if (isPod) {
			try {
				const orderId = orderResult.rows[0].id;
				const client = await pool.connect();
				try {
					await client.query('BEGIN');
					for (const item of orderItems) {
						if (item.variantId) {
							const r = await client.query(
								'UPDATE product_variants SET stock = stock - $1 WHERE id = $2 AND stock >= $1 RETURNING id',
								[item.qty, item.variantId],
							);
							if (r.rows.length === 0) {
								await client.query('ROLLBACK');
								throw new Error(
									`Stock unavailable for variant ${item.variantId}`,
								);
							}
						} else {
							const r = await client.query(
								'UPDATE products SET stock = stock - $1 WHERE id = $2 AND stock >= $1 RETURNING id',
								[item.qty, item.id],
							);
							if (r.rows.length === 0) {
								await client.query('ROLLBACK');
								throw new Error(`Stock unavailable for product ${item.id}`);
							}
						}
					}
					await client.query('COMMIT');
				} catch (stockErr) {
					await client.query('ROLLBACK').catch(() => {});
					throw stockErr;
				} finally {
					client.release();
				}
			} catch (stockErr) {
				// POD stock failed — mark the order as needs_attention
				console.error(
					`[checkout/pod] stock decrement failed for #${orderResult.rows[0].id}:`,
					stockErr.message,
				);
				await pool.query(
					"UPDATE orders SET status = 'needs_attention' WHERE id = $1",
					[orderResult.rows[0].id],
				);
				return res.status(500).json({
					error: 'Could not reserve stock. Please try again.',
				});
			}

			// Send order confirmation email for POD
			const paidOrderId = orderResult.rows[0].id;
			(async () => {
				try {
					const { rows } = await pool.query(
						'SELECT * FROM orders WHERE id = $1',
						[paidOrderId],
					);
					const mailer = require('./mailer');
					await mailer.sendOrderConfirmationEmail(rows[0]);
				} catch (mailErr) {
					console.error(
						`[checkout/pod] email failed for #${paidOrderId}:`,
						mailErr.message,
					);
				}
			})();
		}
		const fullOrderResult = await pool.query(
			'SELECT * FROM orders WHERE id = $1',
			[orderResult.rows[0].id],
		);
		const fullOrder = fullOrderResult.rows[0];

		res.status(201).json({
			orderId: orderResult.rows[0].id,
			reference: orderResult.rows[0].payment_reference,
			amount: orderResult.rows[0].total,
			subtotal: productsTotal,
			deliveryFee,
			deliveryZoneName: deliveryZone ? deliveryZone.name : null,
			isPickup,
			isPod, // ← NEW — frontend knows it's POD
			paid: isPod, // ← NEW — POD is "paid" immediately
			orderNumber: orderResult.rows[0].order_number, // ← NEW — for confirmation
			email: email,
			order: fullOrder,
		});
	} catch (error) {
		logReqErr(req, 'checkout failed:', error.message);
		res.status(500).json({ error: 'Something went wrong' });
	}
});
app.get('/verify-payment/:reference', async (req, res) => {
	try {
		const paystackRef = req.params.reference;
		const orderRef = req.query.orderRef ? String(req.query.orderRef) : null;

		const result = await confirmPayment(paystackRef, orderRef);
		if (!result.ok) {
			return res.json({
				verified: false,
				error: result.reason,
				transient: !!result.transient,
				needsAttention: !!result.needsAttention,
			});
		}

		res.json({
			verified: true,
			order: result.order,
			needsAttention: result.needsAttention,
		});
	} catch (error) {
		console.error(error.response ? error.response.data : error.message);
		res.status(500).json({ error: 'Verification failed' });
	}
});

// Paystack webhook IP whitelist — can be disabled with PAYSTACK_IP_WHITELIST=off (for ngrok testing)
const PAYSTACK_IPS = ['52.31.139.75', '52.49.173.169', '52.214.14.220'];

app.post('/paystack-webhook', async (req, res) => {
	try {
		// ⚠️ IP whitelist — extra security layer
		if (process.env.PAYSTACK_IP_WHITELIST !== 'off') {
			const remoteIp = req.ip || req.connection?.remoteAddress || '';
			if (!PAYSTACK_IPS.includes(remoteIp)) {
				console.warn(
					`[paystack-webhook] Rejected request from non-Paystack IP: ${remoteIp}`,
				);
				return res.sendStatus(403);
			}
		}

		const signature = req.headers['x-paystack-signature'];

		if (!req.rawBody || !signature) {
			return res.sendStatus(400);
		}

		const expected = crypto
			.createHmac('sha512', process.env.PAYSTACK_SECRET_KEY)
			.update(req.rawBody)
			.digest('hex');

		const received = Buffer.from(String(signature));
		const wanted = Buffer.from(expected);

		if (
			received.length !== wanted.length ||
			!crypto.timingSafeEqual(received, wanted)
		) {
			console.warn('[paystack-webhook] Invalid signature — rejected');
			return res.sendStatus(401);
		}

		const event = req.body;

		// Only process successful charges — belt-and-suspenders
		if (
			event.event !== 'charge.success' ||
			!event.data ||
			!event.data.reference ||
			event.data.status !== 'success'
		) {
			console.log(
				`[paystack-webhook] Ignoring event=${event.event} status=${event.data?.status}`,
			);
			return res.sendStatus(200);
		}

		const reference = String(event.data.reference);
		const orderRef =
			event.data.metadata && event.data.metadata.order_ref
				? String(event.data.metadata.order_ref)
				: null;

		const result = await confirmPayment(reference, orderRef);
		if (result.ok) {
			console.log(
				`[paystack-webhook] Confirmed ref=${reference} (order #${result.order?.id})`,
			);
			return res.sendStatus(200);
		}
		// Could not confirm — decide whether Paystack should retry
		if (result.transient) {
			console.warn(
				`[paystack-webhook] Transient failure ref=${reference} — returning 500 for retry`,
			);
			return res.sendStatus(500); // Paystack will retry
		}

		// Permanent failure — we've logged it; don't ask Paystack to retry
		console.warn(
			`[paystack-webhook] Permanent failure ref=${reference}: ${result.reason}`,
		);
		return res.sendStatus(200);
	} catch (error) {
		console.error(
			`[${req.id}] [paystack-webhook] Unhandled error:`,
			error.response ? error.response.data : error.message,
		);
		return res.sendStatus(500); // Let Paystack retry on unexpected failures
	}
});
// ===== Admin: users =====

app.get('/admin/users', requireAuth, requireAdmin, async (req, res) => {
	try {
		const page = Math.max(Number.parseInt(req.query.page, 10) || 1, 1);
		const pageSize = 10;
		const role = String(req.query.role || '').trim();
		const search = String(req.query.search || '').trim();

		const conditions = [];
		const values = [];

		if (role === 'admin' || role === 'customer') {
			values.push(role);
			conditions.push(`u.role = $${values.length}`);
		}

		if (search) {
			values.push('%' + search + '%');
			conditions.push(
				`(u.full_name ILIKE $${values.length} OR u.email ILIKE $${values.length})`,
			);
		}

		const where =
			conditions.length > 0 ? 'WHERE ' + conditions.join(' AND ') : '';

		const countResult = await pool.query(
			`SELECT COUNT(*) FROM users u ${where}`,
			values,
		);
		const total = Number(countResult.rows[0].count);

		const listValues = [...values, pageSize, (page - 1) * pageSize];
		const listResult = await pool.query(
			`SELECT u.id, u.full_name, u.email, u.role, u.created_at, COUNT(o.id) AS order_count
			 FROM users u
			 LEFT JOIN orders o ON o.user_id = u.id
			 ${where}
			 GROUP BY u.id
			 ORDER BY u.created_at DESC, u.id DESC
			 LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
			listValues,
		);

		res.json({
			users: listResult.rows.map((row) => ({
				...row,
				order_count: Number(row.order_count),
			})),
			page: page,
			pageSize: pageSize,
			total: total,
			totalPages: Math.max(Math.ceil(total / pageSize), 1),
		});
	} catch (error) {
		console.error(error);
		res.status(500).json({ error: 'Something went wrong' });
	}
});

app.post(
	'/admin/admins',
	requireAuth,
	requireAdmin,
	registerLimiter,
	async (req, res) => {
		try {
			const { fullName, password } = req.body;
			const email = String(req.body.email || '')
				.trim()
				.toLowerCase();

			if (
				typeof fullName !== 'string' ||
				fullName.trim().length < 2 ||
				fullName.trim().length > 100
			) {
				return res
					.status(400)
					.json({ error: 'Name must be between 2 and 100 characters' });
			}

			if (!EMAIL_PATTERN.test(email)) {
				return res
					.status(400)
					.json({ error: 'Please enter a valid email address' });
			}

			const passwordError = validatePasswordRules(password);

			if (passwordError) {
				return res.status(400).json({ error: passwordError });
			}

			const existing = await pool.query(
				'SELECT id FROM users WHERE email = $1',
				[email],
			);

			if (existing.rows.length > 0) {
				return res
					.status(409)
					.json({ error: 'An account with this email already exists' });
			}

			const passwordHash = await bcrypt.hash(password, 10);

			const result = await pool.query(
				"INSERT INTO users (full_name, email, password_hash, role) VALUES ($1, $2, $3, 'admin') RETURNING id, full_name, email, role",
				[fullName.trim(), email, passwordHash],
			);

			// A simple trace until we add a proper activity log
			console.log(`Admin created: ${email} (by ${req.adminName})`);

			res.status(201).json(result.rows[0]);
		} catch (error) {
			if (error.code === '23505') {
				return res
					.status(409)
					.json({ error: 'An account with this email already exists' });
			}
			console.error(error);
			res.status(500).json({ error: 'Something went wrong' });
		}
	},
);
// ===== Admin: analytics =====

app.get('/admin/analytics', requireAuth, requireAdmin, async (req, res) => {
	try {
		const [daily, byStatus, topProducts] = await Promise.all([
			pool.query(
				`SELECT to_char(CURRENT_DATE - n, 'YYYY-MM-DD') AS day,
				        COALESCE(SUM(o.total), 0) AS revenue,
				        COUNT(o.id) AS orders
				 FROM generate_series(0, 6) AS n
				 LEFT JOIN orders o
				   ON o.created_at::date = CURRENT_DATE - n
				  AND o.status = ANY($1::text[])
				 GROUP BY n
				 ORDER BY n DESC`,
				[REVENUE_STATUSES],
			),
			pool.query(
				'SELECT status, COUNT(*) AS count FROM orders GROUP BY status ORDER BY COUNT(*) DESC',
			),
			pool.query(
				`SELECT item->>'title' AS title,
				        SUM((item->>'qty')::int) AS units,
				        SUM((item->>'qty')::int * (item->>'price')::int) AS revenue
				 FROM orders o, jsonb_array_elements(o.items) AS item
				 WHERE o.status = ANY($1::text[])
				   AND jsonb_typeof(item->'qty') = 'number'
				   AND jsonb_typeof(item->'price') = 'number'
				 GROUP BY item->>'title'
				 ORDER BY units DESC, revenue DESC
				 LIMIT 5`,
				[REVENUE_STATUSES],
			),
		]);

		res.json({
			daily: daily.rows.map((row) => ({
				day: row.day,
				revenue: Number(row.revenue),
				orders: Number(row.orders),
			})),
			byStatus: byStatus.rows.map((row) => ({
				status: row.status,
				count: Number(row.count),
			})),
			topProducts: topProducts.rows.map((row) => ({
				title: row.title,
				units: Number(row.units),
				revenue: Number(row.revenue),
			})),
		});
	} catch (error) {
		console.error(error);
		res.status(500).json({ error: 'Something went wrong' });
	}
});
// ===== Admin: notifications =====

const ACTION_STATUSES = ['paid', 'needs_attention'];

app.get('/admin/notifications', requireAuth, requireAdmin, async (req, res) => {
	try {
		const countResult = await pool.query(
			'SELECT COUNT(*) FROM orders WHERE status = ANY($1::text[])',
			[ACTION_STATUSES],
		);

		const itemsResult = await pool.query(
			`SELECT id, order_number, full_name, total, status, created_at
			 FROM orders
			 WHERE status = ANY($1::text[])
			 ORDER BY (status = 'needs_attention') DESC, created_at DESC
			 LIMIT 5`,
			[ACTION_STATUSES],
		);

		res.json({
			count: Number(countResult.rows[0].count),
			items: itemsResult.rows,
		});
	} catch (error) {
		console.error(error);
		res.status(500).json({ error: 'Something went wrong' });
	}
});

app.use('/api/admin/products', require('./routes/adminProducts'));
app.use(
	'/api/admin/products/:productId/variants',
	require('./routes/adminVariants'),
);
app.use('/api/products', require('./routes/products'));
app.use('/api/categories', require('./routes/categories'));
app.use('/products', require('./routes/productsLegacy'));
app.use('/categories', require('./routes/categories'));
app.use('/product', require('./routes/productBySlug'));
app.use('/api/contact', require('./routes/contact'));
app.use('/delivery-zones', require('./routes/deliveryZones'));
app.use('/opay', require('./routes/opayPayments'));
app.use('/customer', require('./routes/customer'));
// app.use('/support', require('./routes/supportChat'));
app.use('/support', require('./routes/geminiSupport'));
app.use('/auth', require('./routes/passwordReset'));
app.use('/', require('./routes/sitemap'));

const PORT = process.env.PORT || 3000;
// Start the pending-payments reconciliation job
const { startReconciliationJob } = require('./jobs/reconcilePendingPayments');
startReconciliationJob();

app
	.listen(PORT, () => {
		console.log('Server running on port ' + PORT);
	})
	.on('error', (err) => {
		if (err.code === 'EADDRINUSE') {
			console.error(`❌ Port ${PORT} is already in use. Another app is on it.`);
			console.error('   Kill it or set a different PORT in .env');
			process.exit(1);
		} else {
			console.error('Server error:', err);
			process.exit(1);
		}
	});

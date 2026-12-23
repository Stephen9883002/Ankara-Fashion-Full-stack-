require('dotenv').config();
const axios = require('axios');
const pool = require('../db');

const RECONCILE_AGE_MINUTES = 10;
const RECONCILE_INTERVAL_MS = 5 * 60 * 1000; // 5 min

// Use a flag so concurrent runs don't overlap
let isRunning = false;

async function reconcileOnce() {
	if (isRunning) return;
	isRunning = true;
	try {
		// Find pending orders older than X minutes with a payment reference
		const stale = await pool.query(
			`SELECT id, order_number, payment_reference, total, email, status, created_at
			 FROM orders
			 WHERE status = 'pending'
			   AND payment_reference IS NOT NULL
			   AND created_at < now() - interval '${RECONCILE_AGE_MINUTES} minutes'
			 ORDER BY created_at ASC
			 LIMIT 50`,
		);

		if (stale.rows.length === 0) return;

		console.log(
			`[reconcile] Checking ${stale.rows.length} stale pending order(s)…`,
		);

		let paidCount = 0;
		let failedCount = 0;

		for (const order of stale.rows) {
			try {
				const res = await axios.get(
					`https://api.paystack.co/transaction/verify/${encodeURIComponent(order.payment_reference)}`,
					{
						headers: {
							Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
						},
						timeout: 15000,
					},
				);

				const payment = res.data && res.data.data;
				if (!payment) continue;

				const amountMatches = payment.amount === order.total * 100;
				const currencyMatches = payment.currency === 'NGN';

				if (payment.status === 'success' && amountMatches && currencyMatches) {
					// Use the same markOrderPaid logic — but here we call DB directly
					// since the function lives in index.js. Re-implement the minimal safe version.
					const client = await pool.connect();
					try {
						await client.query('BEGIN');

						const locked = await client.query(
							'SELECT * FROM orders WHERE id = $1 FOR UPDATE',
							[order.id],
						);
						const fresh = locked.rows[0];
						if (!fresh || fresh.status !== 'pending') {
							await client.query('COMMIT');
							continue;
						}

						const items = [...fresh.items].sort((a, b) => a.id - b.id);
						let stockFailed = false;

						for (const item of items) {
							if (item.variantId) {
								const r = await client.query(
									'UPDATE product_variants SET stock = stock - $1 WHERE id = $2 AND stock >= $1 RETURNING id',
									[item.qty, item.variantId],
								);
								if (r.rows.length === 0) {
									stockFailed = true;
									break;
								}
							} else {
								const r = await client.query(
									'UPDATE products SET stock = stock - $1 WHERE id = $2 AND stock >= $1 RETURNING id',
									[item.qty, item.id],
								);
								if (r.rows.length === 0) {
									stockFailed = true;
									break;
								}
							}
						}

						if (stockFailed) {
							await client.query('ROLLBACK');
							await pool.query(
								"UPDATE orders SET status = 'needs_attention' WHERE id = $1 AND status = 'pending'",
								[order.id],
							);
							console.warn(
								`[reconcile] Order #${order.id} paid but stock failed → needs_attention`,
							);
							continue;
						}

						await client.query(
							"UPDATE orders SET status = 'paid' WHERE id = $1",
							[order.id],
						);

						await client.query('COMMIT');
						paidCount++;
						console.log(
							`[reconcile] Order #${order.id} (${order.order_number}) marked PAID`,
						);

						// Fire-and-forget confirmation email
						(async () => {
							try {
								const mailer = require('../mailer');
								const fullOrder = (
									await pool.query('SELECT * FROM orders WHERE id = $1', [
										order.id,
									])
								).rows[0];
								if (fullOrder && fullOrder.email) {
									const res =
										await mailer.sendOrderConfirmationEmail(fullOrder);
									console.log(
										`[reconcile] Confirmation email for #${order.id}:`,
										res.ok ? 'sent' : res.reason,
									);
								}
							} catch (e) {
								console.error(
									`[reconcile] Email failed for #${order.id}:`,
									e.message,
								);
							}
						})();
						paidCount++;
						console.log(
							`[reconcile] Order #${order.id} (${order.order_number}) marked PAID`,
						);
					} catch (txErr) {
						await client.query('ROLLBACK').catch(() => {});
						throw txErr;
					} finally {
						client.release();
					}
				} else if (
					payment.status === 'success' &&
					(!amountMatches || !currencyMatches)
				) {
					console.error(
						`[reconcile] AMOUNT/CURRENCY MISMATCH order #${order.id} ref=${order.payment_reference} expected=${order.total * 100} got=${payment.amount}`,
					);
				} else if (payment.status === 'failed') {
					failedCount++;
					console.log(
						`[reconcile] Order #${order.id} payment failed → leaving pending (customer did not pay)`,
					);
				}
				// pending / abandoned → skip — try again next run
			} catch (err) {
				// Transient — log & continue to next order
				console.error(
					`[reconcile] Error checking order #${order.id}:`,
					err.response?.data?.message || err.message,
				);
			}
		}

		console.log(
			`[reconcile] Done — paid=${paidCount} failed=${failedCount} skipped=${stale.rows.length - paidCount - failedCount}`,
		);
	} catch (error) {
		console.error('[reconcile] Job error:', error.message);
	} finally {
		isRunning = false;
	}
}

function startReconciliationJob() {
	// Run once on boot (after 30s delay — let server settle)
	setTimeout(() => {
		reconcileOnce();
	}, 30 * 1000);

	// Then every 5 minutes
	setInterval(() => {
		reconcileOnce();
	}, RECONCILE_INTERVAL_MS);

	console.log(
		`[reconcile] Job started — runs every ${RECONCILE_INTERVAL_MS / 1000}s, checks orders older than ${RECONCILE_AGE_MINUTES}min`,
	);
}

module.exports = { startReconciliationJob, reconcileOnce };

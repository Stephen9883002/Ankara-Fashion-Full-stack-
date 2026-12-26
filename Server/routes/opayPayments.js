const express = require('express');
const crypto = require('crypto');
const pool = require('../db');
const {
	createCashierPayment,
	queryCashierStatus,
	verifyCallbackSignature,
} = require('../lib/opayClient');
const { getOpayConfig } = require('../lib/opayConfig');

const router = express.Router();

/* ========== HELPERS ========== */

function generateReference() {
	// OPay reference: alphanumeric, max 50 chars — our format is safe
	return 'opay-' + crypto.randomBytes(16).toString('hex');
}

/**
 * Fetch an order by reference, if it exists and is still pending.
 * Used by start() to ensure we only create payments for real pending orders.
 */
async function findPendingOrderByReference(reference) {
	const result = await pool.query(
		'SELECT * FROM orders WHERE payment_reference = $1',
		[reference],
	);
	const order = result.rows[0];
	if (!order) return null;
	if (order.status !== 'pending') return null;
	return order;
}

/* ========== POST /opay/start ========== */

router.post('/start', async (req, res) => {
	try {
		const reference = String(req.body.reference || '').trim();
		const returnUrl = String(req.body.returnUrl || '').trim();
		const callbackUrl = String(req.body.callbackUrl || '').trim();

		if (!reference) {
			return res.status(400).json({ error: 'Reference is required.' });
		}
		const isDev = process.env.NODE_ENV !== 'production';
		const validUrl = (u) =>
			u && (u.startsWith('https://') || (isDev && u.startsWith('http://')));

		if (!validUrl(returnUrl)) {
			return res.status(400).json({ error: 'A valid returnUrl is required.' });
		}
		if (!validUrl(callbackUrl)) {
			return res
				.status(400)
				.json({ error: 'A valid callbackUrl is required.' });
		}

		// Check if a payment with this reference already exists
		const existing = await pool.query(
			'SELECT * FROM payments WHERE reference = $1',
			[reference],
		);
		const existingPayment = existing.rows[0];

		// Reuse an open attempt if it's still initiated and the amount matches
		if (existingPayment && existingPayment.status === 'initiated') {
			const order = await findPendingOrderByReference(reference);
			if (order && order.total * 100 === existingPayment.amount_kobo) {
				// Still valid — return the existing cashier URL
				if (existingPayment.cashier_url) {
					return res.json({
						cashierUrl: existingPayment.cashier_url,
						reference: existingPayment.reference,
						reused: true,
					});
				}
			}
		}

		// Look up the pending order by reference — amount comes from DB, not browser
		const order = await findPendingOrderByReference(reference);
		if (!order) {
			return res.status(404).json({
				error: 'No pending order found with that reference.',
			});
		}

		// Amount in kobo — integer, from DB only
		const amountKobo = order.total * 100;

		// Create the payments row BEFORE calling OPay
		const inserted = await pool.query(
			`INSERT INTO payments (reference, provider, order_id, amount_kobo, currency, status)
			 VALUES ($1, 'opay', $2, $3, 'NGN', 'initiated')
			 ON CONFLICT (reference) DO UPDATE SET updated_at = now()
			 RETURNING *`,
			[reference, order.id, amountKobo],
		);
		const payment = inserted.rows[0];

		// If the row was already paid, don't create a new session
		if (payment.status === 'paid') {
			return res.status(409).json({
				error: 'This reference has already been paid.',
			});
		}

		// Call OPay — create cashier session
		let opayResult;
		try {
			opayResult = await createCashierPayment({
				reference,
				amountKobo,
				currency: 'NGN',
				returnUrl,
				callbackUrl,
				cancelUrl: returnUrl,
				customer: {
					name: order.full_name,
					email: order.email,
					phone: order.phone,
				},
				productName: 'Ankara Fashion Order',
				productDescription: `Order ${order.order_number}`,
			});
		} catch (opayError) {
			// Mark the payment as failed so a retry can create a new attempt
			await pool.query(
				"UPDATE payments SET status = 'failed', failure_reason = $1 WHERE reference = $2",
				[opayError.message, reference],
			);
			return res.status(502).json({
				error: 'Could not start OPay payment. Please try again.',
			});
		}

		// Save the cashier URL and OPay order number
		await pool.query(
			`UPDATE payments
			 SET cashier_url = $1, opay_order_no = $2, updated_at = now()
			 WHERE reference = $3`,
			[opayResult.cashierUrl, opayResult.orderNo, reference],
		);

		res.json({
			cashierUrl: opayResult.cashierUrl,
			reference,
			reused: false,
		});
	} catch (error) {
		console.error('[opay/start] error:', error.message);
		res.status(500).json({ error: 'Something went wrong.' });
	}
});

/* ========== POST /opay/callback ========== */

router.post('/callback', async (req, res) => {
	try {
		const payload = req.body && req.body.payload;
		const receivedSignature = req.body && req.body.sha512;

		if (!payload || !receivedSignature) {
			return res.status(400).json({ error: 'Invalid callback payload.' });
		}

		const cfg = getOpayConfig();

		// Verify signature — HMAC-SHA3-512 with constant-time comparison
		const isValid = verifyCallbackSignature(
			payload,
			receivedSignature,
			cfg.secretKey,
		);

		if (!isValid) {
			console.warn('[opay/callback] signature verification failed');
			return res.status(401).json({ error: 'Invalid signature.' });
		}

		const reference = payload.reference;
		if (!reference) {
			return res.status(400).json({ error: 'Missing reference.' });
		}

		// Mark that a callback arrived — but do NOT mark paid here.
		// The callback only triggers a status query.
		await pool.query(
			'UPDATE payments SET callback_received_at = now() WHERE reference = $1',
			[reference],
		);

		// Query OPay for the real status — source of truth
		const statusResult = await queryCashierStatus(reference);

		// Mark paid inside one transaction with row lock
		const client = await pool.connect();
		try {
			await client.query('BEGIN');

			const locked = await client.query(
				'SELECT * FROM payments WHERE reference = $1 FOR UPDATE',
				[reference],
			);
			const payment = locked.rows[0];

			if (!payment) {
				await client.query('ROLLBACK');
				return res.status(404).json({ error: 'Payment not found.' });
			}

			// Idempotency — already paid, do nothing
			if (payment.status === 'paid') {
				await client.query('COMMIT');
				return res.status(200).json({ ok: true, alreadyPaid: true });
			}

			// Only mark paid if OPay says SUCCESS
			if (statusResult.status === 'SUCCESS') {
				// Verify amount and currency match our record exactly
				const opayAmount = Number(statusResult.amount);
				const opayCurrency = statusResult.currency;

				if (
					opayAmount !== payment.amount_kobo ||
					opayCurrency !== payment.currency
				) {
					// Money arrived but mismatch — mark review, alert human
					await client.query(
						`UPDATE payments
						 SET status = 'review', opay_status = $1,
						     failure_reason = $2, updated_at = now()
						 WHERE reference = $3`,
						[
							statusResult.status,
							`Amount mismatch: expected ${payment.amount_kobo} ${payment.currency}, got ${opayAmount} ${opayCurrency}`,
							reference,
						],
					);
					await client.query('COMMIT');
					console.error(
						`[opay/callback] AMOUNT MISMATCH for ${reference} — marked review`,
					);
					return res.status(200).json({ ok: true, review: true });
				}

				// Mark payments row as paid
				await client.query(
					`UPDATE payments
     SET status = 'paid', opay_status = $1, paid_at = now(), updated_at = now()
     WHERE reference = $2`,
					[statusResult.status, reference],
				);

				// ⚠️ ALSO mark the ORDER row as paid — this was missing!
				if (payment.order_id) {
					await client.query(
						"UPDATE orders SET status = 'paid' WHERE id = $1 AND status = 'pending'",
						[payment.order_id],
					);
					console.log(`[opay/callback] order #${payment.order_id} marked PAID`);
				}

				await client.query('COMMIT');

				console.log(`[opay/callback] payment ${reference} marked PAID`);
				return res.status(200).json({ ok: true, paid: true });
			}

			// Not SUCCESS — mark accordingly
			if (statusResult.status === 'FAIL') {
				await client.query(
					`UPDATE payments
					 SET status = 'failed', opay_status = $1, failure_reason = $2, updated_at = now()
					 WHERE reference = $3`,
					[statusResult.status, statusResult.failureReason, reference],
				);
			} else if (statusResult.status === 'CLOSE') {
				await client.query(
					`UPDATE payments
					 SET status = 'closed', opay_status = $1, updated_at = now()
					 WHERE reference = $2`,
					[statusResult.status, reference],
				);
			} else {
				// INITIAL or PENDING — keep as initiated, just record opay_status
				await client.query(
					`UPDATE payments SET opay_status = $1, updated_at = now() WHERE reference = $2`,
					[statusResult.status, reference],
				);
			}

			await client.query('COMMIT');
			return res.status(200).json({ ok: true, status: statusResult.status });
		} catch (txError) {
			await client.query('ROLLBACK').catch(() => {});
			throw txError;
		} finally {
			client.release();
		}
	} catch (error) {
		console.error('[opay/callback] error:', error.message);
		// Return 500 so OPay retries
		return res.status(500).json({ error: 'Callback processing failed.' });
	}
});

/* ========== GET /opay/status/:reference ========== */

router.get('/status/:reference', async (req, res) => {
	try {
		const reference = String(req.params.reference || '').trim();
		if (!reference) {
			return res.status(400).json({ error: 'Reference is required.' });
		}

		const result = await pool.query(
			'SELECT status, paid_at, opay_status FROM payments WHERE reference = $1',
			[reference],
		);
		const payment = result.rows[0];

		if (!payment) {
			return res.status(404).json({ error: 'Payment not found.' });
		}

		// If already paid, no need to hit OPay again
		if (payment.status === 'paid') {
			return res.json({
				status: 'paid',
				paid: true,
				paidAt: payment.paid_at,
			});
		}

		// Query OPay for fresh status
		try {
			const statusResult = await queryCashierStatus(reference);

			if (statusResult.status === 'SUCCESS') {
				const client = await pool.connect();
				try {
					await client.query('BEGIN');

					const locked = await client.query(
						'SELECT * FROM payments WHERE reference = $1 FOR UPDATE',
						[reference],
					);
					const p = locked.rows[0];

					if (p && p.status !== 'paid') {
						const opayAmount = Number(statusResult.amount);
						if (opayAmount !== p.amount_kobo) {
							await client.query(
								`UPDATE payments SET status = 'review', failure_reason = $1, updated_at = now() WHERE reference = $2`,
								[
									`Amount mismatch: expected ${p.amount_kobo}, got ${opayAmount}`,
									reference,
								],
							);
							await client.query('COMMIT');
							return res.json({ status: 'review', paid: false });
						}

						await client.query(
							`UPDATE payments SET status = 'paid', opay_status = 'SUCCESS', paid_at = now(), updated_at = now() WHERE reference = $1`,
							[reference],
						);

						if (p.order_id) {
							await client.query(
								"UPDATE orders SET status = 'paid' WHERE id = $1 AND status = 'pending'",
								[p.order_id],
							);
							console.log(`[opay/status] order #${p.order_id} marked PAID`);
						}
					}

					await client.query('COMMIT');
				} catch (txErr) {
					await client.query('ROLLBACK').catch(() => {});
					throw txErr;
				} finally {
					client.release();
				}
				return res.json({ status: 'paid', paid: true });
			}

			return res.json({
				status: payment.status,
				opayStatus: statusResult.status,
				paid: false,
			});
		} catch (opayError) {
			// Could not reach OPay — return our stored status
			return res.json({
				status: payment.status,
				paid: payment.status === 'paid',
				opayUnreachable: true,
			});
		}
	} catch (error) {
		console.error('[opay/status] error:', error.message);
		res.status(500).json({ error: 'Something went wrong.' });
	}
});

module.exports = router;

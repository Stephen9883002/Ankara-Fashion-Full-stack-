const axios = require('axios');
const pool = require('./db');

const BREVO_URL = 'https://api.brevo.com/v3/smtp/email';

/* ========== EMAIL GUARDS (rate limits + logging) ========== */

const LIMIT_PER_MINUTE = 10;
const LIMIT_PER_DAY = 200;
const LIMIT_PER_RECIPIENT_HOUR = 3;

// Cache last-minute send count to avoid heavy DB queries on every email
let minuteCache = { count: 0, windowStart: 0 };

async function checkLimits(recipient) {
	const now = Date.now();

	// --- Per-minute global limit (in-memory, cheap) ---
	if (now - minuteCache.windowStart > 60 * 1000) {
		// Reset window — fetch from DB to be accurate
		const minuteStart = new Date(now - 60 * 1000);
		const minuteRes = await pool.query(
			"SELECT COUNT(*) FROM email_logs WHERE created_at >= $1 AND status = 'sent'",
			[minuteStart],
		);
		minuteCache = {
			count: Number(minuteRes.rows[0].count) || 0,
			windowStart: now,
		};
	}
	if (minuteCache.count >= LIMIT_PER_MINUTE) {
		return { allowed: false, reason: 'minute_limit' };
	}

	// --- Per-recipient hourly limit ---
	const hourAgo = new Date(now - 60 * 60 * 1000);
	const recipientRes = await pool.query(
		"SELECT COUNT(*) FROM email_logs WHERE recipient = $1 AND created_at >= $2 AND status = 'sent'",
		[recipient, hourAgo],
	);
	if (Number(recipientRes.rows[0].count) >= LIMIT_PER_RECIPIENT_HOUR) {
		return { allowed: false, reason: 'recipient_limit' };
	}

	// --- Daily global limit ---
	const dayStart = new Date();
	dayStart.setHours(0, 0, 0, 0);
	const dayRes = await pool.query(
		"SELECT COUNT(*) FROM email_logs WHERE created_at >= $1 AND status = 'sent'",
		[dayStart],
	);
	if (Number(dayRes.rows[0].count) >= LIMIT_PER_DAY) {
		return { allowed: false, reason: 'daily_limit' };
	}

	return { allowed: true };
}

async function logEmail({ type, recipient, subject, status, error, meta }) {
	try {
		await pool.query(
			'INSERT INTO email_logs (type, recipient, subject, status, error, meta) VALUES ($1,$2,$3,$4,$5,$6)',
			[
				type,
				recipient,
				subject || null,
				status,
				error || null,
				meta ? JSON.stringify(meta) : null,
			],
		);
	} catch (e) {
		console.error('[email] Failed to log:', e.message);
	}
}

async function sendAdminAlert(kind, detail) {
	// Alert the admin via Brevo — but only once per 30 minutes per kind to avoid spam
	const recentRes = await pool.query(
		"SELECT id FROM email_alerts WHERE kind = $1 AND sent_at > now() - interval '30 minutes' LIMIT 1",
		[kind],
	);
	if (recentRes.rows.length > 0) return; // already alerted recently

	try {
		await pool.query(
			'INSERT INTO email_alerts (kind, detail) VALUES ($1, $2)',
			[kind, detail],
		);
	} catch (e) {
		console.error('[email-alert] Failed to record:', e.message);
	}

	// Send a plain alert to the admin (bypassing the guard — it's an alert, not a customer email)
	const adminEmail = process.env.BREVO_FROM_EMAIL;
	if (!adminEmail || !process.env.BREVO_API_KEY) return;

	try {
		await axios.post(
			'https://api.brevo.com/v3/smtp/email',
			{
				sender: {
					email: adminEmail,
					name: process.env.BREVO_FROM_NAME || 'Ankara Fashion',
				},
				to: [{ email: adminEmail, name: 'Admin' }],
				subject: `⚠️ Email alert: ${kind}`,
				textContent: `Alert: ${kind}\nDetail: ${detail}\nTime: ${new Date().toISOString()}\n\nCheck /admin/email-stats for details.`,
			},
			{
				headers: {
					'api-key': process.env.BREVO_API_KEY,
					'Content-Type': 'application/json',
				},
			},
		);
	} catch (e) {
		console.error('[email-alert] Failed to send alert:', e.message);
	}
}

/* ========== GUARDED SEND ========== */

async function sendEmail({
	to,
	subject,
	htmlContent,
	textContent,
	replyTo,
	type = 'generic',
}) {
	if (!process.env.BREVO_API_KEY || !process.env.BREVO_FROM_EMAIL) {
		throw new Error('BREVO_API_KEY or BREVO_FROM_EMAIL not set');
	}
	if (!to || !to.email || !subject || !htmlContent) {
		throw new Error(
			'sendEmail: to.email, subject and htmlContent are required',
		);
	}

	const recipient = to.email;

	// 🛑 Rate limit check
	const check = await checkLimits(recipient);
	if (!check.allowed) {
		await logEmail({
			type,
			recipient,
			subject,
			status: 'blocked',
			error: check.reason,
		});
		await sendAdminAlert(
			check.reason,
			`Blocked email to ${recipient} — subject: ${subject}`,
		);
		throw new Error(`Email blocked by rate limit: ${check.reason}`);
	}

	// Send via Brevo
	try {
		const payload = {
			sender: getSender(),
			to: [{ email: to.email, name: to.name || undefined }],
			subject,
			htmlContent,
			...(textContent ? { textContent } : {}),
			...(replyTo ? { replyTo } : {}),
		};

		const res = await axios.post(
			'https://api.brevo.com/v3/smtp/email',
			payload,
			{
				headers: {
					'api-key': process.env.BREVO_API_KEY,
					'Content-Type': 'application/json',
				},
			},
		);

		// Update minute cache
		minuteCache.count += 1;

		await logEmail({ type, recipient, subject, status: 'sent' });
		return res.data;
	} catch (err) {
		const errMsg = err.response?.data?.message || err.message;
		await logEmail({
			type,
			recipient,
			subject,
			status: 'failed',
			error: errMsg,
		});
		throw err;
	}
}

function escapeHtml(text) {
	return String(text || '')
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#039;');
}

function formatNaira(amount) {
	return '₦' + Number(amount || 0).toLocaleString();
}

function getSender() {
	return {
		email: process.env.BREVO_FROM_EMAIL,
		name: process.env.BREVO_FROM_NAME || 'Ankara Fashion',
	};
}

/* ============ ORDER EMAIL TEMPLATES ============ */

function orderItemsTable(order) {
	const items = Array.isArray(order.items) ? order.items : [];
	const rows = items
		.map((it) => {
			const qty = Number(it.qty || 0);
			const price = Number(it.price || 0);
			const subtotal = qty * price;
			const sizeLine = it.size
				? `<div style="font-size:12px;color:#8a7a5e;">Size: ${escapeHtml(it.size)}</div>`
				: '';
			return `
			<tr>
				<td style="padding:8px 0;border-bottom:1px solid #f0e6d2;">
					<strong style="color:#1a1a1a;">${escapeHtml(it.title || '')}</strong>
					${sizeLine}
				</td>
				<td style="padding:8px 0;border-bottom:1px solid #f0e6d2;text-align:center;color:#6b5d3e;">${qty}</td>
				<td style="padding:8px 0;border-bottom:1px solid #f0e6d2;text-align:right;color:#1a1a1a;font-weight:600;">${formatNaira(subtotal)}</td>
			</tr>`;
		})
		.join('');

	return `
		<table style="width:100%;border-collapse:collapse;margin:20px 0;">
			<thead>
				<tr style="border-bottom:2px solid #e6a900;">
					<th style="text-align:left;padding:8px 0;color:#6b4f18;font-size:12px;text-transform:uppercase;letter-spacing:0.05em;">Item</th>
					<th style="text-align:center;padding:8px 0;color:#6b4f18;font-size:12px;text-transform:uppercase;letter-spacing:0.05em;">Qty</th>
					<th style="text-align:right;padding:8px 0;color:#6b4f18;font-size:12px;text-transform:uppercase;letter-spacing:0.05em;">Subtotal</th>
				</tr>
			</thead>
			<tbody>${rows}</tbody>
		</table>
		<div style="text-align:right;font-size:16px;color:#1a1a1a;font-weight:800;padding-top:8px;">
			Total: ${formatNaira(order.total)}
		</div>
	`;
}

function wrapEmail(bodyHtml) {
	return `
		<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;max-width:600px;margin:0 auto;background:#ffffff;padding:24px;color:#1a1a1a;">
			<div style="border-bottom:2px solid #e6a900;padding-bottom:12px;margin-bottom:20px;">
				<div style="font-family:Georgia,serif;font-size:22px;color:#b8760e;font-weight:700;">Ankara Fashion</div>
				<div style="font-size:12px;color:#8a7a5e;letter-spacing:0.05em;">PREMIUM NIGERIAN FASHION</div>
			</div>
			${bodyHtml}
			<div style="margin-top:32px;padding-top:16px;border-top:1px solid #f0e6d2;font-size:12px;color:#8a7a5e;line-height:1.6;">
				Thanks for shopping with Ankara Fashion.<br/>
				Questions? Reply to this email or reach us at <a href="mailto:${escapeHtml(process.env.BREVO_FROM_EMAIL || '')}" style="color:#b8760e;">${escapeHtml(process.env.BREVO_FROM_EMAIL || '')}</a>.
			</div>
		</div>
	`;
}

function shippedEmailHtml(order) {
	const driverName = process.env.DRIVER_NAME || 'Our Dispatch Rider';
	const driverPhone = process.env.DRIVER_PHONE || '';
	const driverBlock = driverPhone
		? `
		<div style="background:#fdf4e0;border-radius:12px;padding:16px;margin:20px 0;border-left:4px solid #e6a900;">
			<div style="font-size:12px;color:#6b4f18;text-transform:uppercase;letter-spacing:0.05em;font-weight:700;">Your delivery contact</div>
			<div style="font-size:18px;font-weight:800;color:#1a1a1a;margin-top:4px;">${escapeHtml(driverName)}</div>
			<div style="font-size:16px;font-weight:600;color:#b8760e;margin-top:2px;">${escapeHtml(driverPhone)}</div>
			<div style="font-size:13px;color:#6b5d3e;margin-top:8px;">
				Please stay close to your phone. The rider will call you before delivery.
			</div>
		</div>`
		: '';

	const body = `
		<h2 style="color:#1a1a1a;font-size:22px;margin:0 0 8px;">Your order is on the way! 🚚</h2>
		<p style="color:#4a3d1e;font-size:15px;line-height:1.6;margin:0 0 16px;">
			Hi <strong>${escapeHtml(order.full_name)}</strong>,
		</p>
		<p style="color:#4a3d1e;font-size:15px;line-height:1.6;margin:0 0 16px;">
			Great news — your order <strong>${escapeHtml(order.order_number)}</strong> has been shipped and is on its way to you.
			Please stay close to your phone — our rider will call you shortly before delivery.
		</p>
		${driverBlock}
		<div style="background:#faf7f2;border-radius:12px;padding:16px;margin:20px 0;">
			<div style="font-size:12px;color:#6b4f18;text-transform:uppercase;letter-spacing:0.05em;font-weight:700;margin-bottom:8px;">Shipping to</div>
			<div style="color:#1a1a1a;font-weight:600;">${escapeHtml(order.full_name)}</div>
			<div style="color:#6b5d3e;">${escapeHtml(order.address || '')}</div>
			<div style="color:#6b5d3e;">${escapeHtml(order.phone || '')}</div>
		</div>
		<div style="font-size:13px;color:#6b4f18;text-transform:uppercase;letter-spacing:0.05em;font-weight:700;margin-top:16px;">Order summary</div>
		${orderItemsTable(order)}
		<p style="color:#4a3d1e;font-size:15px;line-height:1.6;margin-top:20px;">
			If you have any questions about your delivery, simply reply to this email or contact us through WhatsApp.
		</p>
	`;
	return wrapEmail(body);
}

function shippedEmailText(order) {
	const driverPhone = process.env.DRIVER_PHONE || '';
	const driverName = process.env.DRIVER_NAME || 'Our Dispatch Rider';
	return [
		`Hi ${order.full_name},`,
		'',
		`Your order ${order.order_number} has been shipped and is on its way to you.`,
		'Please stay close to your phone — our rider will call you shortly before delivery.',
		'',
		driverPhone ? `Delivery contact: ${driverName} — ${driverPhone}` : '',
		'',
		`Shipping to: ${order.address || ''}`,
		`Order total: ${formatNaira(order.total)}`,
		'',
		'Thanks for shopping with Ankara Fashion.',
	]
		.filter(Boolean)
		.join('\n');
}

function deliveredEmailHtml(order) {
	const body = `
		<h2 style="color:#1a1a1a;font-size:22px;margin:0 0 8px;">Your order has been delivered ✅</h2>
		<p style="color:#4a3d1e;font-size:15px;line-height:1.6;margin:0 0 16px;">
			Hi <strong>${escapeHtml(order.full_name)}</strong>,
		</p>
		<p style="color:#4a3d1e;font-size:15px;line-height:1.6;margin:0 0 16px;">
			Your order <strong>${escapeHtml(order.order_number)}</strong> has been delivered. We hope you love your new pieces!
		</p>
		<div style="background:#e6f4ea;border-radius:12px;padding:16px;margin:20px 0;border-left:4px solid #1e6b3a;">
			<div style="font-size:15px;color:#1e6b3a;font-weight:700;">Thank you for patronizing Ankara Fashion.</div>
			<div style="font-size:13px;color:#4a3d1e;margin-top:6px;line-height:1.5;">
				We're glad to be part of your style journey. If there's anything else we can do for you — or a piece you'd like us to find — just reply to this email.
			</div>
		</div>
		<div style="font-size:13px;color:#6b4f18;text-transform:uppercase;letter-spacing:0.05em;font-weight:700;margin-top:16px;">Order summary</div>
		${orderItemsTable(order)}
		<p style="color:#4a3d1e;font-size:15px;line-height:1.6;margin-top:20px;">
			Loved your order? Share your look on Instagram and tag us — we'd be glad to feature it.
		</p>
	`;
	return wrapEmail(body);
}

function deliveredEmailText(order) {
	return [
		`Hi ${order.full_name},`,
		'',
		`Your order ${order.order_number} We are happy to confirm that your order has been successfully delivered.`,
		'Thank you for patronizing Ankara Fashion.',
		'',
		`Order total: ${formatNaira(order.total)}`,
		'',
		'If there is anything else we can do for you, reply to this email.',
	].join('\n');
}

/* ============ PUBLIC API ============ */

async function sendShippedEmail(order) {
	try {
		if (!order || !order.email) return { ok: false, reason: 'No email' };
		await sendEmail({
			to: { email: order.email, name: order.full_name },
			subject: `Your order ${order.order_number} Good news! Your order from Ankara Fashion is on the way.`,
			htmlContent: shippedEmailHtml(order),
			textContent: shippedEmailText(order),
			type: 'shipped',
		});
		return { ok: true };
	} catch (err) {
		console.error('Shipped email failed:', err.response?.data || err.message);
		return { ok: false, reason: err.message };
	}
}

async function sendDeliveredEmail(order) {
	try {
		if (!order || !order.email) return { ok: false, reason: 'No email' };
		await sendEmail({
			to: { email: order.email, name: order.full_name },
			subject: `Your order ${order.order_number} We are happy to confirm that your order has been successfully delivered.Thank you for your patience and understanding. If you experienced any delay, we sincerely apologize. We appreciate your support and look forward to serving you again.`,
			htmlContent: deliveredEmailHtml(order),
			textContent: deliveredEmailText(order),
			type: 'delivered',
		});
		return { ok: true };
	} catch (err) {
		console.error('Delivered email failed:', err.response?.data || err.message);
		return { ok: false, reason: err.message };
	}
}

function pickupReadyEmailHtml(order) {
	const address = process.env.PICKUP_ADDRESS || 'Our store';
	const hours = process.env.PICKUP_HOURS || '';
	const phone = process.env.PICKUP_PHONE || process.env.BREVO_FROM_EMAIL || '';

	const body = `
		<h2 style="color:#1a1a1a;font-size:22px;margin:0 0 8px;">Your order is ready for pickup 🎉</h2>
		<p style="color:#4a3d1e;font-size:15px;line-height:1.6;margin:0 0 16px;">
			Hi <strong>${escapeHtml(order.full_name)}</strong>,
		</p>
		<p style="color:#4a3d1e;font-size:15px;line-height:1.6;margin:0 0 16px;">
			Great news — your order <strong>${escapeHtml(order.order_number)}</strong> is ready for pickup at our store.
		</p>
		<div style="background:#e6f4ea;border-radius:12px;padding:16px;margin:20px 0;border-left:4px solid #1e6b3a;">
			<div style="font-size:12px;color:#6b4f18;text-transform:uppercase;letter-spacing:0.05em;font-weight:700;">Pickup location</div>
			<div style="font-size:16px;font-weight:800;color:#1a1a1a;margin-top:4px;">${escapeHtml(address)}</div>
			${hours ? `<div style="font-size:13px;color:#6b5d3e;margin-top:6px;">${escapeHtml(hours)}</div>` : ''}
			${phone ? `<div style="font-size:13px;color:#6b5d3e;margin-top:6px;">Call us: <strong>${escapeHtml(phone)}</strong></div>` : ''}
		</div>
		<div style="background:#faf7f2;border-radius:12px;padding:16px;margin:20px 0;">
			<div style="font-size:12px;color:#6b4f18;text-transform:uppercase;letter-spacing:0.05em;font-weight:700;margin-bottom:8px;">Your order</div>
			<div style="color:#1a1a1a;font-weight:600;">${escapeHtml(order.order_number)}</div>
			<div style="color:#6b5d3e;">Total: ${formatNaira(order.total)}</div>
		</div>
		<p style="color:#4a3d1e;font-size:15px;line-height:1.6;margin-top:20px;">
			Please bring this order number with you. If you have any questions, reply to this email or call us.
		</p>
	`;
	return wrapEmail(body);
}

function pickupReadyEmailText(order) {
	const address = process.env.PICKUP_ADDRESS || 'Our store';
	const hours = process.env.PICKUP_HOURS || '';
	const phone = process.env.PICKUP_PHONE || '';
	return [
		`Hi ${order.full_name},`,
		'',
		`Your order ${order.order_number} is ready for pickup!`,
		'',
		`Pickup location: ${address}`,
		hours ? `Hours: ${hours}` : '',
		phone ? `Call us: ${phone}` : '',
		'',
		'Please bring this order number with you.',
		'',
		'Thanks for shopping with Ankara Fashion.',
	]
		.filter(Boolean)
		.join('\n');
}

async function sendPickupReadyEmail(order) {
	try {
		if (!order || !order.email) return { ok: false, reason: 'No email' };
		await sendEmail({
			to: { email: order.email, name: order.full_name },
			subject: `Your order ${order.order_number} is ready for pickup — Ankara Fashion`,
			htmlContent: pickupReadyEmailHtml(order),
			textContent: pickupReadyEmailText(order),
			type: 'pickup_ready',
		});
		return { ok: true };
	} catch (err) {
		console.error('Pickup email failed:', err.response?.data || err.message);
		return { ok: false, reason: err.message };
	}
}
function orderConfirmedEmailHtml(order) {
	const items = Array.isArray(order.items) ? order.items : [];
	const rows = items
		.map((it) => {
			const qty = Number(it.qty || 0);
			const price = Number(it.price || 0);
			const subtotal = qty * price;
			const sizeLine = it.size
				? `<div style="font-size:12px;color:#8a7a5e;">Size: ${escapeHtml(it.size)}</div>`
				: '';
			return `
			<tr>
				<td style="padding:8px 0;border-bottom:1px solid #f0e6d2;">
					<strong style="color:#1a1a1a;">${escapeHtml(it.title || '')}</strong>
					${sizeLine}
				</td>
				<td style="padding:8px 0;border-bottom:1px solid #f0e6d2;text-align:center;color:#6b5d3e;">${qty}</td>
				<td style="padding:8px 0;border-bottom:1px solid #f0e6d2;text-align:right;color:#1a1a1a;font-weight:600;">${formatNaira(subtotal)}</td>
			</tr>`;
		})
		.join('');

	const productsTotal = items.reduce(
		(sum, it) => sum + Number(it.qty || 0) * Number(it.price || 0),
		0,
	);
	const deliveryFee = Number(order.delivery_fee || 0);

	const deliveryLine = order.is_pickup
		? `<div style="margin:20px 0;padding:12px 16px;background:#fdf4e0;border-left:4px solid #e6a900;border-radius:12px;">
				<div style="font-size:13px;font-weight:700;color:#6b4f18;text-transform:uppercase;letter-spacing:0.05em;">Pickup</div>
				<div style="font-size:14px;color:#1a1a1a;margin-top:4px;">We'll let you know when your order is ready to pick up.</div>
			</div>`
		: `<div style="margin:20px 0;padding:12px 16px;background:#faf7f2;border-radius:12px;">
				<div style="font-size:13px;font-weight:700;color:#6b4f18;text-transform:uppercase;letter-spacing:0.05em;">Delivery</div>
				<div style="font-size:14px;color:#1a1a1a;margin-top:4px;">${escapeHtml(order.address || '')}</div>
				<div style="font-size:13px;color:#6b5d3e;margin-top:2px;">${escapeHtml(order.delivery_zone_name || '')}</div>
			</div>`;

	const body = `
		<h2 style="color:#1a1a1a;font-size:22px;margin:0 0 8px;">Thank you for your order! 🎉</h2>
		<p style="color:#4a3d1e;font-size:15px;line-height:1.6;margin:0 0 16px;">
			Hi <strong>${escapeHtml(order.full_name)}</strong>,
		</p>
		<p style="color:#4a3d1e;font-size:15px;line-height:1.6;margin:0 0 16px;">
			We've received your payment for order <strong>${escapeHtml(order.order_number)}</strong>.
			Your order is now being prepared.
		</p>
		<div style="background:#e6f4ea;border-radius:12px;padding:16px;margin:20px 0;border-left:4px solid #1e6b3a;">
			<div style="font-size:14px;color:#1e6b3a;font-weight:700;">Payment confirmed: ${formatNaira(order.total)}</div>
			<div style="font-size:13px;color:#4a3d1e;margin-top:6px;">
				We'll send you an update as soon as your order ships.
			</div>
		</div>
		${deliveryLine}
		<div style="font-size:13px;color:#6b4f18;text-transform:uppercase;letter-spacing:0.05em;font-weight:700;margin-top:16px;">Your items</div>
		<table style="width:100%;border-collapse:collapse;margin:12px 0;">
			<thead>
				<tr style="border-bottom:2px solid #e6a900;">
					<th style="text-align:left;padding:8px 0;color:#6b4f18;font-size:12px;text-transform:uppercase;letter-spacing:0.05em;">Item</th>
					<th style="text-align:center;padding:8px 0;color:#6b4f18;font-size:12px;text-transform:uppercase;letter-spacing:0.05em;">Qty</th>
					<th style="text-align:right;padding:8px 0;color:#6b4f18;font-size:12px;text-transform:uppercase;letter-spacing:0.05em;">Subtotal</th>
				</tr>
			</thead>
			<tbody>${rows}</tbody>
		</table>
		<div style="border-top:1px solid #f0e6d2;padding-top:12px;margin-top:8px;">
			<div style="display:flex;justify-content:space-between;font-size:14px;color:#6b5d3e;margin-bottom:6px;">
				<span>Products:</span><span>${formatNaira(productsTotal)}</span>
			</div>
			<div style="display:flex;justify-content:space-between;font-size:14px;color:#6b5d3e;margin-bottom:6px;">
				<span>Delivery:</span><span>${formatNaira(deliveryFee)}</span>
			</div>
			<div style="display:flex;justify-content:space-between;font-size:16px;color:#1a1a1a;font-weight:800;padding-top:8px;border-top:1px solid #f0e6d2;">
				<span>Total paid:</span><span>${formatNaira(order.total)}</span>
			</div>
		</div>
		<p style="color:#4a3d1e;font-size:15px;line-height:1.6;margin-top:20px;">
			If you have any questions, just reply to this email.
		</p>
	`;

	return wrapEmail(body);
}

async function sendOrderConfirmationEmail(order) {
	for (let attempt = 0; attempt < 3; attempt++) {
		try {
			if (!order || !order.email) return { ok: false, reason: 'No email' };
			await sendEmail({
				to: { email: order.email, name: order.full_name },
				subject: `Order confirmed: ${order.order_number} — Ankara Fashion`,
				htmlContent: orderConfirmedEmailHtml(order),
				type: 'order_confirmed',
			});
			return { ok: true };
		} catch (err) {
			if (attempt === 2) {
				console.error(
					`Order confirmation email failed after 3 attempts for #${order.id}:`,
					err.message,
				);
				// Store in a failed_emails table for manual retry (optional)
				return { ok: false, reason: err.message };
			}
			await new Promise((r) => setTimeout(r, 3000 * (attempt + 1)));
		}
	}
}

module.exports = {
	sendEmail,
	sendShippedEmail,
	sendDeliveredEmail,
	sendPickupReadyEmail,
	sendOrderConfirmationEmail,
};

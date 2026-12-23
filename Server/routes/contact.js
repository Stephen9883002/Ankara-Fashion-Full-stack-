const express = require('express');
const axios = require('axios');
const pool = require('../db');

const router = express.Router();

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Simple in-memory throttle to prevent spam bursts per IP
const lastSubmission = new Map();
const THROTTLE_MS = 60 * 1000; // 1 minute

router.post('/', async (req, res) => {
	try {
		const name = String(req.body.name || '').trim();
		const email = String(req.body.email || '')
			.trim()
			.toLowerCase();
		const message = String(req.body.message || '').trim();
		const subject = String(req.body.subject || '').trim();

		if (!name || name.length < 2 || name.length > 100) {
			return res
				.status(400)
				.json({ error: 'Please enter your name (2–100 characters).' });
		}
		if (!EMAIL_PATTERN.test(email)) {
			return res
				.status(400)
				.json({ error: 'Please enter a valid email address.' });
		}
		if (!message || message.length < 10 || message.length > 2000) {
			return res
				.status(400)
				.json({ error: 'Please write a message (10–2000 characters).' });
		}
		if (subject.length > 120) {
			return res.status(400).json({ error: 'Subject is too long.' });
		}

		// Rate-limit per IP — 1 message per minute
		const ip = req.ip || req.connection?.remoteAddress || 'unknown';
		const now = Date.now();
		const last = lastSubmission.get(ip) || 0;
		if (now - last < THROTTLE_MS) {
			return res.status(429).json({
				error: 'You just sent a message. Please wait a minute and try again.',
			});
		}

		// Save to DB (optional but useful for records)
		let savedId = null;
		try {
			const saved = await pool.query(
				'INSERT INTO contact_messages (name, email, subject, message, ip_address) VALUES ($1,$2,$3,$4,$5) RETURNING id',
				[name, email, subject || null, message, ip],
			);
			savedId = saved.rows[0].id;
		} catch (dbError) {
			// contact_messages table may not exist yet — log + continue (email still sends)
			console.warn('Contact save skipped:', dbError.message);
		}

		// Prepare email to admin
		const adminEmail = process.env.BREVO_FROM_EMAIL;
		if (!process.env.BREVO_API_KEY || !adminEmail) {
			console.error('BREVO_API_KEY or BREVO_FROM_EMAIL not configured');
			return res.status(500).json({
				error: 'Server email not configured. Please try again later.',
			});
		}

		const adminHtml = `
			<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 600px; margin: 0 auto;">
				<h2 style="color: #1a1a1a; border-bottom: 2px solid #e6a900; padding-bottom: 8px;">
					New Contact Message
				</h2>
				<table style="width: 100%; margin-top: 20px; border-collapse: collapse;">
					<tr>
						<td style="padding: 8px 0; color: #6b5d3e; width: 120px;"><strong>From:</strong></td>
						<td style="padding: 8px 0; color: #1a1a1a;">${escapeHtml(name)} &lt;${escapeHtml(email)}&gt;</td>
					</tr>
					${
						subject
							? `
					<tr>
						<td style="padding: 8px 0; color: #6b5d3e;"><strong>Subject:</strong></td>
						<td style="padding: 8px 0; color: #1a1a1a;">${escapeHtml(subject)}</td>
					</tr>`
							: ''
					}
					<tr>
						<td style="padding: 8px 0; color: #6b5d3e; vertical-align: top;"><strong>Message:</strong></td>
						<td style="padding: 8px 0; color: #1a1a1a; white-space: pre-wrap;">${escapeHtml(message)}</td>
					</tr>
					${
						savedId
							? `
					<tr>
						<td style="padding: 8px 0; color: #6b5d3e;"><strong>Message ID:</strong></td>
						<td style="padding: 8px 0; color: #999;">#${savedId}</td>
					</tr>`
							: ''
					}
				</table>
				<p style="color: #6b5d3e; font-size: 13px; margin-top: 24px; border-top: 1px solid #f0e6d2; padding-top: 12px;">
					Sent from the Ankara Fashion contact form.
				</p>
			</div>
		`;

		const adminText = `
New Contact Message

From: ${name} <${email}>
${subject ? `Subject: ${subject}\n` : ''}Message:
${message}

${savedId ? `Message ID: #${savedId}` : ''}
		`.trim();

		// Send admin notification via Brevo
		await axios.post(
			'https://api.brevo.com/v3/smtp/email',
			{
				sender: {
					email: adminEmail,
					name: process.env.BREVO_FROM_NAME || 'Ankara Fashion',
				},
				to: [{ email: adminEmail, name: 'Ankara Fashion' }],
				replyTo: { email: email, name: name },
				subject: `New contact: ${name}${subject ? ' — ' + subject : ''}`,
				htmlContent: adminHtml,
				textContent: adminText,
				type: 'contact',
			},
			{
				headers: {
					'api-key': process.env.BREVO_API_KEY,
					'Content-Type': 'application/json',
				},
			},
		);

		// Auto-reply to customer
		const customerHtml = `
			<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 600px; margin: 0 auto;">
				<h2 style="color: #1a1a1a;">Thanks for reaching out, ${escapeHtml(name)}!</h2>
				<p style="color: #4a3d1e; line-height: 1.6;">
					We've received your message and our team will get back to you within 24 hours.
				</p>
				<p style="color: #4a3d1e; line-height: 1.6;">Here's what you sent us:</p>
				<blockquote style="border-left: 3px solid #e6a900; padding-left: 14px; color: #6b5d3e; margin: 16px 0; white-space: pre-wrap;">
					${escapeHtml(message)}
				</blockquote>
				<p style="color: #4a3d1e; line-height: 1.6;">
					If you have any urgent questions, just reply to this email.
				</p>
				<p style="color: #1a1a1a; font-weight: 700; margin-top: 24px;">
					— The Ankara Fashion Team
				</p>
				<p style="color: #8a7a5e; font-size: 12px; margin-top: 24px; border-top: 1px solid #f0e6d2; padding-top: 12px;">
					This is an automated response. Please don't reply to this address with payment info.
				</p>
			</div>
		`;

		await axios.post(
			'https://api.brevo.com/v3/smtp/email',
			{
				sender: {
					email: adminEmail,
					name: process.env.BREVO_FROM_NAME || 'Ankara Fashion',
				},
				to: [{ email: email, name: name }],
				subject: 'We received your message — Ankara Fashion',
				htmlContent: customerHtml,
			},
			{
				headers: {
					'api-key': process.env.BREVO_API_KEY,
					'Content-Type': 'application/json',
				},
			},
		);

		lastSubmission.set(ip, now);

		res.status(200).json({
			ok: true,
			message: "We'll get back to you shortly.",
		});
	} catch (error) {
		console.error('Contact error:', error.response?.data || error.message);
		if (error.response?.data?.code === 'unauthorized') {
			return res.status(500).json({
				error: 'Email service authentication failed. Please try again later.',
			});
		}
		res.status(500).json({
			error: 'Could not send your message. Please try again later.',
		});
	}
});

function escapeHtml(text) {
	return String(text)
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#039;');
}

module.exports = router;

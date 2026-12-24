const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const pool = require('../db');
const { passwordLimiter } = require('../rateLimiters');
const { validatePasswordRules } = require('../lib/passwordRules');

const router = express.Router();

const RESET_EXPIRY_MIN = 30;

router.post('/forgot', passwordLimiter, async (req, res) => {
	try {
		const email = String(req.body.email || '')
			.trim()
			.toLowerCase();
		if (!email) return res.status(400).json({ error: 'Email is required.' });

		// Always respond 200 — don't reveal whether the email exists
		const userRes = await pool.query(
			'SELECT id, full_name FROM users WHERE email = $1',
			[email],
		);

		if (userRes.rows.length === 0) {
			// Simulate delay to match valid-email response time
			await new Promise((r) => setTimeout(r, 300));
			return res.json({
				ok: true,
				message: 'If that email exists, a reset link has been sent.',
			});
		}

		const user = userRes.rows[0];
		const token = crypto.randomBytes(32).toString('hex');
		const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
		const expiresAt = new Date(Date.now() + RESET_EXPIRY_MIN * 60 * 1000);

		await pool.query(
			'INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES ($1, $2, $3)',
			[user.id, tokenHash, expiresAt],
		);

		const resetUrl = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/reset-password?token=${token}`;

		const mailer = require('../mailer');
		await mailer.sendEmail({
			to: { email, name: user.full_name },
			subject: 'Reset your Ankara Fashion password',
			htmlContent: `
                <h2>Reset your password</h2>
                <p>Hi ${user.full_name},</p>
                <p>We received a request to reset your password. Click the link below to choose a new one:</p>
                <p><a href="${resetUrl}" style="background:#e6a900;color:#1a1a1a;padding:12px 24px;border-radius:999px;text-decoration:none;font-weight:700;">Reset Password</a></p>
                <p style="color:#666;font-size:13px;">This link expires in ${RESET_EXPIRY_MIN} minutes. If you didn't request this, ignore this email — your password stays the same.</p>
            `,
			type: 'password_reset',
		});

		res.json({
			ok: true,
			message: 'If that email exists, a reset link has been sent.',
		});
	} catch (e) {
		console.error('[password-reset] forgot error:', e.message);
		res.status(500).json({ error: 'Something went wrong.' });
	}
});

router.post('/reset', passwordLimiter, async (req, res) => {
	try {
		const token = String(req.body.token || '').trim();
		const newPassword = String(req.body.newPassword || '');

		if (!token || !newPassword) {
			return res
				.status(400)
				.json({ error: 'Token and new password are required.' });
		}

		const passwordError = validatePasswordRules(newPassword);
		if (passwordError) return res.status(400).json({ error: passwordError });

		const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

		const resetRes = await pool.query(
			`SELECT pr.*, u.email, u.full_name
             FROM password_resets pr
             JOIN users u ON u.id = pr.user_id
             WHERE pr.token_hash = $1
               AND pr.used_at IS NULL
               AND pr.expires_at > now()
             ORDER BY pr.id DESC
             LIMIT 1`,
			[tokenHash],
		);

		if (resetRes.rows.length === 0) {
			return res
				.status(400)
				.json({ error: 'This reset link is invalid or has expired.' });
		}

		const reset = resetRes.rows[0];
		const newHash = await bcrypt.hash(newPassword, 10);

		const client = await pool.connect();
		try {
			await client.query('BEGIN');
			await client.query(
				'UPDATE users SET password_hash = $1, password_changed_at = now() WHERE id = $2',
				[newHash, reset.user_id],
			);
			await client.query(
				'UPDATE password_resets SET used_at = now() WHERE id = $1',
				[reset.id],
			);
			await client.query('COMMIT');
		} catch (txErr) {
			await client.query('ROLLBACK').catch(() => {});
			throw txErr;
		} finally {
			client.release();
		}

		res.json({
			ok: true,
			message: 'Password has been reset. You can now log in.',
		});
	} catch (e) {
		console.error('[password-reset] reset error:', e.message);
		res.status(500).json({ error: 'Something went wrong.' });
	}
});

module.exports = router;

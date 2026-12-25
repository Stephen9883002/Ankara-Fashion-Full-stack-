import { useState } from 'react';
import { API_URL } from '../../config';
import './contact-section.css';

const SOCIAL_LINKS = [
	{
		name: 'LinkedIn',
		url: 'https://www.linkedin.com/in/stephen-geoffrey-07ab74378?utm_source=share_via&utm_content=profile&utm_medium=member_ios',
		icon: (
			<svg viewBox="0 0 24 24" fill="currentColor" width="20" height="20">
				<path d="M20.45 20.45h-3.55v-5.57c0-1.33-.03-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.36V9h3.41v1.56h.05c.47-.9 1.63-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.45v6.29zM5.34 7.43a2.06 2.06 0 1 1 0-4.12 2.06 2.06 0 0 1 0 4.12zM7.12 20.45H3.55V9h3.57v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.72v20.56C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.72V1.72C24 .77 23.2 0 22.22 0z" />
			</svg>
		),
	},
	{
		name: 'TikTok',
		url: 'https://www.tiktok.com/@je.ricks6?_r=1&_t=ZS-9Ar59QrkueH',
		icon: (
			<svg viewBox="0 0 24 24" fill="currentColor" width="20" height="20">
				<path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5.8 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1.84-.1z" />
			</svg>
		),
	},
	{
		name: 'Instagram',
		url: 'https://www.instagram.com/jericksyt_dev?mdxt=N3Fwa3d0cWJmeW05&utm_source=qr',
		icon: (
			<svg viewBox="0 0 24 24" fill="currentColor" width="20" height="20">
				<path d="M12 2.16c3.2 0 3.58.01 4.85.07 3.25.15 4.77 1.69 4.92 4.92.06 1.27.07 1.65.07 4.85s-.01 3.58-.07 4.85c-.15 3.23-1.66 4.77-4.92 4.92-1.27.06-1.64.07-4.85.07s-3.58-.01-4.85-.07c-3.26-.15-4.77-1.7-4.92-4.92-.06-1.27-.07-1.64-.07-4.85s.01-3.58.07-4.85C2.38 3.92 3.9 2.38 7.15 2.23 8.42 2.17 8.8 2.16 12 2.16zM12 0C8.74 0 8.33.01 7.05.07 2.7.27.27 2.69.07 7.05.01 8.33 0 8.74 0 12s.01 3.67.07 4.95c.2 4.36 2.62 6.78 6.98 6.98 1.28.06 1.69.07 4.95.07s3.67-.01 4.95-.07c4.35-.2 6.78-2.62 6.98-6.98.06-1.28.07-1.69.07-4.95s-.01-3.67-.07-4.95C23.73 2.7 21.3.27 16.95.07 15.67.01 15.26 0 12 0zm0 5.84a6.16 6.16 0 1 0 0 12.32 6.16 6.16 0 0 0 0-12.32zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.41-10.85a1.44 1.44 0 1 1 0 2.88 1.44 1.44 0 0 1 0-2.88z" />
			</svg>
		),
	},
	{
		name: 'Facebook',
		url: 'https://www.facebook.com/share/1A8PfBBQWX/?mibextid=wwXIfr',
		icon: (
			<svg viewBox="0 0 24 24" fill="currentColor" width="20" height="20">
				<path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
			</svg>
		),
	},
];

const CONTACT_INFO = {
	email: 'geoffreystephen988@gmail.com',
	phone: '+234 7019518494',
	location: 'Lagos, Nigeria',
};

const FAQ_SCHEMA = {
	'@context': 'https://schema.org',
	'@type': 'FAQPage',
	mainEntity: [
		{
			'@type': 'Question',
			name: 'How long does delivery take in Lagos?',
			acceptedAnswer: {
				'@type': 'Answer',
				text: 'Lagos Island and Mainland Near — 1–2 business days. Mainland Far — 2–3 business days. Outside Lagos — 3–5 business days.',
			},
		},
		{
			'@type': 'Question',
			name: 'Can I pay on delivery?',
			acceptedAnswer: {
				'@type': 'Answer',
				text: 'Yes. Pay on Delivery is available after 3 successful orders. You can also pay with Paystack or OPay.',
			},
		},
		{
			'@type': 'Question',
			name: 'Do you deliver outside Lagos?',
			acceptedAnswer: {
				'@type': 'Answer',
				text: 'No at the moment we do not deliver outside lagos state but very soon  we will.',
			},
		},
		{
			'@type': 'Question',
			name: 'What are your delivery fees?',
			acceptedAnswer: {
				'@type': 'Answer',
				text: 'Lagos Island ₦3,000. Lagos Mainland (Near) ₦3,500. Lagos Mainland (Far) ₦4,500. Outside Lagos ₦7,000. Pickup at Store is free.',
			},
		},
		{
			'@type': 'Question',
			name: 'Can I pick up my order in person?',
			acceptedAnswer: {
				'@type': 'Answer',
				text: 'Yes. Choose "Pickup at Store" at checkout for free pickup at our Lagos store.',
			},
		},
	],
};

function ContactSection() {
	const [name, setName] = useState('');
	const [email, setEmail] = useState('');
	const [subject, setSubject] = useState('');
	const [message, setMessage] = useState('');
	const [isSending, setIsSending] = useState(false);
	const [alert, setAlert] = useState({ type: '', text: '' });

	async function handleSubmit(e) {
		e.preventDefault();
		setAlert({ type: '', text: '' });

		const trimName = name.trim();
		const trimEmail = email.trim().toLowerCase();
		const trimSubject = subject.trim();
		const trimMessage = message.trim();

		if (!trimName || trimName.length < 2) {
			setAlert({
				type: 'error',
				text: 'Please enter your name (at least 2 characters).',
			});
			return;
		}
		if (!trimEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimEmail)) {
			setAlert({ type: 'error', text: 'Please enter a valid email address.' });
			return;
		}
		if (!trimMessage || trimMessage.length < 10) {
			setAlert({
				type: 'error',
				text: 'Please write a message (at least 10 characters).',
			});
			return;
		}

		setIsSending(true);

		try {
			const res = await fetch(`${API_URL}/api/contact`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					name: trimName,
					email: trimEmail,
					subject: trimSubject,
					message: trimMessage,
				}),
			});

			const data = await res.json();

			if (!res.ok) {
				setAlert({
					type: 'error',
					text: data.error || 'Could not send your message. Please try again.',
				});
				return;
			}

			setAlert({
				type: 'success',
				text: "Message sent! We'll get back to you shortly.",
			});
			setName('');
			setEmail('');
			setSubject('');
			setMessage('');
		} catch (err) {
			console.error('Contact form error:', err);
			setAlert({
				type: 'error',
				text: 'Could not reach the server. Please try again.',
			});
		} finally {
			setIsSending(false);
		}
	}

	return (
		<section className="cs-section" id="contact">
			<script
				type="application/ld+json"
				dangerouslySetInnerHTML={{ __html: JSON.stringify(FAQ_SCHEMA) }}
			/>
			<div className="cs-shell">
				<div className="cs-header">
					<h2 className="cs-title">Contact Us</h2>
					<p className="cs-subtitle">
						Have a question, custom order or partnership idea? We'd love to hear
						from you.
					</p>
				</div>

				<div className="cs-card">
					{/* Left — message */}
					<div className="cs-form-side">
						<label className="cs-label" htmlFor="cs-message">
							Your message
						</label>
						<textarea
							id="cs-message"
							className="cs-textarea"
							placeholder="Tell us what you have in mind..."
							value={message}
							onChange={(e) => setMessage(e.target.value)}
							rows={10}
							maxLength={2000}
							required
						/>
						<span className="cs-hint">
							Replies within 24 hours — we appreciate your patience.
						</span>
					</div>

					{/* Right — contact info + subject + submit */}
					<div className="cs-info-side">
						<div className="cs-field">
							<label className="cs-label" htmlFor="cs-name">
								Your name
							</label>
							<input
								id="cs-name"
								className="cs-input"
								type="text"
								placeholder="Full name"
								value={name}
								onChange={(e) => setName(e.target.value)}
								maxLength={100}
								required
							/>
						</div>

						<div className="cs-field">
							<label className="cs-label" htmlFor="cs-email">
								Email
							</label>
							<input
								id="cs-email"
								className="cs-input"
								type="email"
								placeholder="you@example.com"
								value={email}
								onChange={(e) => setEmail(e.target.value)}
								required
							/>
						</div>

						<div className="cs-field">
							<label className="cs-label" htmlFor="cs-subject">
								The Subject <span className="cs-optional">Optional</span>
							</label>
							<input
								id="cs-subject"
								className="cs-input"
								type="text"
								placeholder="What is this about?"
								value={subject}
								onChange={(e) => setSubject(e.target.value)}
								maxLength={120}
							/>
						</div>

						{alert.text && (
							<div className={`cs-alert cs-alert-${alert.type}`} role="alert">
								{alert.text}
							</div>
						)}

						<button
							type="submit"
							className="cs-submit"
							disabled={isSending}
							onClick={handleSubmit}
						>
							{isSending ? 'Sending...' : 'Send message'}
							{!isSending && (
								<span className="cs-arrow" aria-hidden="true">
									→
								</span>
							)}
						</button>
					</div>
				</div>

				{/* Social + contact info strip */}
				<div className="cs-info-strip">
					<div className="cs-info-item">
						<span className="cs-info-icon" aria-hidden="true">
							<svg
								viewBox="0 0 24 24"
								width="18"
								height="18"
								fill="currentColor"
							>
								<path d="M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4l-8 5-8-5V6l8 5 8-5v2z" />
							</svg>
						</span>
						<div>
							<div className="cs-info-label">EMAIL</div>
							<a
								className="cs-info-value"
								href={`mailto:${CONTACT_INFO.email}`}
							>
								{CONTACT_INFO.email}
							</a>
						</div>
					</div>

					<div className="cs-info-item">
						<span className="cs-info-icon" aria-hidden="true">
							<svg
								viewBox="0 0 24 24"
								width="18"
								height="18"
								fill="currentColor"
							>
								<path d="M6.62 10.79c1.44 2.83 3.76 5.15 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z" />
							</svg>
						</span>
						<div>
							<div className="cs-info-label">PHONE</div>
							<a
								className="cs-info-value"
								href={`tel:${CONTACT_INFO.phone.replace(/\s/g, '')}`}
							>
								{CONTACT_INFO.phone}
							</a>
						</div>
					</div>

					<div className="cs-info-item">
						<span className="cs-info-icon" aria-hidden="true">
							<svg
								viewBox="0 0 24 24"
								width="18"
								height="18"
								fill="currentColor"
							>
								<path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 0 1 0-5 2.5 2.5 0 0 1 0 5z" />
							</svg>
						</span>
						<div>
							<div className="cs-info-label">LOCATION</div>
							<div className="cs-info-value">{CONTACT_INFO.location}</div>
						</div>
					</div>
				</div>

				{/* Social links */}
				<div className="cs-socials">
					{SOCIAL_LINKS.map((s) => (
						<a
							key={s.name}
							href={s.url || '#'}
							target={s.url ? '_blank' : undefined}
							rel={s.url ? 'noopener noreferrer' : undefined}
							className="cs-social"
							aria-label={s.name}
							onClick={(e) => {
								if (!s.url) e.preventDefault();
							}}
						>
							<span className="cs-social-icon">{s.icon}</span>
							<span className="cs-social-name">{s.name}</span>
							<span className="cs-social-arrow" aria-hidden="true">
								↗
							</span>
						</a>
					))}
				</div>
			</div>
		</section>
	);
}

export default ContactSection;

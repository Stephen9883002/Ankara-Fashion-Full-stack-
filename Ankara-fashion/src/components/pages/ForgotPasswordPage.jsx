import { useState } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../layout/Navbar';
import { API_URL } from '../../config';
import './password-reset.css';

function ForgotPasswordPage() {
	const [email, setEmail] = useState('');
	const [isSending, setIsSending] = useState(false);
	const [submitted, setSubmitted] = useState(false);
	const [error, setError] = useState('');

	async function handleSubmit(e) {
		e.preventDefault();
		const trimmed = email.trim().toLowerCase();
		if (!trimmed) {
			setError('Please enter your email address.');
			return;
		}

		setError('');
		setIsSending(true);

		try {
			const res = await fetch(`${API_URL}/auth/forgot`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ email: trimmed }),
			});
			const data = await res.json();

			if (!res.ok) {
				setError(data.error || 'Could not send reset link. Please try again.');
				return;
			}

			setSubmitted(true);
		} catch (err) {
			console.error(err);
			setError('Could not reach the server. Please try again.');
		} finally {
			setIsSending(false);
		}
	}

	return (
		<>
			<Navbar
				onSearch={() => {}}
				cartItems={[]}
				onToggleCart={() => {}}
				onSetAuthView={() => {}}
				onOpenTrackOrder={() => {}}
				currentUser={null}
				onLogout={() => {}}
				onOpenMyOrders={() => {}}
			/>
			<div className="pr-shell">
				<div className="pr-card">
					<h1 className="pr-title">Forgot Password?</h1>
					<p className="pr-subtitle">
						Enter your email address and we'll send you a link to reset your
						password.
					</p>

					{submitted ? (
						<div className="pr-success">
							<strong>Check your inbox</strong>
							<p>
								If an account exists for <strong>{email}</strong>, a password
								reset link has been sent to your email.
							</p>
							<p>
								The link expires in 30 minutes. If you don't see the email,
								check your spam folder.
							</p>
							<Link to="/" className="pr-btn pr-btn-primary">
								Back to Home
							</Link>
						</div>
					) : (
						<form onSubmit={handleSubmit} className="pr-form">
							<label htmlFor="fp-email" className="pr-label">
								Email
							</label>
							<input
								id="fp-email"
								type="email"
								className="pr-input"
								placeholder="you@example.com"
								value={email}
								onChange={(e) => setEmail(e.target.value)}
								required
								autoComplete="email"
							/>

							{error && (
								<div className="pr-error" role="alert">
									{error}
								</div>
							)}

							<button
								type="submit"
								className="pr-btn pr-btn-primary"
								disabled={isSending}
							>
								{isSending ? 'Sending...' : 'Send Reset Link'}
							</button>

							<p className="pr-hint">
								Remembered your password?{' '}
								<Link to="/login" className="pr-link">
									Log in
								</Link>
							</p>
						</form>
					)}
				</div>
			</div>
		</>
	);
}

export default ForgotPasswordPage;

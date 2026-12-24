import { useState } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import Navbar from '../layout/Navbar';
import { API_URL } from '../../config';
import {
	getPasswordStrength,
	MIN_PASSWORD_LENGTH,
} from '../../utills/passwordStrength';
import './password-reset.css';

function ResetPasswordPage() {
	const [searchParams] = useSearchParams();
	const navigate = useNavigate();
	const token = searchParams.get('token') || '';

	const [password, setPassword] = useState('');
	const [confirm, setConfirm] = useState('');
	const [showPassword, setShowPassword] = useState(false);
	const [isSending, setIsSending] = useState(false);
	const [error, setError] = useState('');
	const [success, setSuccess] = useState(false);

	const strength = getPasswordStrength(password);

	async function handleSubmit(e) {
		e.preventDefault();

		if (!token) {
			setError('Invalid reset link. Please request a new one.');
			return;
		}
		if (!password || password.length < MIN_PASSWORD_LENGTH) {
			setError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
			return;
		}
		if (password !== confirm) {
			setError('Passwords do not match.');
			return;
		}
		if (strength.level < 3) {
			setError('Please choose a stronger password.');
			return;
		}

		setError('');
		setIsSending(true);

		try {
			const res = await fetch(`${API_URL}/auth/reset`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ token, newPassword: password }),
			});
			const data = await res.json();

			if (!res.ok) {
				setError(data.error || 'Could not reset password. Please try again.');
				return;
			}

			setSuccess(true);
			setTimeout(() => navigate('/login'), 2500);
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
					<h1 className="pr-title">Reset Your Password</h1>
					<p className="pr-subtitle">Choose a new password for your account.</p>

					{success ? (
						<div className="pr-success">
							<strong>Password reset successful!</strong>
							<p>You can now log in with your new password.</p>
							<p>Redirecting to login…</p>
							<Link to="/login" className="pr-btn pr-btn-primary">
								Go to Login
							</Link>
						</div>
					) : (
						<form onSubmit={handleSubmit} className="pr-form">
							<label htmlFor="rp-password" className="pr-label">
								New Password
							</label>
							<div className="pr-password-wrap">
								<input
									id="rp-password"
									type={showPassword ? 'text' : 'password'}
									className="pr-input"
									placeholder="Choose a new password"
									value={password}
									onChange={(e) => setPassword(e.target.value)}
									required
									autoComplete="new-password"
								/>
								<button
									type="button"
									className="pr-eye"
									onClick={() => setShowPassword(!showPassword)}
									aria-label={showPassword ? 'Hide password' : 'Show password'}
								>
									{showPassword ? '👁' : '👁'}
								</button>
							</div>

							{password && (
								<div className="pr-strength">
									<div className="pr-strength-bar">
										{[1, 2, 3, 4, 5].map((seg) => (
											<span
												key={seg}
												className={`pr-strength-seg ${
													strength.level >= seg
														? 'active lvl-' + strength.level
														: ''
												}`}
											/>
										))}
									</div>
									<small>{strength.label}</small>
								</div>
							)}

							<label htmlFor="rp-confirm" className="pr-label">
								Confirm Password
							</label>
							<input
								id="rp-confirm"
								type={showPassword ? 'text' : 'password'}
								className="pr-input"
								placeholder="Repeat your new password"
								value={confirm}
								onChange={(e) => setConfirm(e.target.value)}
								required
								autoComplete="new-password"
							/>

							{confirm && confirm !== password && (
								<small className="pr-field-error">
									Passwords do not match.
								</small>
							)}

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
								{isSending ? 'Resetting...' : 'Reset Password'}
							</button>

							<p className="pr-hint">
								<Link to="/forgot-password" className="pr-link">
									Request a new link
								</Link>
							</p>
						</form>
					)}
				</div>
			</div>
		</>
	);
}

export default ResetPasswordPage;

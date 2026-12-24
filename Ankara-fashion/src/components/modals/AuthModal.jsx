import './auth-modal.css';
import { useState } from 'react';
import PasswordField from './PasswordField';
import {
	MIN_PASSWORD_LENGTH,
	getPasswordStrength,
} from '../../utills/passwordStrength';
import { API_URL } from '../../config';

function AuthModal(props) {
	const [signupName, setSignupName] = useState('');
	const [signupEmail, setSignupEmail] = useState('');
	const [signupPassword, setSignupPassword] = useState('');
	const [signupConfirm, setSignupConfirm] = useState('');
	const [loginEmail, setLoginEmail] = useState('');
	const [loginPassword, setLoginPassword] = useState('');
	const [rememberMe, setRememberMe] = useState(false);
	const [authError, setAuthError] = useState('');
	const [authNotice, setAuthNotice] = useState('');
	const [isSubmitting, setIsSubmitting] = useState(false);

	const strength = getPasswordStrength(signupPassword);

	function resetForms() {
		setSignupName('');
		setSignupEmail('');
		setSignupPassword('');
		setSignupConfirm('');
		setLoginEmail('');
		setLoginPassword('');
		setAuthError('');
		setAuthNotice('');
	}

	function closeModal() {
		resetForms();
		props.onSetAuthView(null);
	}

	function switchView(view) {
		setAuthError('');
		setAuthNotice('');
		props.onSetAuthView(view);
	}

	async function handleSignup(e) {
		e.preventDefault();
		setAuthError('');

		const fullName = signupName.trim();
		const email = signupEmail.trim().toLowerCase();

		if (!fullName || !email || !signupPassword || !signupConfirm) {
			setAuthError('Please fill in every field.');
			return;
		}
		if (signupPassword.length < MIN_PASSWORD_LENGTH) {
			setAuthError(
				`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`,
			);
			return;
		}
		if (strength.level < 3) {
			setAuthError(
				'Please choose a stronger password. Mix upper and lower case letters, numbers or symbols.',
			);
			return;
		}
		if (signupPassword !== signupConfirm) {
			setAuthError('Passwords do not match.');
			return;
		}

		setIsSubmitting(true);
		try {
			const response = await fetch(`${API_URL}/register`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ fullName, email, password: signupPassword }),
			});
			const data = await response.json();
			if (!response.ok) {
				setAuthError(data.error || 'Something went wrong. Please try again.');
				return;
			}
			setLoginEmail(email);
			setSignupName('');
			setSignupEmail('');
			setSignupPassword('');
			setSignupConfirm('');
			setAuthNotice('Account created! Please log in.');
			props.onSetAuthView('login');
		} catch (error) {
			console.error('Signup error:', error);
			setAuthError('Could not reach the server. Please try again.');
		} finally {
			setIsSubmitting(false);
		}
	}

	async function handleLogin(e) {
		e.preventDefault();
		setAuthError('');
		setAuthNotice('');

		const email = loginEmail.trim().toLowerCase();
		if (!email || !loginPassword) {
			setAuthError('Please enter both email and password.');
			return;
		}

		setIsSubmitting(true);
		try {
			const response = await fetch(`${API_URL}/login`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ email, password: loginPassword, rememberMe }),
			});
			const data = await response.json();
			if (!response.ok) {
				setAuthError(data.error || 'Invalid email or password.');
				return;
			}
			props.onLoginSuccess(data.user, data.token, rememberMe);
			closeModal();
		} catch (error) {
			console.error('Login error:', error);
			setAuthError('Could not reach the server. Please try again.');
		} finally {
			setIsSubmitting(false);
		}
	}

	return (
		<div
			className={`am-overlay ${props.authView ? 'am-open' : ''}`}
			onClick={(e) => {
				if (e.target === e.currentTarget) closeModal();
			}}
		>
			<div className="am-card" role="dialog" aria-modal="true">
				{/* LEFT — Sidebar with image (Desktop) */}
				<aside
					className="am-side"
					style={{
						backgroundImage: 'url(/image/local%201%20(4).jpeg)',
					}}
				>
					<div className="am-side-overlay" />
					<div className="am-side-content">
						<span className="am-side-pill">Ankara Fashion</span>
						<div className="am-side-brand">Ankara</div>
						<div className="am-side-tagline">Fashion that speaks for you.</div>
						<div className="am-side-sub">
							Premium Nigerian fashion — dresses, menswear, jewelry, bags,
							watches, and Ankara fabrics.
						</div>
					</div>
				</aside>

				{/* RIGHT — Form panel */}
				<div className="am-form">
					<div className="am-topbar">
						<span className="am-mobile-brand">Ankara Fashion</span>
						<button
							type="button"
							className="am-close-btn"
							aria-label="Close"
							onClick={closeModal}
						>
							&times;
						</button>
					</div>

					<div className="am-segmented" role="tablist">
						<button
							type="button"
							role="tab"
							aria-selected={props.authView === 'login'}
							className={`am-seg-btn ${props.authView === 'login' ? 'active' : ''}`}
							onClick={() => switchView('login')}
						>
							Log In
						</button>
						<button
							type="button"
							role="tab"
							aria-selected={props.authView !== 'login'}
							className={`am-seg-btn ${props.authView !== 'login' ? 'active' : ''}`}
							onClick={() => switchView('signup')}
						>
							Sign Up
						</button>
					</div>

					{authError && (
						<div className="am-error" role="alert">
							{authError}
						</div>
					)}
					{authNotice && <div className="am-notice">{authNotice}</div>}

					{/* ===== SIGNUP ===== */}
					{props.authView !== 'login' && (
						<div className="am-panel">
							<h2 className="am-title">Create Your Account</h2>
							<p className="am-subtitle">Join Ankara Fashion today</p>

							<form className="am-form-group" onSubmit={handleSignup}>
								<div className="am-field">
									<label className="am-label">Full Name</label>
									<input
										type="text"
										className="am-input"
										placeholder="Your full name"
										autoComplete="name"
										value={signupName}
										onChange={(e) => setSignupName(e.target.value)}
										required
									/>
								</div>

								<div className="am-field">
									<label className="am-label">Email</label>
									<input
										type="email"
										className="am-input"
										placeholder="you@example.com"
										autoComplete="email"
										value={signupEmail}
										onChange={(e) => setSignupEmail(e.target.value)}
										required
									/>
								</div>

								<div className="am-field">
									<label className="am-label">Password</label>
									<PasswordField
										id="signupPassword"
										placeholder="Create a password"
										autoComplete="new-password"
										value={signupPassword}
										onChange={setSignupPassword}
									/>

									{signupPassword && (
										<div className="am-strength">
											<div className="am-strength-bar">
												{[1, 2, 3, 4, 5].map((seg) => (
													<span
														key={seg}
														className={`am-strength-seg ${
															strength.level >= seg
																? 'active lvl-' + strength.level
																: ''
														}`}
													/>
												))}
											</div>
											<small className="am-strength-label">
												{strength.label}
											</small>
										</div>
									)}

									<small className="am-hint">
										At least {MIN_PASSWORD_LENGTH} characters. Not 123456 😂
									</small>
								</div>

								<div className="am-field">
									<label className="am-label">Confirm Password</label>
									<PasswordField
										id="signupConfirmPassword"
										placeholder="Repeat password"
										autoComplete="new-password"
										value={signupConfirm}
										onChange={setSignupConfirm}
									/>

									{signupConfirm && signupConfirm !== signupPassword && (
										<small className="am-field-error">
											Passwords do not match.
										</small>
									)}
								</div>

								<button
									type="submit"
									className="am-submit"
									disabled={isSubmitting}
								>
									{isSubmitting ? 'Creating account...' : 'Create Account'}
								</button>
							</form>

							<p className="am-switch">
								Already have an account?{' '}
								<button
									type="button"
									className="am-link"
									onClick={() => switchView('login')}
								>
									Log In
								</button>
							</p>
						</div>
					)}

					{/* ===== LOGIN ===== */}
					{props.authView === 'login' && (
						<div className="am-panel">
							<h2 className="am-title">Welcome Back</h2>
							<p className="am-subtitle">Sign in to your account</p>

							<form className="am-form-group" onSubmit={handleLogin}>
								<div className="am-field">
									<label className="am-label">Email</label>
									<input
										type="email"
										className="am-input"
										placeholder="you@example.com"
										autoComplete="email"
										value={loginEmail}
										onChange={(e) => setLoginEmail(e.target.value)}
										required
									/>
								</div>

								<div className="am-field">
									<label className="am-label">Password</label>
									<PasswordField
										id="loginPassword"
										placeholder="Your password"
										autoComplete="current-password"
										value={loginPassword}
										onChange={setLoginPassword}
									/>
								</div>

								<label className="am-checkbox">
									<input
										type="checkbox"
										checked={rememberMe}
										onChange={(e) => setRememberMe(e.target.checked)}
									/>
									<span>Remember me</span>
								</label>
								<div style={{ textAlign: 'right', marginTop: '-4px' }}>
									<a
										href="/forgot-password"
										style={{
											fontSize: '0.78rem',
											color: '#b8760e',
											textDecoration: 'underline',
											fontWeight: 600,
										}}
									>
										Forgot password?
									</a>
								</div>

								<button
									type="submit"
									className="am-submit"
									disabled={isSubmitting}
								>
									{isSubmitting ? 'Signing in...' : 'Sign In'}
								</button>
							</form>

							<p className="am-switch">
								Don&apos;t have an account?{' '}
								<button
									type="button"
									className="am-link"
									onClick={() => switchView('signup')}
								>
									Sign Up
								</button>
							</p>
						</div>
					)}
				</div>
			</div>
		</div>
	);
}

export default AuthModal;

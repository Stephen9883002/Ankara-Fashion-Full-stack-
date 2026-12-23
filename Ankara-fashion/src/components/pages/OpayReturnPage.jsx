import { useEffect, useState } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { API_URL } from '../../config';
import './OpayReturnPage.css';

function OpayReturnPage() {
	const [searchParams] = useSearchParams();
	const navigate = useNavigate();

	const reference =
		searchParams.get('reference') || searchParams.get('ref') || '';
	const [status, setStatus] = useState('checking'); // checking | paid | failed | pending | review | timeout
	const [attempts, setAttempts] = useState(0);
	const [error, setError] = useState('');
	const MAX_ATTEMPTS = 40; // 40 × 2.5s = 100s polling
	const POLL_MS = 2500;

	useEffect(() => {
		if (!reference) {
			setStatus('failed');
			setError('No payment reference found please try again.');
			return;
		}

		let cancelled = false;

		async function poll() {
			for (let i = 0; i < MAX_ATTEMPTS; i++) {
				if (cancelled) return;

				try {
					const res = await fetch(
						`${API_URL}/opay/status/${encodeURIComponent(reference)}`,
					);
					const data = await res.json();

					if (cancelled) return;

					if (data.status === 'paid' || data.paid === true) {
						setStatus('paid');
						setAttempts(i + 1);
						return;
					}
					if (data.status === 'failed' || data.status === 'closed') {
						setStatus('failed');
						setError(
							data.opayStatus
								? `Payment ${data.opayStatus.toLowerCase()}`
								: 'Payment was not completed, please try again.',
						);
						return;
					}
					if (data.status === 'review') {
						setStatus('review');
						setError(
							'Payment received but requires review. Our team will contact you.',
						);
						return;
					}

					// Still pending — wait and retry
					setAttempts(i + 1);
					await new Promise((r) => setTimeout(r, POLL_MS));
				} catch (err) {
					console.error('Polling error:', err);
					// Network error — keep trying
					await new Promise((r) => setTimeout(r, POLL_MS));
				}
			}
			if (!cancelled) {
				setStatus('timeout');
				setError(
					'We could not confirm your payment in time. If you were charged, contact support with reference ' +
						reference +
						'.',
				);
			}
		}

		poll();
		return () => {
			cancelled = true;
		};
	}, [reference]);

	return (
		<div className="opr-shell">
			<div className="opr-card">
				<div className="opr-icon">
					{status === 'checking' || status === 'pending' ? (
						<span className="opr-spinner" />
					) : status === 'paid' ? (
						'✓'
					) : status === 'review' ? (
						'!'
					) : (
						'×'
					)}
				</div>

				<h1 className="opr-title">
					{status === 'checking' && 'Confirming your payment…'}
					{status === 'pending' && 'Still confirming…'}
					{status === 'paid' && 'Payment confirmed!'}
					{status === 'failed' && 'Payment not completed'}
					{status === 'review' && 'Payment under review'}
					{status === 'timeout' && 'Taking too long'}
				</h1>

				<p className="opr-text">
					{status === 'paid'
						? "Thanks for shopping with Ankara Fashion. We'll send your order confirmation email shortly."
						: status === 'review'
							? error
							: status === 'failed' || status === 'timeout'
								? error
								: 'Please do not close this page. This usually takes a few seconds.'}
				</p>

				{(status === 'checking' || status === 'pending') && (
					<p className="opr-meta">
						Checking attempt {attempts} of {MAX_ATTEMPTS}…
					</p>
				)}

				{reference && (
					<p className="opr-ref">
						Reference: <code>{reference}</code>
					</p>
				)}

				<div className="opr-actions">
					{status === 'paid' && (
						<>
							<button
								className="opr-btn opr-btn-primary"
								onClick={() => navigate('/account')}
							>
								View My Orders
							</button>
							<Link to="/" className="opr-btn">
								Back to Home
							</Link>
						</>
					)}
					{(status === 'failed' || status === 'timeout') && (
						<>
							<button
								className="opr-btn opr-btn-primary"
								onClick={() => navigate(-1)}
							>
								Try Again
							</button>
							<Link to="/" className="opr-btn">
								Back to Home
							</Link>
						</>
					)}
					{status === 'review' && (
						<>
							<a
								href={`mailto:${'support@ankarafashion.com'}?subject=Payment%20review%20${reference}`}
								className="opr-btn opr-btn-primary"
							>
								Contact Support
							</a>
							<Link to="/" className="opr-btn">
								Back to Home
							</Link>
						</>
					)}
				</div>
			</div>
		</div>
	);
}

export default OpayReturnPage;

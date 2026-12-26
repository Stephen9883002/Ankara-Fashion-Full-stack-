import '../../components/modals/checkout-modal.css';
import { useState, useRef, useEffect } from 'react';
import { API_URL } from '../../config';

let paystackLoading = null;

function loadPaystackScript() {
	if (window.PaystackPop) return Promise.resolve();
	if (paystackLoading) return paystackLoading;

	paystackLoading = new Promise((resolve, reject) => {
		const script = document.createElement('script');
		script.src = 'https://js.paystack.co/v1/inline.js';
		script.async = true;
		script.onload = () => resolve();
		script.onerror = () => {
			paystackLoading = null;
			reject(new Error('Failed to load Paystack'));
		};
		document.body.appendChild(script);
	});

	return paystackLoading;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function CheckoutModal(props) {
	const fullNameRef = useRef(null);
	const emailRef = useRef(null);
	const phoneRef = useRef(null);
	const addressRef = useRef(null);
	const paymentCompleteRef = useRef(false);
	const orderRefRef = useRef(null);
	const [checkoutError, setCheckoutError] = useState('');
	const [isProcessing, setIsProcessing] = useState(false);
	const [zones, setZones] = useState([]);
	const [selectedZoneId, setSelectedZoneId] = useState('');
	const [zonesLoading, setZonesLoading] = useState(false);
	const [paymentMethod, setPaymentMethod] = useState('paystack');

	const productsTotal = props.checkoutItems.reduce(
		(sum, item) => sum + item.price * item.qty,
		0,
	);
	const selectedZone = zones.find((z) => z.id === Number(selectedZoneId));
	const deliveryFee = selectedZone ? Number(selectedZone.fee) : 0;
	const grandTotal = productsTotal + deliveryFee;
	const [podEligible, setPodEligible] = useState(false);
	const [podStatus, stePodStatus] = useState(null);

	useEffect(() => {
		if (!props.isCheckoutOpen) return;
		let ignore = false;
		const email = emailRef.current?.value?.trim()?.toLowerCase();
		if (!email) {
			setPodEligible(false);
			return;
		}
		fetch(
			`${API_URL}/customer/pod-eligibility?email=${encodeURIComponent(email)}`,
		)
			.then((r) => r.json())
			.then((d) => {
				if (ignore) return;
				setPodEligible(!!d.eligible);
				setPodStatus(d);
			})
			.catch(() => {});
		return () => {
			ignore = true;
		};
	}, [props.isCheckoutOpen]);

	useEffect(() => {
		if (props.isCheckoutOpen) {
			setCheckoutError('');
			setIsProcessing(false);
			setSelectedZoneId('');
			setPaymentMethod('paystack');
		}
	}, [props.isCheckoutOpen]);

	useEffect(() => {
		if (!props.isCheckoutOpen) return;
		const email = emailRef.current?.value?.trim()?.toLowerCase();
		if (!email) return;
		fetch(
			`${API_URL}/customer/pod-eligibility?email=${encodeURIComponent(email)}`,
		)
			.then((r) => r.json())
			.then((d) => {
				setPodEligible(!!d.eligible);
				setPodStatus(d);
			})
			.catch(() => {});
	}, [props.isCheckoutOpen, emailRef.current?.value]); // ← simple version

	useEffect(() => {
		if (!props.isCheckoutOpen) return;
		let ignore = false;
		setZonesLoading(true);
		fetch(`${API_URL}/delivery-zones`)
			.then((r) => r.json())
			.then((d) => {
				if (ignore) return;
				setZones(d.zones || []);
			})
			.catch(() => {})
			.finally(() => !ignore && setZonesLoading(false));
		return () => {
			ignore = true;
		};
	}, [props.isCheckoutOpen]);
	const handleOpayPayment = async () => {
		const fullName = fullNameRef.current.value.trim();
		const email = emailRef.current.value.trim();
		const phone = phoneRef.current.value.trim();
		const address = addressRef.current.value.trim();

		if (!fullName || !email || !phone || !address) {
			setCheckoutError(
				'Please fill in your full name, email, phone, and address before paying.',
			);
			return;
		}
		if (!EMAIL_PATTERN.test(email)) {
			setCheckoutError('Please enter a valid email address.');
			return;
		}
		if (!selectedZoneId) {
			setCheckoutError('Please select a delivery zone before paying.');
			return;
		}

		setCheckoutError('');
		setIsProcessing(true);

		try {
			// Step 1 — create the order first (same endpoint as Paystack)
			const checkoutRes = await fetch(`${API_URL}/checkout`, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					...(props.authToken
						? { Authorization: `Bearer ${props.authToken}` }
						: {}),
				},
				body: JSON.stringify({
					fullName,
					email,
					phone,
					address,
					deliveryZoneId: Number(selectedZoneId),
					items: props.checkoutItems.map((item) => ({
						productId: item.productId || item.id,
						qty: item.qty,
						...(item.variantId
							? { variantId: item.variantId, size: item.size }
							: {}),
					})),
				}),
			});

			const checkoutData = await checkoutRes.json();

			if (!checkoutRes.ok) {
				setCheckoutError(
					checkoutData.error || 'Could not start your order. Please try again.',
				);
				setIsProcessing(false);
				return;
			}

			// Step 2 — start the OPay session with the order reference
			const startRes = await fetch(`${API_URL}/opay/start`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					reference: checkoutData.reference,
					returnUrl: `${window.location.origin}/opay/return?reference=${checkoutData.reference}`,

					callbackUrl: `${API_URL}/opay/callback`,
				}),
			});

			const startData = await startRes.json();

			if (!startRes.ok || !startData.cashierUrl) {
				setCheckoutError(
					startData.error || 'Could not open OPay checkout. Please try again.',
				);
				setIsProcessing(false);
				return;
			}

			// Redirect to OPay cashier
			window.location.href = startData.cashierUrl;
		} catch (error) {
			console.error('OPay checkout error:', error);
			setCheckoutError('Could not reach the server. Please try again.');
			setIsProcessing(false);
		}
	};

	const handlePaymentSuccess = async (response) => {
		paymentCompleteRef.current = true;

		try {
			const verifyRes = await fetch(
				`${API_URL}/verify-payment/${response.reference}?orderRef=${encodeURIComponent(orderRefRef.current || '')}`,
			);
			const verifyData = await verifyRes.json();

			if (!verifyRes.ok || !verifyData.verified) {
				console.error('Verification failed:', verifyRes.status, verifyData);
				setCheckoutError(
					'We could not confirm your payment yet. If you were charged, contact support with reference ' +
						response.reference +
						'.',
				);
				return;
			}

			if (verifyData.needsAttention) {
				setCheckoutError(
					'Payment received, but an item sold out while you were paying. Our team will contact you about a refund or replacement. Reference: ' +
						response.reference,
				);
				return;
			}

			if (props.checkoutFromCart !== false) props.onClearCart();
			props.onOrderComplete(verifyData.order);
			props.onClose();
		} catch (error) {
			console.error('Error confirming order:', error);
			setCheckoutError(
				'Payment received but confirmation failed. Please contact support with reference ' +
					response.reference +
					'.',
			);
		} finally {
			setIsProcessing(false);
		}
	};

	const handlePodPayment = async () => {
		const fullName = fullNameRef.current.value.trim();
		const email = emailRef.current.value.trim();
		const phone = phoneRef.current.value.trim();
		const address = addressRef.current.value.trim();

		if (!fullName || !email || !phone || !address) {
			setCheckoutError(
				'Please fill in your full name, email, phone, and address before ordering.',
			);
			return;
		}
		if (!EMAIL_PATTERN.test(email)) {
			setCheckoutError('Please enter a valid email address.');
			return;
		}
		if (!selectedZoneId) {
			setCheckoutError('Please select a delivery zone.');
			return;
		}

		setCheckoutError('');
		setIsProcessing(true);

		try {
			const res = await fetch(`${API_URL}/checkout`, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					...(props.authToken
						? { Authorization: `Bearer ${props.authToken}` }
						: {}),
				},
				body: JSON.stringify({
					fullName,
					email,
					phone,
					address,
					deliveryZoneId: Number(selectedZoneId),
					paymentMethod: 'pod', // ← tells backend it's POD
					items: props.checkoutItems.map((item) => ({
						productId: item.productId || item.id,
						qty: item.qty,
						...(item.variantId
							? { variantId: item.variantId, size: item.size }
							: {}),
					})),
				}),
			});
			const data = await res.json();
			if (!res.ok) {
				setCheckoutError(data.error || 'Could not place order.');
				setIsProcessing(false);
				return;
			}
			// Success — no Paystack popup
			if (props.checkoutFromCart !== false) props.onClearCart();
			props.onOrderComplete({
				order_number: data.orderNumber || 'POD-ORDER',
				total: data.amount,
				email: data.email,
				is_pod: true,
				items: data.order?.items || props.checkoutItems, // ← use order items from response, or fallback to checkout items
				full_name: fullName,
				phone: phone,
				address: address,
			});
			props.onClose();
		} catch (e) {
			console.error(e);
			setCheckoutError('Could not reach the server.');
		} finally {
			setIsProcessing(false);
		}
	};

	const handlePaystackPayment = async () => {
		const fullName = fullNameRef.current.value.trim();
		const email = emailRef.current.value.trim();
		const phone = phoneRef.current.value.trim();
		const address = addressRef.current.value.trim();

		if (!fullName || !email || !phone || !address) {
			setCheckoutError(
				'Please fill in your full name, email, phone, and address before paying.',
			);
			return;
		}
		if (!EMAIL_PATTERN.test(email)) {
			setCheckoutError(
				'Please enter a valid email address, like name@example.com.',
			);
			return;
		}
		if (!selectedZoneId) {
			setCheckoutError('Please select a delivery zone before paying.');
			return;
		}
		try {
			await loadPaystackScript();
		} catch {
			setCheckoutError('Could not load payment library. Please try again.');
			return;
		}

		setCheckoutError('');
		setIsProcessing(true);
		paymentCompleteRef.current = false;

		try {
			const checkoutRes = await fetch(`${API_URL}/checkout`, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					...(props.authToken
						? { Authorization: `Bearer ${props.authToken}` }
						: {}),
				},
				body: JSON.stringify({
					fullName,
					email,
					phone,
					address,
					deliveryZoneId: Number(selectedZoneId),

					items: props.checkoutItems.map((item) => ({
						productId: item.productId || item.id,
						qty: item.qty,
						...(item.variantId
							? { variantId: item.variantId, size: item.size }
							: {}),
					})),
				}),
			});

			const checkoutData = await checkoutRes.json();

			if (!checkoutRes.ok) {
				setCheckoutError(
					checkoutData.error || 'Could not start your order. Please try again.',
				);
				setIsProcessing(false);
				return;
			}

			orderRefRef.current = checkoutData.reference;

			const handler = window.PaystackPop.setup({
				key: import.meta.env.VITE_PAYSTACK_PUBLIC_KEY,
				email: checkoutData.email,
				amount: checkoutData.amount * 100,
				currency: 'NGN',
				ref: checkoutData.reference,
				metadata: { order_ref: checkoutData.reference },
				callback: (response) => handlePaymentSuccess(response),
				onClose: () => {
					if (paymentCompleteRef.current) return;
					setIsProcessing(false);
					setCheckoutError('Payment was not completed.');
				},
			});

			handler.openIframe();
		} catch (error) {
			console.error('Checkout error:', error);
			setCheckoutError('Could not reach the server. Please try again.');
			setIsProcessing(false);
		}
	};

	return (
		<section id="checkout-section" className="co-scope">
			<div
				className={`co-overlay ${props.isCheckoutOpen ? 'co-open' : ''}`}
				aria-hidden={props.isCheckoutOpen ? 'false' : 'true'}
				onClick={(e) => {
					if (e.target === e.currentTarget) props.onClose();
				}}
			>
				<div className="co-card" role="dialog" aria-modal="true">
					{/* Header */}
					<header className="co-head">
						<div>
							<h2>Secure Checkout</h2>
							<p>Complete your order securely with Paystack</p>
						</div>
						<button
							className="co-close"
							type="button"
							aria-label="Close checkout"
							onClick={props.onClose}
						>
							&times;
						</button>
					</header>

					{/* Body */}
					<div className="co-body">
						{/* LEFT — Billing + Delivery Zone */}
						<div className="co-left">
							<div className="co-section">
								<h3 className="co-section-title">Billing Details</h3>
								<div className="co-fields">
									<div className="co-field">
										<label htmlFor="co-name">Full Name</label>
										<input
											id="co-name"
											type="text"
											className="co-input"
											placeholder="Your full name"
											ref={fullNameRef}
										/>
									</div>

									<div className="co-field">
										<label htmlFor="co-email">Email</label>
										<input
											id="co-email"
											type="email"
											className="co-input"
											placeholder="you@example.com"
											ref={emailRef}
											onBlur={async () => {
												const email = emailRef.current?.value
													?.trim()
													?.toLowerCase();
												if (!email || !EMAIL_PATTERN.test(email)) return;
												try {
													const r = await fetch(
														`${API_URL}/customer/pod-eligibility?email=${encodeURIComponent(email)}`,
													);
													const d = await r.json();
													setPodEligible(!!d.eligible);
													setPodStatus(d);
												} catch {}
											}}
										/>
										<p className="co-section-sub">
											Please use the correct email we will send you updates
											about order through it.
										</p>
									</div>

									<div className="co-field">
										<label htmlFor="co-phone">Phone</label>
										<input
											id="co-phone"
											type="tel"
											className="co-input"
											placeholder="+234 5555-5555"
											ref={phoneRef}
										/>
									</div>

									<div className="co-field">
										<label htmlFor="co-address">Delivery Address</label>
										<input
											id="co-address"
											type="text"
											className="co-input"
											placeholder="House number, street, area, city"
											ref={addressRef}
										/>
									</div>
									<p className="co-section-sub">
										Please use the correct address our rider will use it
									</p>
								</div>
							</div>

							{/* Delivery Zone — radio cards */}
							<div className="co-section">
								<h3 className="co-section-title">Delivery Zone</h3>
								<p className="co-section-sub">
									<strong className="color">Note:</strong> Please Pick the zone
									closest to your delivery address.
								</p>

								{zonesLoading && (
									<p className="co-state">Loading delivery zones…</p>
								)}

								{!zonesLoading && zones.length === 0 && (
									<p className="co-state co-error">
										No delivery zones available. Please try again later.
									</p>
								)}

								<div className="co-zones">
									{zones.map((z) => {
										const active = Number(selectedZoneId) === z.id;
										return (
											<button
												key={z.id}
												type="button"
												className={`co-zone ${active ? 'active' : ''}`}
												onClick={() => setSelectedZoneId(String(z.id))}
											>
												<span className="co-zone-radio" aria-hidden="true">
													<span className="co-zone-dot" />
												</span>
												<span className="co-zone-body">
													<span className="co-zone-row">
														<span className="co-zone-name">{z.name}</span>
														<span className="co-zone-fee">
															{Number(z.fee) === 0
																? 'Free'
																: `₦${Number(z.fee).toLocaleString()}`}
														</span>
													</span>
													{z.description && (
														<span className="co-zone-desc">
															{z.description}
														</span>
													)}
												</span>
											</button>
										);
									})}
								</div>
							</div>
						</div>

						{/* RIGHT — Payment methods + Summary */}
						<div className="co-right">
							<div className="co-section">
								<h3 className="co-section-title">Payment Method</h3>

								<div className="co-pay co-pay-actives">
									<div className="co-pay-head">
										<span className="co-pay-badge">Options ✓</span>
										<span className="co-pay-name">Use paystack for now</span>
									</div>
									{/* <p className="co-pay-des">
										Below is the current method of payment that are active
										please select the one that works for you, thank you shopping
										with us see again.
									</p> */}
								</div>
								{/* 
								<div
									className={`co-pay ${paymentMethod === 'opay' ? 'co-pay-active' : ''}`}
									onClick={() => setPaymentMethod('opay')}
									role="button"
									tabIndex={0}
									onKeyDown={(e) => {
										if (e.key === 'Enter' || e.key === ' ') {
											e.preventDefault();
											setPaymentMethod('opay');
										}
									}}
									style={{ cursor: 'pointer' }}
								>
									<div className="co-pay-head">
										{paymentMethod === 'opay' && (
											<span className="co-pay-badge">Selected ✓</span>
										)}
										<span className="co-pay-name">OPay</span>
									</div>
									<p className="co-pay-desc" disabled>
										Pay with OPay wallet, bank transfer, or USSD.
									</p>
								</div> */}
								<div
									className={`co-pay ${paymentMethod === 'paystack' ? 'co-pay-active' : ''}`}
									onClick={() => setPaymentMethod('paystack')}
									role="button"
									tabIndex={0}
									onKeyDown={(e) => {
										if (e.key === 'Enter' || e.key === ' ') {
											e.preventDefault();
											setPaymentMethod('paystack');
										}
									}}
									style={{ cursor: 'pointer' }}
								>
									<div className="co-pay-head">
										{paymentMethod === 'paystack' && (
											<span className="co-pay-badge">Selected ✓</span>
										)}
										<span className="co-pay-name">Paystack</span>
									</div>
									<p className="co-pay-desc">
										Pay with card, bank transfer, USSD, or Paystack wallet.
									</p>
								</div>
								<div
									className={`co-pay ${paymentMethod === 'pod' && podEligible ? 'co-pay-active' : ''} ${podEligible ? '' : 'co-pay-disabled'}`}
									onClick={() => {
										if (!podEligible) return;
										setPaymentMethod('pod');
									}}
									role="button"
									tabIndex={podEligible ? 0 : -1}
									onKeyDown={(e) => {
										if (!podEligible) return;
										if (e.key === 'Enter' || e.key === ' ') {
											e.preventDefault();
											setPaymentMethod('pod');
										}
									}}
									style={{ cursor: podEligible ? 'pointer' : 'not-allowed' }}
								>
									<div className="co-pay-head">
										{paymentMethod === 'pod' && podEligible && (
											<span className="co-pay-badge">Selected ✓</span>
										)}
										{!podEligible && (
											<span className="co-pay-badge co-badge-soon">
												🔒 Locked
											</span>
										)}
										<span className="co-pay-name">Pay on Delivery</span>
									</div>
									<p className="co-pay-desc">
										{podEligible
											? 'Pay cash when your order arrives.'
											: podStatus
												? `Unlocks after ${podStatus.threshold} successful orders. You have ${podStatus.orderCount} so far — ${podStatus.remaining} more to go.`
												: 'Unlock after 3 succesfull order enter email for eligibility.'}
									</p>
								</div>
							</div>

							<div className="co-section co-summary">
								<h3 className="co-section-title">Order Summary</h3>

								<div className="co-items">
									{props.checkoutItems.map((item) => (
										<div className="co-item" key={item.id}>
											<div className="co-item-img">
												<img src={item.image} alt={item.title} />
											</div>
											<div className="co-item-body">
												<div className="co-item-title">{item.title}</div>
												{item.size && (
													<div className="co-item-size">Size: {item.size}</div>
												)}
												<div className="co-item-qty">
													Qty {item.qty} × ₦{item.price.toLocaleString()}
												</div>
											</div>
											<div className="co-item-subtotal">
												₦{(item.price * item.qty).toLocaleString()}
											</div>
										</div>
									))}
								</div>

								<div className="co-totals">
									<div className="co-total-row">
										<span>Products</span>
										<span>₦{productsTotal.toLocaleString()}</span>
									</div>
									<div className="co-total-row">
										<span>
											Delivery {selectedZone ? `(${selectedZone.name})` : '—'}
										</span>
										<span>₦{deliveryFee.toLocaleString()}</span>
									</div>
									<div className="co-total-final">
										<span>Total</span>
										<span>₦{grandTotal.toLocaleString()}</span>
									</div>
								</div>

								{checkoutError && (
									<div className="co-error-panel" role="alert">
										{checkoutError}
									</div>
								)}

								<button
									className="co-pay-btn"
									type="button"
									onClick={
										paymentMethod === 'opay'
											? handleOpayPayment
											: paymentMethod === 'pod'
												? handlePodPayment
												: handlePaystackPayment
									}
									disabled={isProcessing}
								>
									{isProcessing
										? 'Processing…'
										: paymentMethod === 'opay'
											? 'Pay with OPay'
											: paymentMethod === 'pod'
												? 'Place Order (Pay on Delivery)'
												: 'Pay with Paystack'}
								</button>
							</div>
						</div>
					</div>
				</div>
			</div>
		</section>
	);
}

export default CheckoutModal;

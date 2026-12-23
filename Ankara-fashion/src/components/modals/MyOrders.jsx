import { useState, useEffect, useMemo } from 'react';
import { API_URL } from '../../config';

function MyOrdersModal(props) {
	const [orders, setOrders] = useState([]);
	const [loadError, setLoadError] = useState('');
	const [searchQuery, setSearchQuery] = useState('');

	useEffect(() => {
		if (!props.isOpen) return;

		async function loadMyOrders() {
			setLoadError('');
			setSearchQuery('');

			try {
				const response = await fetch(`${API_URL}/my-orders`, {
					headers: { Authorization: `Bearer ${props.authToken}` },
				});

				if (!response.ok) throw new Error('Failed to load orders');

				const data = await response.json();
				setOrders(Array.isArray(data) ? data : []);
			} catch (error) {
				console.error('Error loading orders:', error);
				setLoadError('Could not load your orders. Please try again.');
			}
		}

		loadMyOrders();
	}, [props.isOpen, props.authToken]);

	const trimmedQuery = searchQuery.trim();
	const hasInvalidChars =
		trimmedQuery.length > 0 && !/^[a-zA-Z0-9-]+$/.test(trimmedQuery);

	const filteredOrders = useMemo(() => {
		if (!trimmedQuery) return orders;
		const needle = trimmedQuery.toUpperCase();
		return orders.filter((order) => {
			const ref =
				order.order_number || `ANK-ORDER-${String(order.id).padStart(9, '0')}`;
			return ref.toUpperCase().includes(needle);
		});
	}, [orders, trimmedQuery]);

	if (!props.isOpen) return null;

	return (
		<div
			className="payment-modal is-open"
			onClick={(e) => {
				if (e.target === e.currentTarget) props.onClose();
			}}
		>
			<div className="checkout-container">
				<div className="checkout-header">
					<button className="close-modal" type="button" onClick={props.onClose}>
						&times;
					</button>
					<h2>My Orders</h2>
				</div>

				<div
					style={{ padding: '1.5rem', maxHeight: '520px', overflowY: 'auto' }}
				>
					{loadError && (
						<p style={{ color: '#a12525', fontWeight: 600 }}>{loadError}</p>
					)}

					{orders.length > 0 && !loadError && (
						<div style={{ marginBottom: '1rem' }}>
							<input
								type="text"
								placeholder="Type order number (e.g. ANK-ORDER-261219...)"
								value={searchQuery}
								onChange={(e) => setSearchQuery(e.target.value)}
								style={{
									width: '100%',
									height: '42px',
									padding: '0 14px',
									borderRadius: '999px',
									border: hasInvalidChars
										? '1px solid #a12525'
										: '1px solid #e8e0d0',
									backgroundColor: '#faf7f2',
									fontSize: '0.88rem',
									boxSizing: 'border-box',
									outline: 'none',
								}}
							/>
							{hasInvalidChars && (
								<p
									style={{
										margin: '6px 0 0',
										fontSize: '0.78rem',
										color: '#a12525',
										fontWeight: 600,
									}}
								>
									Use only letters, numbers, and hyphens.
								</p>
							)}
						</div>
					)}

					{orders.length === 0 && !loadError && <p>You have no orders yet.</p>}

					{orders.length > 0 && filteredOrders.length === 0 && !loadError && (
						<div
							style={{
								textAlign: 'center',
								padding: '1.5rem 1rem',
								backgroundColor: '#faf7f2',
								borderRadius: '12px',
								border: '1px solid #e8e0d0',
							}}
						>
							<p
								style={{ margin: '0 0 8px', fontWeight: 700, color: '#1a1a1a' }}
							>
								Order "{trimmedQuery}" does not exist
							</p>
							<p
								style={{
									margin: '0 0 12px',
									fontSize: '0.84rem',
									color: '#6b5d3e',
								}}
							>
								Double-check the order reference and try again.
							</p>
							<button
								type="button"
								onClick={() => setSearchQuery('')}
								style={{
									padding: '8px 16px',
									borderRadius: '999px',
									border: 'none',
									backgroundColor: '#1a1a1a',
									color: '#ffffff',
									fontSize: '0.8rem',
									fontWeight: 700,
									cursor: 'pointer',
								}}
							>
								Clear Search
							</button>
						</div>
					)}

					{filteredOrders.map((order) => {
						const orderRef =
							order.order_number ||
							`ANK-ORDER-${String(order.id).padStart(9, '0')}`;
						return (
							<div
								key={order.id}
								style={{ borderBottom: '1px solid #eee', padding: '1rem 0' }}
							>
								<p>
									<strong>Order:</strong> {orderRef}
								</p>
								<p>
									<strong>Status:</strong> {order.status}
								</p>
								<p>
									<strong>Date:</strong>{' '}
									{new Date(order.created_at).toLocaleString()}
								</p>
								<p>
									<strong>Total:</strong> ₦{order.total.toLocaleString()}
								</p>
							</div>
						);
					})}
				</div>
			</div>
		</div>
	);
}

export default MyOrdersModal;

import { useState, useEffect, useMemo } from 'react';
import OrderInvoice from './OrderInvoice';
import { API_URL } from '../../config';
import './account-orders-search.css';

function AccountOrders(props) {
	const [orders, setOrders] = useState([]);
	const [loadError, setLoadError] = useState('');
	const [isLoading, setIsLoading] = useState(true);
	const [selectedOrder, setSelectedOrder] = useState(null);
	const [searchQuery, setSearchQuery] = useState('');

	useEffect(() => {
		if (!props.authToken) return;

		async function loadOrders() {
			setLoadError('');
			setIsLoading(true);

			try {
				const response = await fetch(`${API_URL}/my-orders`, {
					headers: { Authorization: `Bearer ${props.authToken}` },
				});

				if (!response.ok) {
					console.error('GET /my-orders failed with status', response.status);
					setLoadError('Could not load your orders. Please try again.');
					return;
				}

				const data = await response.json();
				setOrders(Array.isArray(data) ? data : []);
			} catch (error) {
				console.error('Error loading orders:', error);
				setLoadError('Could not reach the server. Please try again.');
			} finally {
				setIsLoading(false);
			}
		}

		loadOrders();
	}, [props.authToken]);

	const trimmedQuery = searchQuery.trim();
	const hasInvalidChars =
		trimmedQuery.length > 0 && !/^[a-zA-Z0-9-]+$/.test(trimmedQuery);

	const filteredOrders = useMemo(() => {
		if (!trimmedQuery) return orders;
		const needle = trimmedQuery.toUpperCase();
		return orders.filter((order) =>
			String(order.order_number || '')
				.toUpperCase()
				.includes(needle),
		);
	}, [orders, trimmedQuery]);

	if (!props.authToken) return <p>Please log in to see your orders.</p>;
	if (isLoading) return <p>Loading your orders...</p>;
	if (loadError) return <p className="account-error">{loadError}</p>;

	if (selectedOrder) {
		return (
			<OrderInvoice
				order={selectedOrder}
				onBack={() => setSelectedOrder(null)}
			/>
		);
	}

	if (orders.length === 0) return <p>You have no orders yet.</p>;

	return (
		<div className="ankara-account-orders-wrap">
			{/* Search-as-you-type Bar */}
			<div className="ankara-order-search-panel">
				<div
					className={`ankara-order-search-box ${hasInvalidChars ? 'has-warning' : ''}`}
				>
					<span
						className="material-icons-sharp ankara-order-search-icon"
						aria-hidden="true"
					>
						search
					</span>
					<input
						type="text"
						className="ankara-order-search-input"
						placeholder="Search order number (e.g. ANK-ORDER-261219...)"
						aria-label="Search orders by order number"
						value={searchQuery}
						onChange={(e) => setSearchQuery(e.target.value)}
					/>
					{searchQuery && (
						<button
							type="button"
							className="ankara-order-search-clear"
							aria-label="Clear search"
							onClick={() => setSearchQuery('')}
						>
							<span className="material-icons-sharp">close</span>
						</button>
					)}
				</div>

				{/* Live Validation & Match Count Feedback */}
				{hasInvalidChars ? (
					<p className="ankara-order-validation-msg is-error" role="alert">
						<span className="material-icons-sharp" aria-hidden="true">
							error_outline
						</span>
						Order numbers only contain letters, numbers, and hyphens (e.g.,{' '}
						<strong>ANK-ORDER-261219-3188920093</strong>).
					</p>
				) : trimmedQuery ? (
					<p className="ankara-order-validation-msg">
						Showing <strong>{filteredOrders.length}</strong> of{' '}
						<strong>{orders.length}</strong> orders matching{' '}
						<span>"{trimmedQuery}"</span>
					</p>
				) : null}
			</div>

			{/* Validation Empty State When Order Number Does Not Exist */}
			{filteredOrders.length === 0 ? (
				<div className="ankara-orders-empty-card is-not-found" role="status">
					<span className="material-icons-sharp" aria-hidden="true">
						search_off
					</span>
					<h3>Order Number Not Found</h3>
					<p>
						No order matching <strong>"{trimmedQuery}"</strong> exists in your
						order history. Please check the reference number and try again.
					</p>
					<button
						type="button"
						className="ankara-reset-search-btn"
						onClick={() => setSearchQuery('')}
					>
						Show All Orders ({orders.length})
					</button>
				</div>
			) : (
				<div>
					{filteredOrders.map((order) => (
						<div className="account-order-row" key={order.id}>
							<span className="order-row-number">{order.order_number}</span>
							<span className={`order-status-badge ${order.status}`}>
								{order.status}
							</span>
							<button
								className="view-order-btn"
								type="button"
								onClick={() => setSelectedOrder(order)}
							>
								View Order
							</button>
						</div>
					))}
				</div>
			)}
		</div>
	);
}

export default AccountOrders;

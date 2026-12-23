import '../../style/cart-panel.css';

function CardPanel(props) {
	const items = props.cartItems || [];

	return (
		<div
			id="cart-panel"
			className={`cart-panel ${props.isCartOpen ? 'active' : ''}`}
			aria-live="polite"
		>
			<div className="cart-header">
				<h2>Your Cart</h2>
				<button
					type="button"
					aria-label="Close cart"
					onClick={props.onToggleCart}
				>
					✖
				</button>
			</div>

			{items.length === 0 ? (
				<div className="cart-empty">
					<span className="cart-empty-icon" aria-hidden="true">
						🛍️
					</span>
					<p className="cart-empty-title">Your cart is empty</p>
					<p className="cart-empty-text">
						Browse our collection and add your favourite pieces.
					</p>
				</div>
			) : (
				<div id="cart-items">
					{items.map((item) => (
						<div className="cart-item" key={item.id}>
							<img src={item.image} alt={item.title} />
							<div className="cart-info">
								<h3>{item.title}</h3>

								{item.description && (
									<p className="cart-item-desc">{item.description}</p>
								)}

								{item.size && (
									<span className="cart-item-size">Size: {item.size}</span>
								)}

								<p className="cart-item-price">
									₦{item.price.toLocaleString()}
								</p>

								<div className="qty-controls">
									<button
										type="button"
										className="qty-btn minus"
										onClick={() => props.onDecreaseQty(item.id)}
										aria-label="Decrease quantity"
									>
										−
									</button>
									<span className="qty">{item.qty}</span>
									<button
										type="button"
										className="qty-btn plus"
										onClick={() => props.onIncreaseQty(item.id)}
										aria-label="Increase quantity"
									>
										+
									</button>
								</div>
							</div>
						</div>
					))}
				</div>
			)}

			<div className="cart-footer">
				<div className="cart-total-row">
					<span className="cart-total-label">Total</span>
					<span className="cart-total-value">
						₦{props.cartTotal.toLocaleString()}
					</span>
				</div>
				<button
					id="checkoutBtn"
					type="button"
					onClick={props.onOpenCheckout}
					disabled={items.length === 0}
				>
					Checkout
				</button>
			</div>
		</div>
	);
}

export default CardPanel;

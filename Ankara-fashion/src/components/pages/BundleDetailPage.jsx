import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import Navbar from '../layout/Navbar';
import { API_URL } from '../../config';
import './BundleDetailPage.css';

function BundleDetailPage({
	onAddToCart,
	onBuyNow,
	cartItems,
	onToggleCart,
	onSetAuthView,
	onOpenTrackOrder,
	currentUser,
	onLogout,
	onOpenMyOrders,
}) {
	const { slug } = useParams();
	const navigate = useNavigate();
	const [bundle, setBundle] = useState(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState('');

	useEffect(() => {
		let ignore = false;
		setLoading(true);
		setError('');

		fetch(`${API_URL}/bundles`)
			.then((r) => r.json())
			.then((data) => {
				if (ignore) return;
				const list = Array.isArray(data) ? data : [];
				const found = list.find((b) => b.slug === slug);
				if (found) {
					setBundle(found);
				} else {
					setError('Bundle not found.');
				}
			})
			.catch(() => {
				if (!ignore) setError('Could not load bundle.');
			})
			.finally(() => {
				if (!ignore) setLoading(false);
			});

		return () => {
			ignore = true;
		};
	}, [slug]);

	if (loading) {
		return (
			<>
				<Navbar
					{...{
						onSearch: () => {},
						cartItems,
						onToggleCart,
						onSetAuthView,
						onOpenTrackOrder,
						currentUser,
						onLogout,
						onOpenMyOrders,
					}}
				/>
				<div className="bundle-page-shell">
					<p className="bundle-loading">Loading bundle…</p>
				</div>
			</>
		);
	}

	if (error || !bundle) {
		return (
			<>
				<Navbar
					{...{
						onSearch: () => {},
						cartItems,
						onToggleCart,
						onSetAuthView,
						onOpenTrackOrder,
						currentUser,
						onLogout,
						onOpenMyOrders,
					}}
				/>
				<div className="bundle-page-shell">
					<button className="bundle-back" onClick={() => navigate(-1)}>
						← Back
					</button>
					<p className="bundle-error">{error || 'Bundle not found.'}</p>
				</div>
			</>
		);
	}

	function handleAddAll() {
		const items = bundle.items || [];
		if (items.length === 0) return;
		items.forEach((item) => {
			onAddToCart &&
				onAddToCart({
					id: item.id,
					productId: item.id,
					title: item.title,
					price: item.price,
					image: item.image,
					category: item.category,
					slug: item.slug,
				});
		});
	}

	function handleBuyAll() {
		const items = bundle.items || [];
		if (items.length === 0) return;
		onBuyNow &&
			onBuyNow({
				id: bundle.id,
				productId: bundle.id,
				title: bundle.title,
				price: bundle.price,
				image: bundle.image,
				items: items.map((it) => ({
					id: it.id,
					productId: it.id,
					title: it.title,
					price: it.price,
					image: it.image,
					quantity: 1,
				})),
			});
	}

	const totalItems = bundle.items ? bundle.items.length : 0;

	return (
		<>
			<Navbar
				onSearch={(term) =>
					navigate('/search?q=' + encodeURIComponent(term.trim()))
				}
				cartItems={cartItems}
				onToggleCart={onToggleCart}
				onSetAuthView={onSetAuthView}
				onOpenTrackOrder={onOpenTrackOrder}
				currentUser={currentUser}
				onLogout={onLogout}
				onOpenMyOrders={onOpenMyOrders}
			/>
			<div className="bundle-page-shell">
				<nav className="bundle-breadcrumb">
					<Link to="/">Home</Link>
					<span> / </span>
					<Link to="/category/bundles">Shop the Look</Link>
					<span> / </span>
					<span className="bundle-breadcrumb-current">{bundle.title}</span>
				</nav>

				<div className="bundle-detail-layout">
					{/* LEFT — Image */}
					<div className="bundle-gallery">
						<div className="bundle-gallery-main">
							<img src={bundle.image} alt={bundle.title} />
						</div>
					</div>

					{/* RIGHT — Info */}
					<div className="bundle-info">
						<span className="bundle-category-tag">{bundle.category}</span>
						<h1 className="bundle-title">{bundle.title}</h1>

						<div className="bundle-price-row">
							<span className="bundle-price">
								₦{Number(bundle.price).toLocaleString()}
							</span>
							{bundle.compareAtPrice &&
								bundle.compareAtPrice > bundle.price && (
									<span className="bundle-price-was">
										List ₦{Number(bundle.compareAtPrice).toLocaleString()}
									</span>
								)}
						</div>

						{bundle.description && (
							<p className="bundle-desc">{bundle.description}</p>
						)}

						<div className="bundle-items-section">
							<h3 className="bundle-items-title">
								What's in this look ({totalItems} items)
							</h3>
							<div className="bundle-items-grid">
								{bundle.items.map((item) => (
									<Link
										key={item.id}
										to={`/product/${item.slug}`}
										className="bundle-item"
									>
										<div className="bundle-item-img">
											<img src={item.image} alt={item.title} />
										</div>
										<div className="bundle-item-info">
											<strong>{item.title}</strong>
											<span>₦{Number(item.price).toLocaleString()}</span>
										</div>
									</Link>
								))}
							</div>
						</div>

						<div className="bundle-actions">
							<button
								className="bundle-buy-btn"
								type="button"
								onClick={handleBuyAll}
							>
								Buy the Look
							</button>
							<button
								className="bundle-cart-btn"
								type="button"
								onClick={handleAddAll}
							>
								Add All to Cart
							</button>
						</div>
					</div>
				</div>
			</div>
		</>
	);
}

export default BundleDetailPage;

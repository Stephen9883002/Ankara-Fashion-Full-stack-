import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import ProductCard from '../product/ProductCard';
import { API_URL } from '../../config';
import './ProductDetailPage.css';

function ProductDetailPage({ onAddToCart, onBuyNow }) {
	const { slug } = useParams();
	const navigate = useNavigate();

	const [data, setData] = useState(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState('');
	const [activeImageIdx, setActiveImageIdx] = useState(0);
	const [selectedVariant, setSelectedVariant] = useState(null);
	const [sizeError, setSizeError] = useState('');
	const [toast, setToast] = useState(null);

	useEffect(() => {
		let ignore = false;
		setLoading(true);
		setError('');
		setSelectedVariant(null);
		setActiveImageIdx(0);
		setSizeError('');

		async function load() {
			try {
				const res = await fetch(
					`${API_URL}/product/${encodeURIComponent(slug)}`,
				);
				if (!res.ok) {
					setError(
						res.status === 404
							? 'Product not found.'
							: 'Could not load product.',
					);
					return;
				}
				const json = await res.json();
				if (!ignore) setData(json);
			} catch (e) {
				console.error(e);
				if (!ignore) setError('Could not reach the server.');
			} finally {
				if (!ignore) setLoading(false);
			}
		}

		load();
		return () => {
			ignore = true;
		};
	}, [slug]);

	function showToast(text) {
		setToast(text);
		setTimeout(() => setToast(null), 2500);
	}

	if (loading) {
		return (
			<div className="pdp-shell">
				<p className="pdp-empty">Loading product…</p>
			</div>
		);
	}

	if (error || !data) {
		return (
			<div className="pdp-shell">
				<button className="pdp-back" type="button" onClick={() => navigate(-1)}>
					← Back
				</button>
				<p className="pdp-error">{error || 'Product not found.'}</p>
			</div>
		);
	}

	const { product, images, variants, related } = data;
	const soldOut = product.statusClass === 'sold-out';

	// Gallery
	const gallery =
		images.length > 0
			? images.map((i) => ({ url: i.url, alt: i.alt }))
			: product.image
				? [{ url: product.image, alt: product.title }]
				: [];

	const hasGallery = gallery.length > 1;
	const hasVariants = variants.length > 0;

	const stockCount = hasVariants
		? variants.reduce((sum, v) => sum + Number(v.stock || 0), 0)
		: Number(product.stock || 0);

	const hasDiscount =
		product.compareAtPrice && product.compareAtPrice > product.price;

	function handleAddToCart() {
		if (soldOut) return;
		if (hasVariants && !selectedVariant) {
			setSizeError('Please choose a size first.');
			return;
		}
		setSizeError('');

		const cartItem = {
			id: product.id + (selectedVariant ? '-' + selectedVariant.id : ''),
			productId: product.id,
			title: product.title,
			price: product.price,
			image: product.image,
			category: product.category,
			slug: product.slug,
			variantId: selectedVariant?.id || null,
			size: selectedVariant?.size || null,
		};
		onAddToCart && onAddToCart(cartItem);
		showToast(
			'Added to cart' +
				(selectedVariant ? ` (Size ${selectedVariant.size})` : ''),
		);
	}

	function handleBuyNow() {
		if (soldOut) return;
		if (hasVariants && !selectedVariant) {
			setSizeError('Please choose a size first.');
			return;
		}
		setSizeError('');

		const buyItem = {
			id: product.id + (selectedVariant ? '-' + selectedVariant.id : ''),
			productId: product.id,
			title: product.title,
			price: product.price,
			image: product.image,
			category: product.category,
			slug: product.slug,
			variantId: selectedVariant?.id || null,
			size: selectedVariant?.size || null,
		};
		onBuyNow && onBuyNow(buyItem);
	}

	const productSchema = {
		'@context': 'https://schema.org',
		'@type': 'Product',
		name: product.title,
		description: product.description || `${product.title} — Ankara Fashion`,
		image: product.image,
		sku: product.slug,
		brand: {
			'@type': 'Brand',
			name: 'Ankara Fashion',
		},
		offers: {
			'@type': 'Offer',
			price: product.price,
			priceCurrency: 'NGN',
			availability:
				product.stock > 0
					? 'https://schema.org/InStock'
					: 'https://schema.org/OutOfStock',
			url: `https://kwik-fashiondev.vercel.app/product/${product.slug}`,
			seller: {
				'@type': 'Organization',
				name: 'Ankara Fashion',
			},
		},
		...(product.compareAtPrice && product.compareAtPrice > product.price
			? {
					offers: {
						'@type': 'Offer',
						price: product.price,
						priceCurrency: 'NGN',
						priceSpecification: {
							'@type': 'UnitPriceSpecification',
							price: product.price,
							priceCurrency: 'NGN',
							priceType: 'https://schema.org/StrikethroughPrice',
						},
						availability:
							product.stock > 0
								? 'https://schema.org/InStock'
								: 'https://schema.org/OutOfStock',
						url: `https://kwik-fashiondev.vercel.app/product/${product.slug}`,
					},
				}
			: {}),
		...(product.variants && product.variants.length > 0
			? {
					hasVariant: product.variants.map((v) => ({
						'@type': 'Product',
						name: `${product.title} — ${v.size}`,
						sku: `${product.slug}-${v.size}`,
						offers: {
							'@type': 'Offer',
							price: product.price,
							priceCurrency: 'NGN',
							availability:
								v.stock > 0
									? 'https://schema.org/InStock'
									: 'https://schema.org/OutOfStock',
						},
					})),
				}
			: {}),
	};

	return (
		<>
			<script
				type="application/ld+json"
				dangerouslySetInnerHTML={{ __html: JSON.stringify(productSchema) }}
			/>

			<div className="pdp-shell">
				<nav className="pdp-breadcrumb">
					<Link to="/">Home</Link>
					<span> / </span>
					{product.category ? (
						<Link
							to={`/category/${product.category}`}
							style={{ textTransform: 'capitalize' }}
						>
							{product.category}
						</Link>
					) : (
						<span>Shop</span>
					)}
					<span> / </span>
					<span className="pdp-breadcrumb-current">{product.title}</span>
				</nav>

				<div className="pdp-layout">
					{/* LEFT — Gallery */}
					<div className="pdp-gallery">
						<div className="pdp-gallery-main">
							{gallery[activeImageIdx] && (
								<img
									src={gallery[activeImageIdx].url}
									alt={gallery[activeImageIdx].alt || product.title}
								/>
							)}
							{hasGallery && (
								<>
									<button
										type="button"
										className="pdp-arrow pdp-arrow-prev"
										onClick={() =>
											setActiveImageIdx(
												(i) => (i - 1 + gallery.length) % gallery.length,
											)
										}
										aria-label="Previous image"
									>
										‹
									</button>
									<button
										type="button"
										className="pdp-arrow pdp-arrow-next"
										onClick={() =>
											setActiveImageIdx((i) => (i + 1) % gallery.length)
										}
										aria-label="Next image"
									>
										›
									</button>
									<span className="pdp-gallery-counter">
										{activeImageIdx + 1} / {gallery.length}
									</span>
								</>
							)}
						</div>

						{hasGallery && (
							<div className="pdp-thumbs">
								{gallery.map((g, idx) => (
									<button
										key={idx}
										type="button"
										className={`pdp-thumb ${idx === activeImageIdx ? 'active' : ''}`}
										onClick={() => setActiveImageIdx(idx)}
									>
										<img src={g.url} alt={`${product.title} ${idx + 1}`} />
									</button>
								))}
							</div>
						)}
					</div>

					{/* RIGHT — Details */}
					<div className="pdp-info">
						{product.statusText && (
							<span className={`pdp-status ${product.statusClass || ''}`}>
								{product.statusText}
							</span>
						)}

						<h1 className="pdp-title">{product.title}</h1>

						<div className="pdp-price-row">
							<span className="pdp-price">
								₦{Number(product.price).toLocaleString()}
							</span>
							{hasDiscount && (
								<span className="pdp-price-was">
									Discount ₦{Number(product.compareAtPrice).toLocaleString()}
								</span>
							)}
						</div>

						<div
							className={`pdp-stock ${stockCount < 5 && stockCount > 0 ? 'low' : ''} ${stockCount <= 0 ? 'out' : ''}`}
						>
							<span className="pdp-stock-dot" />
							{stockCount > 0 ? `${stockCount} left in stock` : 'Out of stock'}
						</div>

						{product.description && (
							<p className="pdp-desc">{product.description}</p>
						)}

						{hasVariants && (
							<div className="pdp-sizes">
								<label className="pdp-sizes-label">
									Select Size {selectedVariant && `— ${selectedVariant.size}`}
								</label>
								<div className="pdp-sizes-grid">
									{variants.map((v) => {
										const vStock = Number(v.stock || 0);
										const disabled = vStock <= 0;
										const active = selectedVariant?.id === v.id;
										return (
											<button
												key={v.id}
												type="button"
												className={`pdp-size-btn ${active ? 'active' : ''} ${disabled ? 'disabled' : ''}`}
												disabled={disabled}
												onClick={() => {
													setSelectedVariant(v);
													setSizeError('');
												}}
											>
												{v.size}
												{vStock <= 0 && <small>Sold out</small>}
												{vStock > 0 && vStock < 5 && (
													<small>{vStock} left</small>
												)}
											</button>
										);
									})}
								</div>
								{sizeError && <p className="pdp-size-error">{sizeError}</p>}
							</div>
						)}

						<div className="pdp-actions">
							<button
								className="pdp-buy-now-btn"
								type="button"
								onClick={handleBuyNow}
								disabled={soldOut}
							>
								Buy Now
							</button>
							<button
								className="pdp-add-to-cart-btn"
								type="button"
								onClick={handleAddToCart}
								disabled={soldOut}
							>
								Add To Cart
							</button>
						</div>

						<div className="pdp-meta">
							<div className="pdp-meta-row">
								<span>Category</span>
								<strong style={{ textTransform: 'capitalize' }}>
									{product.category || '—'}
								</strong>
							</div>
							{product.slug && (
								<div className="pdp-meta-row">
									<span>SKU</span>
									<strong>{product.slug}</strong>
								</div>
							)}
						</div>
					</div>
				</div>

				{related.length > 0 && (
					<section className="pdp-related">
						<h2>You may also like</h2>
						<div className="pdp-related-grid">
							{related.map((p) => (
								<ProductCard
									key={p.id}
									productId={p.id}
									slug={p.slug}
									image={p.image}
									images={p.images}
									title={p.title}
									description={p.description}
									price={p.price}
									compareAtPrice={p.compareAtPrice}
									stock={p.stock}
									variants={p.variants}
									category={p.category}
									statusText={p.statusText}
									statusClass={p.statusClass}
									onBuyNow={() => onBuyNow && onBuyNow(p)}
									onAddToCart={() => onAddToCart && onAddToCart(p)}
								/>
							))}
						</div>
					</section>
				)}

				{toast && <div className="pdp-toast">{toast}</div>}
			</div>
		</>
	);
}

export default ProductDetailPage;

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './Card.css';

function ProductCard(props) {
	const navigate = useNavigate();
	const soldOut = props.statusClass === 'sold-out';

	// Gallery — gracefully falls back to single image
	const images =
		Array.isArray(props.images) && props.images.length > 0
			? props.images
			: props.image
				? [{ url: props.image, is_primary: true }]
				: [];

	const [imgIndex, setImgIndex] = useState(0);
	const [imgError, setImgError] = useState(false);

	const activeImageObj = images[imgIndex] || images[0];
	const currentImage = activeImageObj?.url || props.image || '';
	const hasGallery = images.length > 1;

	// Sizes preview (up to 5 available sizes)
	const variants = Array.isArray(props.variants) ? props.variants : [];
	const availableVariants = variants.filter((v) => Number(v.stock) > 0);
	const sizePreview = availableVariants.slice(0, 5).map((v) => v.size);
	const extraSizesCount = availableVariants.length - sizePreview.length;

	// Total stock
	const stockCount =
		variants.length > 0
			? variants.reduce((sum, v) => sum + Number(v.stock || 0), 0)
			: Number(props.stock) || 0;

	const currentPrice = Number(props.price) || 0;
	const comparePrice = Number(props.compareAtPrice) || 0;
	const hasDiscount = comparePrice > currentPrice;

	function goToDetail() {
		if (props.slug) {
			const base = props.linkType === 'bundle' ? '/bundle/' : '/product/';
			navigate(base + props.slug);
		}
	}

	function handleMouseEnter() {
		if (
			hasGallery &&
			typeof window !== 'undefined' &&
			window.matchMedia('(hover: hover) and (pointer: fine)').matches
		) {
			setImgIndex(1);
			setImgError(false);
		}
	}

	function handleMouseLeave() {
		if (hasGallery) {
			setImgIndex(0);
			setImgError(false);
		}
	}

	return (
		<article
			className={`product-card rebrand ${soldOut ? 'is-sold-out' : ''}`}
			id={`product-${props.productId}`}
			onMouseEnter={handleMouseEnter}
			onMouseLeave={handleMouseLeave}
		>
			{/* Editorial 3:4 Image Wrapper */}
			<div
				className={`product-image-wrap ${props.slug ? 'is-clickable' : ''}`}
				onClick={goToDetail}
				role="button"
				tabIndex={0}
				aria-label={props.title}
				onKeyDown={(e) => {
					if (e.key === 'Enter' || e.key === ' ') {
						e.preventDefault();
						goToDetail();
					}
				}}
			>
				{/* Small Frosted Status Pill — top-left */}
				{props.statusText && (
					<span className={`status-pill ${props.statusClass || ''}`}>
						<span className="status-pill-dot" />
						{props.statusText}
					</span>
				)}

				{/* Gallery Counter — top-right */}
				{hasGallery && (
					<span className="gallery-badge">
						{imgIndex + 1}/{images.length}
					</span>
				)}

				{currentImage && !imgError ? (
					<img
						src={currentImage}
						alt={activeImageObj?.alt || props.title || ''}
						loading="lazy"
						onError={() => setImgError(true)}
					/>
				) : (
					<div className="image-fallback" aria-hidden="true">
						<span>{props.category || 'Ankara Fashion'}</span>
					</div>
				)}
			</div>

			{/* Card Body */}
			<div className="product-body">
				<h3
					className={`product-title ${props.slug ? 'is-clickable' : ''}`}
					onClick={goToDetail}
					title={props.title}
				>
					{props.title}
				</h3>

				{props.description && (
					<p className="product-desc">{props.description}</p>
				)}

				{/* Price + Stock grouped cleanly on one line */}
				<div className="price-stock-row">
					<div className="price-line">
						<span className="price-now">₦{currentPrice.toLocaleString()}</span>
						{hasDiscount && (
							<span className="price-was">
								₦{comparePrice.toLocaleString()}
							</span>
						)}
					</div>

					{stockCount > 0 ? (
						<span className={`stock-line ${stockCount < 5 ? 'low' : 'in'}`}>
							{stockCount} left
						</span>
					) : (
						<span className="stock-line out">Sold out</span>
					)}
				</div>

				{sizePreview.length > 0 && (
					<div className="size-preview" aria-label="Available sizes">
						{sizePreview.map((size) => (
							<span key={size} className="size-chip">
								{size}
							</span>
						))}
						{extraSizesCount > 0 && (
							<span className="size-chip more">+{extraSizesCount}</span>
						)}
					</div>
				)}
			</div>

			{/* Sleek Side-by-Side Action Buttons */}
			<div className={`product-buttons ${props.hideCart ? 'single-btn' : ''}`}>
				{!props.hideCart && (
					<button
						className="add-to-cart-btn"
						type="button"
						onClick={(e) => {
							e.stopPropagation();
							if (props.onAddToCart) props.onAddToCart();
						}}
						disabled={soldOut}
					>
						Add to Bag
					</button>
				)}
				<button
					className="buy-now-btn"
					type="button"
					onClick={(e) => {
						e.stopPropagation();
						if (props.onBuyNow) props.onBuyNow();
					}}
					disabled={soldOut}
				>
					Buy Now
				</button>
			</div>
		</article>
	);
}

export default ProductCard;

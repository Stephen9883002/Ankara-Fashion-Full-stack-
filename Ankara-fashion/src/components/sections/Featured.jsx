import ProductCard from '../product/ProductCard';
import '../../style/featured.css';

function Featured(props) {
	return (
		<section className="featured-products" id="featured">
			<div className="section-title">
				<h2>Featured Collection</h2>
				<p>Trending pieces selected for this season.</p>
			</div>

			<div className="featured-grid">
				{props.products
					.filter(
						(p) =>
							p.section === 'featured' &&
							p.title.toLowerCase().includes(props.searchTerm.toLowerCase()),
					)
					.map((p) => (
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
							onBuyNow={() => props.onBuyNow(p)}
							onAddToCart={() => props.onAddToCart(p)}
						/>
					))}
			</div>
		</section>
	);
}
export default Featured;

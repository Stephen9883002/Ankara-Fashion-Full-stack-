import ProductCard from '../product/ProductCard';
import '../../style/bestseller.css';

function BestSeller(props) {
	return (
		<section className="best-sellers" id="best-sellers">
			<div className="section-title">
				<h2>Best Sellers</h2>
				<p>Discover the products our customers love the most.</p>
			</div>

			<div className="bestseller-grid">
				{props.products
					.filter(
						(p) =>
							p.section === 'bestsellers' &&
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
export default BestSeller;

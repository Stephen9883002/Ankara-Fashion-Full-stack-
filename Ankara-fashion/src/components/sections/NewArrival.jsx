import ProductCard from '../product/ProductCard';
import '../../style/newarrival.css';

function NewArrival(props) {
	return (
		<section className="new-arrivals" id="new">
			<div className="section-title">
				<h2>New Arrivals</h2>
				<p>Fresh styles recently added to our collection.</p>
			</div>

			<div className="newarrival-grid">
				{props.products
					.filter(
						(p) =>
							p.section === 'newarrivals' &&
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
export default NewArrival;

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ProductCard from '../product/ProductCard';
import { API_URL } from '../../config';
import './bundles-section.css';

function BundlesSection({ onAddToCart, onBuyNow }) {
	const [bundles, setBundles] = useState([]);
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		let ignore = false;
		fetch(`${API_URL}/bundles`)
			.then((r) => r.json())
			.then((data) => {
				if (!ignore) setBundles(Array.isArray(data) ? data : []);
			})
			.catch(() => {})
			.finally(() => {
				if (!ignore) setLoading(false);
			});
		return () => {
			ignore = true;
		};
	}, []);

	if (loading || bundles.length === 0) return null;

	return (
		<section className="bundles-section" id="bundles">
			<div className="section-title">
				<h2>Shop the Look</h2>
				<p>Complete styled outfits — ready for any occasion.</p>
			</div>

			<div className="bundles-grid">
				{bundles.map((b) => (
					<ProductCard
						key={b.id}
						productId={b.id}
						slug={b.slug}
						image={b.image}
						title={b.title}
						description={b.description}
						price={b.price}
						compareAtPrice={b.compareAtPrice}
						stock={99}
						variants={[]}
						category={b.category}
						statusText={b.statusText}
						statusClass={b.statusClass}
						linkType="bundle"
						hideCart={true}
						onBuyNow={() =>
							onBuyNow &&
							onBuyNow({
								id: b.id,
								productId: b.id,
								title: b.title,
								price: b.price,
								image: b.image,
								items: b.items, // ← the list of included products
							})
						}
					/>
				))}
			</div>
		</section>
	);
}

export default BundlesSection;

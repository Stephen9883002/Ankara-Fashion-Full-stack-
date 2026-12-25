import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import ProductCard from '../product/ProductCard';
import { API_URL } from '../../config';

function CategoryPage({ onAddToCart, onBuyNow }) {
	const { slug } = useParams();
	const navigate = useNavigate();

	const [products, setProducts] = useState([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState('');

	useEffect(() => {
		let ignore = false;
		setLoading(true);
		setError('');

		async function load() {
			try {
				const res = await fetch(
					`${API_URL}/products?category=${encodeURIComponent(slug)}`,
				);
				if (!res.ok) throw new Error('Failed to load products');
				const data = await res.json();
				if (ignore) return;
				const list = Array.isArray(data) ? data : data.products || [];
				setProducts(list);
			} catch (e) {
				if (ignore) return;
				console.error(e);
				setError('Could not load products.');
			} finally {
				if (!ignore) setLoading(false);
			}
		}

		load();
		return () => {
			ignore = true;
		};
	}, [slug]);

	const categorySchema = {
		'@context': 'https://schema.org',
		'@type': 'CollectionPage',
		name: `${slug} — Ankara Fashion`,
		description: `Shop ${slug} at Ankara Fashion — premium Nigerian fashion.`,
		url: `https://kwik-fashiondev.vercel.app/category/${slug}`,
		mainEntity: {
			'@type': 'ItemList',
			numberOfItems: products.length,
			itemListElement: products.slice(0, 10).map((p, i) => ({
				'@type': 'ListItem',
				position: i + 1,
				url: `https://kwik-fashiondev.vercel.app/product/${p.slug}`,
				name: p.title,
			})),
		},
	};

	return (
		<>
			<script
				type="application/ld+json"
				dangerouslySetInnerHTML={{ __html: JSON.stringify(categorySchema) }}
			/>

			<section
				className="category-page-content"
				style={{
					padding: '0 1rem 2rem',
					maxWidth: 1200,
					margin: '0 auto',
					marginTop: '50px',
				}}
			>
				<button
					type="button"
					onClick={() => navigate('/')}
					style={{
						marginBottom: '1rem',
						padding: '0.5rem 0.9rem',
						borderRadius: 8,
						border: '1px solid #ddd',
						background: '#fff',
						cursor: 'pointer',
					}}
				>
					← Back to Home
				</button>

				<h1 style={{ textTransform: 'capitalize', marginBottom: '0.5rem' }}>
					{slug}
				</h1>
				<p style={{ color: '#666', marginBottom: '1.5rem' }}>
					{loading
						? 'Loading...'
						: `${products.length} product${products.length === 1 ? '' : 's'}`}
				</p>

				{error && <p style={{ color: 'red' }}>{error}</p>}

				{!loading && !error && products.length === 0 && (
					<p>No products in this category yet.</p>
				)}

				<div className="product-grid">
					{products.map((p) => (
						<ProductCard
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
		</>
	);
}

export default CategoryPage;

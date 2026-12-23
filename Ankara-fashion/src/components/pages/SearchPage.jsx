import { useEffect, useState } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import ProductCard from '../product/ProductCard';
import Navbar from '../layout/Navbar';
import { API_URL } from '../../config';
import './SearchPage.css';

const PRICE_PRESETS = [
	{ label: 'All prices', min: '', max: '' },
	{ label: 'Under ₦30,000', min: '', max: '30000' },
	{ label: '₦30,000 – ₦70,000', min: '30000', max: '70000' },
	{ label: 'Above ₦70,000', min: '70000', max: '' },
];

const SORT_OPTIONS = [
	{ value: 'newest', label: 'Newest' },
	{ value: 'price_asc', label: 'Price: Low to High' },
	{ value: 'price_desc', label: 'Price: High to Low' },
	{ value: 'title_asc', label: 'Name (A-Z)' },
];

function SearchPage({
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
	const [searchParams, setSearchParams] = useSearchParams();
	const navigate = useNavigate();

	const q = searchParams.get('q') || '';
	const category = searchParams.get('category') || '';
	const minPrice = searchParams.get('minPrice') || '';
	const maxPrice = searchParams.get('maxPrice') || '';
	const sort = searchParams.get('sort') || 'newest';

	const [inputValue, setInputValue] = useState(q);
	const [results, setResults] = useState([]);
	const [related, setRelated] = useState([]);
	const [categories, setCategories] = useState([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState('');

	// Sync input when URL changes
	useEffect(() => {
		setInputValue(q);
	}, [q]);

	// Load categories once for the dropdown
	useEffect(() => {
		fetch(`${API_URL}/categories`)
			.then((r) => r.json())
			.then((d) => setCategories(Array.isArray(d) ? d : d.categories || []))
			.catch(() => {});
	}, []);

	// Load results whenever URL params change
	useEffect(() => {
		let ignore = false;
		setLoading(true);
		setError('');

		async function load() {
			try {
				const params = new URLSearchParams();
				if (q) params.set('search', q);
				if (category) params.set('category', category);
				if (minPrice) params.set('minPrice', minPrice);
				if (maxPrice) params.set('maxPrice', maxPrice);
				if (sort) params.set('sort', sort);

				const res = await fetch(`${API_URL}/products?${params.toString()}`);
				if (!res.ok) throw new Error('Request failed');
				const data = await res.json();
				const list = Array.isArray(data) ? data : data.products || [];
				if (ignore) return;
				setResults(list);

				// Related: if we found results, fetch same-category items, excluding first few
				const relatedCategory = category || (list[0] && list[0].category);
				if (list.length > 0 && relatedCategory) {
					const relParams = new URLSearchParams({
						category: relatedCategory,
					});
					const relRes = await fetch(
						`${API_URL}/products?${relParams.toString()}`,
					);
					if (relRes.ok) {
						const relData = await relRes.json();
						const relList = Array.isArray(relData)
							? relData
							: relData.products || [];
						const resultIds = new Set(list.map((x) => x.id));
						const filtered = relList
							.filter((x) => !resultIds.has(x.id))
							.slice(0, 4);
						if (!ignore) setRelated(filtered);
					}
				} else {
					setRelated([]);
				}
			} catch (e) {
				console.error(e);
				if (!ignore) setError('Could not load results. Please try again.');
			} finally {
				if (!ignore) setLoading(false);
			}
		}

		load();
		return () => {
			ignore = true;
		};
	}, [q, category, minPrice, maxPrice, sort]);

	function updateParam(key, value) {
		const next = new URLSearchParams(searchParams);
		if (value) next.set(key, value);
		else next.delete(key);
		setSearchParams(next, { replace: true });
	}

	function handleSearchSubmit(e) {
		e.preventDefault();
		updateParam('q', inputValue.trim());
	}

	function handlePricePreset(ev) {
		const idx = ev.target.selectedIndex;
		const preset = PRICE_PRESETS[idx];
		const next = new URLSearchParams(searchParams);
		if (preset.min) next.set('minPrice', preset.min);
		else next.delete('minPrice');
		if (preset.max) next.set('maxPrice', preset.max);
		else next.delete('maxPrice');
		setSearchParams(next, { replace: true });
	}

	function clearAll() {
		setSearchParams(new URLSearchParams(), { replace: true });
		setInputValue('');
	}

	const hasFilters = q || category || minPrice || maxPrice;

	return (
		<>
			<Navbar
				onSearch={(term) => {
					navigate('/search?q=' + encodeURIComponent(term.trim()));
				}}
				cartItems={cartItems}
				onToggleCart={onToggleCart}
				onSetAuthView={onSetAuthView}
				onOpenTrackOrder={onOpenTrackOrder}
				currentUser={currentUser}
				onLogout={onLogout}
				onOpenMyOrders={onOpenMyOrders}
			/>

			<div className="sp-shell">
				{/* Header + search form */}
				<div className="sp-header">
					<h1 className="sp-title">
						{q ? (
							<>
								Results for <span className="sp-quote">"{q}"</span>
							</>
						) : (
							'Search Products'
						)}
					</h1>
					{!loading && !error && (
						<p className="sp-count">
							{results.length === 0
								? 'No products found'
								: `${results.length} product${results.length === 1 ? '' : 's'} found`}
						</p>
					)}

					<form className="sp-search-form" onSubmit={handleSearchSubmit}>
						<input
							type="text"
							className="sp-search-input"
							placeholder="Search by title (e.g. dress, watch, bag)..."
							value={inputValue}
							onChange={(e) => setInputValue(e.target.value)}
						/>
						<button type="submit" className="sp-search-btn">
							Search
						</button>
						{hasFilters && (
							<button type="button" className="sp-clear-btn" onClick={clearAll}>
								Clear all
							</button>
						)}
					</form>
					{categories.length > 0 && (
						<div className="sp-related-tags">
							<span className="sp-related-tags-label">Related:</span>
							{categories.map((c) => (
								<button
									key={c.slug}
									type="button"
									className={`sp-related-tag ${
										category === c.slug ? 'active' : ''
									}`}
									onClick={() => updateParam('category', c.slug)}
								>
									{c.name}
								</button>
							))}
						</div>
					)}

					<div className="sp-filters">
						<div className="sp-filter">
							<label>Category</label>
							<select
								value={category}
								onChange={(e) => updateParam('category', e.target.value)}
							>
								<option value="">All categories</option>
								{categories.map((c) => (
									<option key={c.slug} value={c.slug}>
										{c.name}
									</option>
								))}
							</select>
						</div>

						<div className="sp-filter">
							<label>Price</label>
							<select
								onChange={handlePricePreset}
								value={
									PRICE_PRESETS.findIndex(
										(p) => p.min === minPrice && p.max === maxPrice,
									) >= 0
										? PRICE_PRESETS.findIndex(
												(p) => p.min === minPrice && p.max === maxPrice,
											)
										: 0
								}
							>
								{PRICE_PRESETS.map((p, i) => (
									<option key={i} value={i}>
										{p.label}
									</option>
								))}
							</select>
						</div>

						<div className="sp-filter">
							<label>Sort</label>
							<select
								value={sort}
								onChange={(e) => updateParam('sort', e.target.value)}
							>
								{SORT_OPTIONS.map((o) => (
									<option key={o.value} value={o.value}>
										{o.label}
									</option>
								))}
							</select>
						</div>
					</div>
				</div>

				{/* Results */}
				{loading && <p className="sp-state">Searching…</p>}

				{error && <p className="sp-state sp-state-error">{error}</p>}

				{!loading && !error && results.length === 0 && (
					<div className="sp-empty">
						<div className="sp-empty-icon" aria-hidden="true">
							🔍
						</div>
						<h2 className="sp-empty-title">No products found</h2>
						<p className="sp-empty-text">
							{q
								? `We couldn't find any products matching "${q}".`
								: 'Try searching for a product or pick a category above.'}
						</p>
						<div className="sp-empty-actions">
							<button className="sp-empty-btn" onClick={clearAll}>
								Clear filters
							</button>
							<Link to="/" className="sp-empty-btn sp-empty-btn-primary">
								Browse all products
							</Link>
						</div>
					</div>
				)}

				{!loading && !error && results.length > 0 && (
					<div className="sp-grid">
						{results.map((p) => (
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
				)}

				{/* Related */}
				{!loading && related.length > 0 && (
					<section className="sp-related">
						<h2 className="sp-related-title">You may also like</h2>
						<div className="sp-grid">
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
			</div>
		</>
	);
}

export default SearchPage;

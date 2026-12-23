import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminFetch } from './AdminApi';
import { formatNaira } from './adminUtils';
import './AdminProducts.css';

const SECTION_LABELS = {
	featured: 'Featured',
	bestsellers: 'Bestsellers',
	newarrivals: 'New Arrivals',
	category: 'Category',
};

function stockClass(stock) {
	if (stock <= 0) return 'stock-zero';
	if (stock < 5) return 'stock-low';
	return 'stock-ok';
}

function AdminProductsPage() {
	const [products, setProducts] = useState([]);
	const [total, setTotal] = useState(0);
	const [totalPages, setTotalPages] = useState(1);
	const [pageSize, setPageSize] = useState(20);
	const [page, setPage] = useState(1);
	const [search, setSearch] = useState('');
	const [searchInput, setSearchInput] = useState('');
	const [category, setCategory] = useState('');
	const [categories, setCategories] = useState([]);
	const [isLoading, setIsLoading] = useState(true);
	const [loadError, setLoadError] = useState('');
	const [toast, setToast] = useState(null);
	const [confirmDelete, setConfirmDelete] = useState(null);
	const [reloadKey, setReloadKey] = useState(0);

	useEffect(() => {
		async function loadCategories() {
			try {
				const result = await adminFetch('/api/categories');
				if (result.ok && result.data) setCategories(result.data.categories);
			} catch (e) {
				// ignore — we can still show products
			}
		}
		loadCategories();
	}, []);

	useEffect(() => {
		let ignore = false;

		async function loadProducts() {
			setIsLoading(true);
			setLoadError('');

			try {
				const params = new URLSearchParams({
					page: String(page),
					pageSize: '20',
				});
				if (search) params.set('search', search);
				if (category) params.set('category', category);

				const result = await adminFetch(
					'/api/admin/products?' + params.toString(),
				);

				if (ignore) return;

				if (!result.ok || !result.data) {
					setLoadError('Could not load products. Please try again.');
					return;
				}

				setProducts(result.data.products);
				setTotal(result.data.total);
				setTotalPages(result.data.totalPages);
				setPageSize(result.data.pageSize);
			} catch (e) {
				if (ignore) return;
				console.error(e);
				setLoadError('Could not reach the server. Please try again.');
			} finally {
				if (!ignore) setIsLoading(false);
			}
		}

		loadProducts();
		return () => {
			ignore = true;
		};
	}, [page, search, category, reloadKey]);

	function showToast(type, text) {
		setToast({ type, text });
		setTimeout(() => setToast(null), 3500);
	}

	function handleSearchSubmit(e) {
		e.preventDefault();
		setPage(1);
		setSearch(searchInput.trim());
	}

	function handleClear() {
		setSearchInput('');
		setSearch('');
		setCategory('');
		setPage(1);
	}

	async function confirmDeleteProduct() {
		if (!confirmDelete) return;
		const p = confirmDelete;
		setConfirmDelete(null);

		try {
			const result = await adminFetch('/api/admin/products/' + p.id, {
				method: 'DELETE',
			});
			if (!result.ok) {
				const msg =
					(result.data && result.data.error) || 'Could not delete product.';
				showToast('error', msg);
				return;
			}
			showToast('success', 'Deleted "' + p.title + '".');
			setReloadKey((k) => k + 1);
		} catch (e) {
			console.error(e);
			showToast('error', 'Could not reach the server.');
		}
	}

	const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
	const to = Math.min(page * pageSize, total);

	return (
		<div className="ap-page">
			<div className="ap-page-head">
				<div>
					<h1 className="admin-page-title">Products</h1>
					<p className="admin-page-subtitle">
						Manage your catalog — add products, upload images and set sizes.
					</p>
				</div>
				<div className="ap-head-actions">
					<Link className="ap-btn primary" to="/admin/products/new">
						<i className="fas fa-plus"></i> Add Product
					</Link>
				</div>
			</div>

			<div className="ap-toolbar">
				<form className="ap-search" onSubmit={handleSearchSubmit}>
					<input
						type="text"
						placeholder="Search products by title"
						aria-label="Search products"
						value={searchInput}
						onChange={(e) => setSearchInput(e.target.value)}
					/>
					<button className="ap-btn primary" type="submit">
						Search
					</button>
					{(search || category) && (
						<button className="ap-btn" type="button" onClick={handleClear}>
							Clear
						</button>
					)}
				</form>

				<select
					className="ap-select"
					aria-label="Filter by category"
					value={category}
					onChange={(e) => {
						setCategory(e.target.value);
						setPage(1);
					}}
				>
					<option value="">All categories</option>
					{categories.map((c) => (
						<option key={c.slug} value={c.slug}>
							{c.name}
						</option>
					))}
				</select>

				<button
					className="ap-btn"
					type="button"
					onClick={() => setReloadKey((k) => k + 1)}
				>
					Refresh
				</button>
			</div>

			{loadError && (
				<div className="auth-error" role="alert">
					{loadError}
				</div>
			)}

			{isLoading && products.length === 0 && !loadError && (
				<p className="ap-empty">Loading products...</p>
			)}

			{!isLoading && !loadError && products.length === 0 && (
				<p className="ap-empty">No products match your filters.</p>
			)}

			{products.length > 0 && (
				<div className={'ap-table-wrap' + (isLoading ? ' is-loading' : '')}>
					<table className="ap-table">
						<thead>
							<tr>
								<th style={{ width: 80 }}>Image</th>
								<th>Product</th>
								<th>Category</th>
								<th>Section</th>
								<th>Price</th>
								<th>Stock</th>
								<th style={{ width: 150 }}>Actions</th>
							</tr>
						</thead>
						<tbody>
							{products.map((p) => (
								<tr key={p.id}>
									<td>
										{p.image ? (
											<img className="ap-thumb" src={p.image} alt={p.title} />
										) : (
											<div className="ap-thumb-empty">No img</div>
										)}
									</td>
									<td>
										<div className="ap-title-cell">
											<strong>
												{p.title}
												{p.is_featured && (
													<>
														{' '}
														<span className="ap-badge featured">Featured</span>
													</>
												)}
											</strong>
											<span className="ap-cell-note">/{p.slug}</span>
										</div>
									</td>
									<td>
										{p.category ? (
											<span className={`ap-badge cat-${p.category}`}>
												{p.category}
											</span>
										) : (
											<span className="ap-badge cat-none">none</span>
										)}
									</td>
									<td>
										<span className="ap-cell-note">
											{SECTION_LABELS[p.section] || p.section}
										</span>
									</td>
									<td>
										<div className="ap-title-cell">
											<strong>{formatNaira(p.price)}</strong>
											{p.compare_at_price && (
												<span className="ap-cell-note">
													was {formatNaira(p.compare_at_price)}
												</span>
											)}
										</div>
									</td>
									<td>
										<span className={`ap-badge ${stockClass(p.stock)}`}>
											{p.stock} left
										</span>
									</td>
									<td>
										<div className="ap-row-actions">
											<Link
												className="ap-btn icon-only"
												to={`/admin/products/${p.id}/edit`}
												title="Edit"
											>
												<i className="fas fa-pen"></i>
											</Link>
											<button
												className="ap-btn danger icon-only"
												type="button"
												title="Delete"
												onClick={() => setConfirmDelete(p)}
											>
												<i className="fas fa-trash"></i>
											</button>
										</div>
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			)}

			{total > 0 && (
				<div className="ap-pager">
					<span>
						Showing {from}–{to} of {total} products
					</span>
					<div className="ap-pager-buttons">
						<button
							className="ap-btn"
							type="button"
							disabled={page <= 1}
							onClick={() => setPage(page - 1)}
						>
							Previous
						</button>
						<span>
							Page {page} of {totalPages}
						</span>
						<button
							className="ap-btn"
							type="button"
							disabled={page >= totalPages}
							onClick={() => setPage(page + 1)}
						>
							Next
						</button>
					</div>
				</div>
			)}

			{confirmDelete && (
				<div
					style={{
						position: 'fixed',
						inset: 0,
						background: 'rgba(0,0,0,0.55)',
						display: 'flex',
						alignItems: 'center',
						justifyContent: 'center',
						zIndex: 1100,
					}}
					onClick={() => setConfirmDelete(null)}
				>
					<div
						className="ap-card"
						style={{ maxWidth: 420, width: '90%' }}
						onClick={(e) => e.stopPropagation()}
					>
						<h3>Delete "{confirmDelete.title}"?</h3>
						<p style={{ margin: 0, color: '#6b5d3e', fontSize: '0.9rem' }}>
							This cannot be undone. If the product appears in existing orders,
							the delete will be refused — set stock to 0 to hide it instead.
						</p>
						<div className="ap-form-actions">
							<button
								className="ap-btn"
								type="button"
								onClick={() => setConfirmDelete(null)}
							>
								Cancel
							</button>
							<button
								className="ap-btn danger"
								type="button"
								onClick={confirmDeleteProduct}
							>
								Yes, delete
							</button>
						</div>
					</div>
				</div>
			)}

			{toast && <div className={`ap-toast ${toast.type}`}>{toast.text}</div>}
		</div>
	);
}

export default AdminProductsPage;

import { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { API_URL } from '../config';
import { getAdminToken } from './adminSession';
import { adminFetch } from './AdminApi';
import { formatNaira } from './adminUtils';
import './AdminProducts.css';

const SECTION_OPTIONS = [
	{ value: 'category', label: 'Category (main grid)' },
	{ value: 'featured', label: 'Featured' },
	{ value: 'bestsellers', label: 'Bestsellers' },
	{ value: 'newarrivals', label: 'New Arrivals' },
	{ value: 'bundles', label: 'Bundle / Styled Look' },
];

const SIZE_SETS = {
	clothing: ['S', 'M', 'L', 'XL', 'XXL'],
	shoes: ['40', '41', '42', '43', '44', '45'],
};

function sizesForCategory(category) {
	if (category === 'shoes') return SIZE_SETS.shoes;
	if (['menswear', 'womenswear', 'ankara'].includes(category))
		return SIZE_SETS.clothing;
	return [];
}

function slugify(text) {
	return (
		String(text || '')
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, '-')
			.replace(/^-+|-+$/g, '')
			.slice(0, 80) || ''
	);
}

function AdminProductFormPage() {
	const { id } = useParams();
	const isEdit = Boolean(id);
	const navigate = useNavigate();

	const [categories, setCategories] = useState([]);
	const [form, setForm] = useState({
		title: '',
		price: '',
		compare_at_price: '',
		description: '',
		category: '',
		section: 'category',
		stock: '10',
		is_featured: false,
	});
	const [slug, setSlug] = useState('');
	const [images, setImages] = useState([]);
	const [variants, setVariants] = useState([]);
	const [suggestedSizes, setSuggestedSizes] = useState([]);
	const [totalVariantStock, setTotalVariantStock] = useState(0);

	const [isLoading, setIsLoading] = useState(isEdit);
	const [isSaving, setIsSaving] = useState(false);
	const [isUploading, setIsUploading] = useState(false);
	const [loadError, setLoadError] = useState('');
	const [formError, setFormError] = useState('');
	const [toast, setToast] = useState(null);

	const fileInputRef = useRef(null);
	const [isDragOver, setIsDragOver] = useState(false);

	const [bundleItems, setBundleItems] = useState([]);
	const [allProducts, setAllProducts] = useState([]);

	useEffect(() => {
		async function loadCategories() {
			try {
				const result = await adminFetch('/api/categories');
				if (result.ok && result.data) setCategories(result.data.categories);
			} catch (e) {
				// silent
			}
		}
		loadCategories();
	}, []);
	useEffect(() => {
		async function loadCategories() {
			try {
				const result = await adminFetch('/api/categories');
				if (result.ok && result.data) setCategories(result.data.categories);
			} catch (e) {
				// silent
			}
		}
		loadCategories();
	}, []);
	// Load all products so the bundle multi-select can show them
	useEffect(() => {
		adminFetch('/api/admin/products?pageSize=200')
			.then((r) => {
				if (r.ok && r.data && Array.isArray(r.data.products)) {
					setAllProducts(r.data.products);
				}
			})
			.catch(() => {});
	}, []);

	useEffect(() => {
		if (!isEdit) return;
		let ignore = false;

		async function loadProduct() {
			setIsLoading(true);
			setLoadError('');
			try {
				const result = await adminFetch('/api/admin/products/' + id);
				if (ignore) return;
				if (!result.ok || !result.data) {
					setLoadError('Could not load this product.');
					return;
				}
				const p = result.data.product;
				setForm({
					title: p.title || '',
					price: String(p.price ?? ''),
					compare_at_price:
						p.compare_at_price != null ? String(p.compare_at_price) : '',
					description: p.description || '',
					category: p.category || '',
					section: p.section || 'category',
					stock: String(p.stock ?? '10'),
					is_featured: !!p.is_featured,
				});
				setSlug(p.slug || '');
				setImages(result.data.images || []);
				setVariants(result.data.variants || []);
				setSuggestedSizes(sizesForCategory(p.category));
				setBundleItems(Array.isArray(p.bundle_items) ? p.bundle_items : []);
			} catch (e) {
				if (ignore) return;
				console.error(e);
				setLoadError('Could not reach the server.');
			} finally {
				if (!ignore) setIsLoading(false);
			}
		}
		loadProduct();
		return () => {
			ignore = true;
		};
	}, [id, isEdit]);

	useEffect(() => {
		setSuggestedSizes(sizesForCategory(form.category));
	}, [form.category]);

	useEffect(() => {
		setTotalVariantStock(
			variants.reduce((sum, v) => sum + Number(v.stock || 0), 0),
		);
	}, [variants]);

	function showToast(type, text) {
		setToast({ type, text });
		setTimeout(() => setToast(null), 3500);
	}

	function updateField(key, value) {
		setForm((f) => ({ ...f, [key]: value }));
	}

	function handleSaveBasics() {
		if (!form.title.trim()) {
			setFormError('Title is required.');
			return;
		}
		const priceNum = Number(form.price);
		if (!Number.isFinite(priceNum) || priceNum < 0) {
			setFormError('Enter a valid price.');
			return;
		}
		setFormError('');

		const body = {
			title: form.title.trim(),
			price: priceNum,
			compare_at_price:
				form.compare_at_price === '' ? null : Number(form.compare_at_price),
			description: form.description.trim() || null,
			category: form.category || null,
			section: form.section,
			is_featured: !!form.is_featured,
			bundle_items: form.section === 'bundles' ? bundleItems : null,
		};
		// only send stock if no variants exist (otherwise product stock is managed by variants)
		if (variants.length === 0) {
			body.stock = Number(form.stock) || 0;
		}

		setIsSaving(true);

		(async () => {
			try {
				let result;
				if (isEdit) {
					result = await adminFetch('/api/admin/products/' + id, {
						method: 'PATCH',
						body: JSON.stringify(body),
					});
				} else {
					result = await adminFetch('/api/admin/products', {
						method: 'POST',
						body: JSON.stringify(body),
					});
				}

				if (!result.ok || !result.data) {
					setFormError((result.data && result.data.error) || 'Save failed.');
					return;
				}

				const product = result.data.product;

				if (!isEdit) {
					showToast(
						'success',
						'Product created. Now you can upload images and add sizes.',
					);
					navigate('/admin/products/' + product.id + '/edit', {
						replace: true,
					});
				} else {
					showToast('success', 'Changes saved.');
					setSlug(product.slug || slug);
				}
			} catch (e) {
				console.error(e);
				showToast('error', 'Could not reach the server.');
			} finally {
				setIsSaving(false);
			}
		})();
	}

	function handleFiles(fileList) {
		if (!isEdit) {
			showToast('error', 'Save the product first, then upload images.');
			return;
		}
		const files = Array.from(fileList || []).slice(0, 10);
		if (files.length === 0) return;

		const fd = new FormData();
		files.forEach((f) => fd.append('images', f));

		setIsUploading(true);

		(async () => {
			try {
				const response = await fetch(
					`${API_URL}/api/admin/products/${id}/images`,
					{
						method: 'POST',
						headers: { Authorization: `Bearer ${getAdminToken()}` },
						body: fd,
					},
				);

				const data = await response.json().catch(() => null);

				if (!response.ok || !data) {
					showToast('error', (data && data.error) || 'Upload failed.');
					return;
				}

				// refresh product to see updated images + product.image
				await reloadProduct();
				showToast(
					'success',
					`Uploaded ${files.length} image${files.length === 1 ? '' : 's'}.`,
				);
			} catch (e) {
				console.error(e);
				showToast('error', 'Could not upload images.');
			} finally {
				setIsUploading(false);
				if (fileInputRef.current) fileInputRef.current.value = '';
			}
		})();
	}

	async function reloadProduct() {
		try {
			const result = await adminFetch('/api/admin/products/' + id);
			if (result.ok && result.data) {
				setImages(result.data.images || []);
				setVariants(result.data.variants || []);
			}
		} catch (e) {
			// silent
		}
	}

	async function handleSetPrimary(imageId) {
		const result = await adminFetch(
			`/api/admin/products/${id}/images/${imageId}/primary`,
			{ method: 'PATCH' },
		);
		if (!result.ok) {
			showToast('error', 'Could not set primary image.');
			return;
		}
		await reloadProduct();
		showToast('success', 'Primary image updated.');
	}

	async function handleDeleteImage(imageId) {
		const result = await adminFetch(
			`/api/admin/products/${id}/images/${imageId}`,
			{
				method: 'DELETE',
			},
		);
		if (!result.ok) {
			showToast('error', 'Could not delete image.');
			return;
		}
		await reloadProduct();
		showToast('success', 'Image removed.');
	}

	async function handleAddVariant(size) {
		if (variants.some((v) => v.size === size)) return;

		const result = await adminFetch(`/api/admin/products/${id}/variants`, {
			method: 'POST',
			body: JSON.stringify({ size, stock: 0 }),
		});
		if (!result.ok) {
			showToast(
				'error',
				(result.data && result.data.error) || 'Could not add size.',
			);
			return;
		}
		await reloadProduct();
		showToast('success', `Size ${size} added.`);
	}

	async function handleUpdateVariant(variantId, patch) {
		const result = await adminFetch(
			`/api/admin/products/${id}/variants/${variantId}`,
			{
				method: 'PATCH',
				body: JSON.stringify(patch),
			},
		);
		if (!result.ok) {
			showToast('error', 'Could not update variant.');
			return;
		}
		await reloadProduct();
	}

	async function handleDeleteVariant(variantId, size, stock) {
		if (stock > 0 && !window.confirm(`Remove size ${size} (stock ${stock})?`))
			return;
		const result = await adminFetch(
			`/api/admin/products/${id}/variants/${variantId}`,
			{ method: 'DELETE' },
		);
		if (!result.ok) {
			showToast('error', 'Could not remove size.');
			return;
		}
		await reloadProduct();
		showToast('success', `Size ${size} removed.`);
	}

	if (loadError) {
		return (
			<div className="ap-page">
				<Link className="ap-back" to="/admin/products">
					<i className="fas fa-arrow-left"></i> Back to Products
				</Link>
				<div className="auth-error" role="alert">
					{loadError}
				</div>
			</div>
		);
	}

	if (isLoading) {
		return (
			<div className="ap-page">
				<p className="ap-empty">Loading product...</p>
			</div>
		);
	}

	const suggest = suggestedSizes;
	const stockLabel =
		variants.length > 0
			? `${totalVariantStock} (via sizes)`
			: String(form.stock || '0');

	return (
		<div className="ap-page">
			<Link className="ap-back" to="/admin/products">
				<i className="fas fa-arrow-left"></i> Back to Products
			</Link>

			<div className="ap-page-head">
				<div>
					<h1 className="admin-page-title">
						{isEdit ? 'Edit Product' : 'New Product'}
					</h1>
					<p className="admin-page-subtitle">
						{isEdit
							? 'Edit details, upload gallery images and manage sizes.'
							: 'Save the product first, then you can upload images and add sizes.'}
					</p>
				</div>
			</div>

			{formError && (
				<div className="auth-error" role="alert">
					{formError}
				</div>
			)}

			<div className="ap-form-layout">
				<div>
					<div className="ap-card">
						<h3>Details</h3>

						<div className="ap-field">
							<label htmlFor="title">Title</label>
							<input
								id="title"
								type="text"
								value={form.title}
								onChange={(e) => updateField('title', e.target.value)}
								placeholder="e.g. Ankara Maxi Dress"
							/>
							{form.title && (
								<span className="ap-slug-preview">
									Slug: {slugify(form.title) || '(empty)'}
								</span>
							)}
						</div>

						<div className="ap-field-row">
							<div className="ap-field">
								<label htmlFor="price">Price (₦)</label>
								<input
									id="price"
									type="number"
									min="0"
									value={form.price}
									onChange={(e) => updateField('price', e.target.value)}
								/>
							</div>
							<div className="ap-field">
								<label htmlFor="compare">Compare-at price (optional)</label>
								<input
									id="compare"
									type="number"
									min="0"
									value={form.compare_at_price}
									onChange={(e) =>
										updateField('compare_at_price', e.target.value)
									}
									placeholder="Was ₦..."
								/>
								<span className="ap-field-hint">
									Shown as a strikethrough "was" price.
								</span>
							</div>
						</div>

						<div className="ap-field">
							<label htmlFor="description">Description</label>
							<textarea
								id="description"
								value={form.description}
								onChange={(e) => updateField('description', e.target.value)}
								placeholder="Tell customers about this product..."
							/>
						</div>

						<div className="ap-field-row">
							<div className="ap-field">
								<label htmlFor="category">Category</label>
								<select
									id="category"
									value={form.category}
									onChange={(e) => updateField('category', e.target.value)}
								>
									<option value="">— none —</option>
									{categories.map((c) => (
										<option key={c.slug} value={c.slug}>
											{c.name}
										</option>
									))}
								</select>
							</div>
							<div className="ap-field">
								<label htmlFor="section">Section</label>
								<select
									id="section"
									value={form.section}
									onChange={(e) => updateField('section', e.target.value)}
								>
									{SECTION_OPTIONS.map((s) => (
										<option key={s.value} value={s.value}>
											{s.label}
										</option>
									))}
								</select>
							</div>
						</div>
						{form.section === 'bundles' && (
							<div className="ap-field">
								<label>Included Products (for this bundle)</label>
								<div
									style={{
										display: 'flex',
										flexWrap: 'wrap',
										gap: '0.4rem',
										marginTop: '0.35rem',
										maxHeight: '200px',
										overflowY: 'auto',
										padding: '0.5rem',
										border: '1px solid #ddd0b8',
										borderRadius: '8px',
										background: '#fdf9f1',
									}}
								>
									{allProducts.length === 0 && (
										<span style={{ fontSize: '0.82rem', color: '#9a8a6a' }}>
											Loading products…
										</span>
									)}
									{allProducts
										.filter(
											(p) => p.section !== 'bundles' && p.id !== Number(id),
										)
										.map((p) => {
											const checked = bundleItems.includes(p.id);
											return (
												<button
													key={p.id}
													type="button"
													onClick={() => {
														setBundleItems((prev) =>
															checked
																? prev.filter((id) => id !== p.id)
																: [...prev, p.id],
														);
													}}
													style={{
														padding: '0.35rem 0.7rem',
														borderRadius: 8,
														border: checked
															? '2px solid #e6a900'
															: '1px solid #ddd0b8',
														background: checked ? '#fff8e6' : '#fff',
														fontSize: '0.82rem',
														cursor: 'pointer',
														fontWeight: checked ? 700 : 500,
														color: checked ? '#6b4f18' : '#4a3d1e',
													}}
												>
													{checked ? '✓ ' : ''}
													{p.title}
												</button>
											);
										})}
								</div>
								<span className="ap-field-hint">
									Click products to include them in this styled look. (
									{bundleItems.length} selected)
								</span>
							</div>
						)}
						<div className="ap-field-row">
							<div className="ap-field">
								<label htmlFor="stock">Stock</label>
								<input
									id="stock"
									type="number"
									min="0"
									value={form.stock}
									disabled={variants.length > 0}
									onChange={(e) => updateField('stock', e.target.value)}
								/>
								<span className="ap-field-hint">
									{variants.length > 0
										? 'Stock is managed per size below.'
										: 'How many units are available.'}
								</span>
							</div>
							<div className="ap-field">
								<label>Featured</label>
								<label className="ap-checkbox">
									<input
										type="checkbox"
										checked={!!form.is_featured}
										onChange={(e) =>
											updateField('is_featured', e.target.checked)
										}
									/>
									Show as featured
								</label>
							</div>
						</div>

						<div className="ap-form-actions">
							<button
								className="ap-btn primary"
								type="button"
								onClick={handleSaveBasics}
								disabled={isSaving}
							>
								{isSaving
									? 'Saving...'
									: isEdit
										? 'Save Changes'
										: 'Create Product'}
							</button>
						</div>
					</div>

					{isEdit && (
						<>
							<div className="ap-card" style={{ marginTop: '1.25rem' }}>
								<h3>Gallery</h3>
								<p className="ap-field-hint" style={{ margin: 0 }}>
									First upload becomes the primary image. You can change it any
									time. Max 10 images per upload, 8MB each.
								</p>

								<div
									className={'ap-dropzone' + (isDragOver ? ' drag' : '')}
									onClick={() =>
										fileInputRef.current && fileInputRef.current.click()
									}
									onDragOver={(e) => {
										e.preventDefault();
										setIsDragOver(true);
									}}
									onDragLeave={() => setIsDragOver(false)}
									onDrop={(e) => {
										e.preventDefault();
										setIsDragOver(false);
										handleFiles(e.dataTransfer.files);
									}}
								>
									<strong>Click or drop images here</strong>
									JPG, PNG or WEBP
									<input
										ref={fileInputRef}
										type="file"
										multiple
										accept="image/*"
										onChange={(e) => handleFiles(e.target.files)}
									/>
								</div>

								{isUploading && (
									<div className="ap-upload-progress">
										<i className="fas fa-spinner fa-spin"></i>
										Uploading to Cloudinary...
									</div>
								)}

								{images.length === 0 ? (
									<div className="ap-variant-empty">
										No images yet. Upload one to make this product visible.
									</div>
								) : (
									<div className="ap-image-grid">
										{images.map((img) => (
											<div
												key={img.id}
												className={
													'ap-image-tile' +
													(img.is_primary ? ' is-primary' : '')
												}
											>
												<img src={img.url} alt={img.alt || ''} />
												{img.is_primary && (
													<span className="ap-image-tile-badge">Primary</span>
												)}
												<div className="ap-image-tile-actions">
													{!img.is_primary && (
														<button
															type="button"
															onClick={() => handleSetPrimary(img.id)}
															title="Set as primary"
														>
															<i className="fas fa-star"></i>
														</button>
													)}
													<button
														type="button"
														className="danger"
														onClick={() => handleDeleteImage(img.id)}
														title="Delete image"
													>
														<i className="fas fa-trash"></i>
													</button>
												</div>
											</div>
										))}
									</div>
								)}
							</div>

							<div className="ap-card" style={{ marginTop: '1.25rem' }}>
								<h3>Sizes &amp; Stock</h3>

								{suggest.length === 0 ? (
									<div className="ap-variant-empty">
										This category has no sizes. Stock is managed on the product
										level (above).
									</div>
								) : (
									<>
										<p className="ap-field-hint" style={{ margin: 0 }}>
											Click a size to add it. Once a size is added, stock is
											managed per size.
										</p>
										<div className="ap-size-grid">
											{suggest.map((s) => {
												const exists = variants.some((v) => v.size === s);
												return (
													<button
														key={s}
														type="button"
														className={
															'ap-size-chip' + (exists ? ' active' : '')
														}
														disabled={exists}
														onClick={() => handleAddVariant(s)}
													>
														{exists ? `✓ ${s}` : s}
													</button>
												);
											})}
										</div>

										{variants.length > 0 && (
											<div style={{ marginTop: '0.75rem' }}>
												{variants.map((v) => (
													<div className="ap-variant-row" key={v.id}>
														<span className="ap-variant-size">{v.size}</span>
														<input
															className="ap-variant-input"
															type="number"
															min="0"
															value={v.stock}
															onChange={(e) =>
																handleUpdateVariant(v.id, {
																	stock: Number(e.target.value) || 0,
																})
															}
															aria-label={`Stock for size ${v.size}`}
														/>
														<input
															className="ap-variant-sku"
															type="text"
															placeholder="SKU (optional)"
															value={v.sku || ''}
															onChange={(e) =>
																handleUpdateVariant(v.id, {
																	sku: e.target.value,
																})
															}
															aria-label={`SKU for size ${v.size}`}
														/>
														<button
															className="ap-btn danger icon-only"
															type="button"
															title="Remove size"
															onClick={() =>
																handleDeleteVariant(
																	v.id,
																	v.size,
																	Number(v.stock || 0),
																)
															}
														>
															<i className="fas fa-times"></i>
														</button>
													</div>
												))}
												<div className="ap-variant-total">
													<span>Total stock across sizes</span>
													<strong>{totalVariantStock}</strong>
												</div>
											</div>
										)}
									</>
								)}
							</div>
						</>
					)}
				</div>

				<aside>
					<div className="ap-side-card">
						<h4>Summary</h4>
						<div className="ap-side-stat">
							<span>Status</span>
							<strong>{isEdit ? 'Editing' : 'New'}</strong>
						</div>
						<div className="ap-side-stat">
							<span>Price</span>
							<strong>
								{form.price ? formatNaira(Number(form.price)) : '—'}
							</strong>
						</div>
						<div className="ap-side-stat">
							<span>Category</span>
							<strong>{form.category || 'none'}</strong>
						</div>
						<div className="ap-side-stat">
							<span>Stock</span>
							<strong>{stockLabel}</strong>
						</div>
						<div className="ap-side-stat">
							<span>Images</span>
							<strong>{images.length}</strong>
						</div>
						<div className="ap-side-stat">
							<span>Sizes</span>
							<strong>{variants.length}</strong>
						</div>
						{form.section === 'bundles' && (
							<div className="ap-side-stat">
								<span>Bundle items</span>
								<strong>{bundleItems.length}</strong>
							</div>
						)}
						{slug && (
							<div className="ap-side-stat">
								<span>Slug</span>
								<strong style={{ wordBreak: 'break-all', fontSize: '0.78rem' }}>
									/{slug}
								</strong>
							</div>
						)}
					</div>

					<div className="ap-side-card" style={{ marginTop: '1rem' }}>
						<h4>Tips</h4>
						<p style={{ margin: 0, fontSize: '0.82rem', color: '#6b5d3e' }}>
							• Save the basics first, then upload images.
							<br />• The first image uploaded becomes the primary one.
							<br />• Changing the category updates the available sizes.
						</p>
					</div>
				</aside>
			</div>

			{toast && <div className={`ap-toast ${toast.type}`}>{toast.text}</div>}
		</div>
	);
}

export default AdminProductFormPage;

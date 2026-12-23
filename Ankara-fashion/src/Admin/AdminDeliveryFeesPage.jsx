import { useEffect, useState } from 'react';
import { adminFetch } from './AdminApi';
import './AdminDeliveryFees.css';

function AdminDeliveryFeesPage() {
	const [zones, setZones] = useState([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState('');
	const [toast, setToast] = useState(null);
	const [editing, setEditing] = useState(null); // {id, name, description, fee, is_active}
	const [isCreating, setIsCreating] = useState(false);
	const [newZone, setNewZone] = useState({
		name: '',
		description: '',
		fee: '',
	});
	const [saving, setSaving] = useState(false);

	useEffect(() => {
		loadZones();
	}, []);

	async function loadZones() {
		setLoading(true);
		setError('');
		try {
			const res = await adminFetch('/delivery-zones/admin');
			if (!res.ok || !res.data) {
				setError('Could not load zones.');
				return;
			}
			setZones(res.data.zones || []);
		} catch (e) {
			console.error(e);
			setError('Could not reach the server.');
		} finally {
			setLoading(false);
		}
	}

	function showToast(type, text) {
		setToast({ type, text });
		setTimeout(() => setToast(null), 3000);
	}

	function startEdit(zone) {
		setEditing({ ...zone });
		setIsCreating(false);
	}

	function startCreate() {
		setNewZone({ name: '', description: '', fee: '' });
		setIsCreating(true);
		setEditing(null);
	}

	async function saveEdit() {
		if (!editing) return;
		if (!editing.name || editing.name.length < 2) {
			showToast('error', 'Zone name is required.');
			return;
		}
		if (!Number.isFinite(Number(editing.fee)) || Number(editing.fee) < 0) {
			showToast('error', 'Fee must be 0 or more.');
			return;
		}
		setSaving(true);
		try {
			const res = await adminFetch('/delivery-zones/admin/' + editing.id, {
				method: 'PATCH',
				body: JSON.stringify({
					name: editing.name.trim(),
					description: editing.description?.trim() || null,
					fee: Number(editing.fee),
					is_active: !!editing.is_active,
				}),
			});
			if (!res.ok) {
				showToast('error', (res.data && res.data.error) || 'Could not save.');
				return;
			}
			showToast('success', 'Zone updated.');
			setEditing(null);
			await loadZones();
		} catch (e) {
			showToast('error', 'Could not reach the server.');
		} finally {
			setSaving(false);
		}
	}

	async function saveNew() {
		if (!newZone.name || newZone.name.length < 2) {
			showToast('error', 'Zone name is required.');
			return;
		}
		if (!Number.isFinite(Number(newZone.fee)) || Number(newZone.fee) < 0) {
			showToast('error', 'Fee must be 0 or more.');
			return;
		}
		setSaving(true);
		try {
			const res = await adminFetch('/delivery-zones/admin', {
				method: 'POST',
				body: JSON.stringify({
					name: newZone.name.trim(),
					description: newZone.description?.trim() || null,
					fee: Number(newZone.fee),
				}),
			});
			if (!res.ok) {
				showToast('error', (res.data && res.data.error) || 'Could not create.');
				return;
			}
			showToast('success', 'Zone created.');
			setIsCreating(false);
			await loadZones();
		} catch (e) {
			showToast('error', 'Could not reach the server.');
		} finally {
			setSaving(false);
		}
	}

	async function toggleActive(zone) {
		try {
			const res = await adminFetch('/delivery-zones/admin/' + zone.id, {
				method: 'PATCH',
				body: JSON.stringify({ is_active: !zone.is_active }),
			});
			if (!res.ok) {
				showToast('error', 'Could not toggle.');
				return;
			}
			await loadZones();
		} catch (e) {
			showToast('error', 'Could not reach the server.');
		}
	}

	async function deleteZone(zone) {
		if (!window.confirm(`Delete "${zone.name}"? This cannot be undone.`))
			return;
		try {
			const res = await adminFetch('/delivery-zones/admin/' + zone.id, {
				method: 'DELETE',
			});
			if (!res.ok) {
				showToast('error', 'Could not delete.');
				return;
			}
			showToast('success', 'Zone deleted.');
			await loadZones();
		} catch (e) {
			showToast('error', 'Could not reach the server.');
		}
	}

	return (
		<div className="df-page">
			<div className="df-page-head">
				<div>
					<h1 className="admin-page-title">Delivery Fees</h1>
					<p className="admin-page-subtitle">
						Manage delivery zones and fees. Changes apply instantly to
						customers.
					</p>
				</div>
				<button
					className="df-btn df-btn-primary"
					type="button"
					onClick={startCreate}
				>
					+ Add Zone
				</button>
			</div>

			{error && (
				<div className="auth-error" role="alert">
					{error}
				</div>
			)}

			{loading && zones.length === 0 && (
				<p className="df-empty">Loading zones…</p>
			)}

			{isCreating && (
				<div className="df-card df-edit-card">
					<h3>New Delivery Zone</h3>
					<div className="df-form-row">
						<div className="df-field">
							<label>Name</label>
							<input
								type="text"
								value={newZone.name}
								onChange={(e) =>
									setNewZone({ ...newZone, name: e.target.value })
								}
								placeholder="e.g. Lagos Island"
							/>
						</div>
						<div className="df-field df-field-narrow">
							<label>Fee (₦)</label>
							<input
								type="number"
								min="0"
								value={newZone.fee}
								onChange={(e) =>
									setNewZone({ ...newZone, fee: e.target.value })
								}
								placeholder="3000"
							/>
						</div>
					</div>
					<div className="df-field">
						<label>Description (optional)</label>
						<input
							type="text"
							value={newZone.description}
							onChange={(e) =>
								setNewZone({ ...newZone, description: e.target.value })
							}
							placeholder="Areas covered: VI, Ikoyi, Lekki..."
						/>
					</div>
					<div className="df-edit-actions">
						<button
							className="df-btn"
							type="button"
							onClick={() => setIsCreating(false)}
						>
							Cancel
						</button>
						<button
							className="df-btn df-btn-primary"
							type="button"
							onClick={saveNew}
							disabled={saving}
						>
							{saving ? 'Saving…' : 'Create Zone'}
						</button>
					</div>
				</div>
			)}

			{zones.length > 0 && (
				<div className="df-table-wrap">
					<table className="df-table">
						<thead>
							<tr>
								<th>Zone</th>
								<th style={{ width: 130 }}>Fee</th>
								<th style={{ width: 110 }}>Active</th>
								<th style={{ width: 170 }}>Actions</th>
							</tr>
						</thead>
						<tbody>
							{zones.map((z) => (
								<>
									<tr key={z.id}>
										<td>
											<div className="df-zone-name">{z.name}</div>
											{z.description && (
												<div className="df-zone-desc">{z.description}</div>
											)}
										</td>
										<td>
											<strong className="df-fee">
												{Number(z.fee) === 0
													? 'Free'
													: `₦${Number(z.fee).toLocaleString()}`}
											</strong>
										</td>
										<td>
											<button
												type="button"
												className={`df-toggle ${z.is_active ? 'active' : ''}`}
												onClick={() => toggleActive(z)}
											>
												{z.is_active ? 'Active' : 'Inactive'}
											</button>
										</td>
										<td>
											<div className="df-row-actions">
												<button
													type="button"
													className="df-btn df-btn-small"
													onClick={() => startEdit(z)}
												>
													Edit
												</button>
												<button
													type="button"
													className="df-btn df-btn-small df-btn-danger"
													onClick={() => deleteZone(z)}
												>
													Delete
												</button>
											</div>
										</td>
									</tr>

									{editing && editing.id === z.id && (
										<tr key={z.id + '-edit'}>
											<td colSpan={4}>
												<div className="df-inline-edit">
													<div className="df-form-row">
														<div className="df-field">
															<label>Name</label>
															<input
																type="text"
																value={editing.name}
																onChange={(e) =>
																	setEditing({
																		...editing,
																		name: e.target.value,
																	})
																}
															/>
														</div>
														<div className="df-field df-field-narrow">
															<label>Fee (₦)</label>
															<input
																type="number"
																min="0"
																value={editing.fee}
																onChange={(e) =>
																	setEditing({
																		...editing,
																		fee: e.target.value,
																	})
																}
															/>
														</div>
													</div>
													<div className="df-field">
														<label>Description</label>
														<input
															type="text"
															value={editing.description || ''}
															onChange={(e) =>
																setEditing({
																	...editing,
																	description: e.target.value,
																})
															}
														/>
													</div>
													<div className="df-edit-actions">
														<button
															className="df-btn"
															type="button"
															onClick={() => setEditing(null)}
														>
															Cancel
														</button>
														<button
															className="df-btn df-btn-primary"
															type="button"
															onClick={saveEdit}
															disabled={saving}
														>
															{saving ? 'Saving…' : 'Save Changes'}
														</button>
													</div>
												</div>
											</td>
										</tr>
									)}
								</>
							))}
						</tbody>
					</table>
				</div>
			)}

			{toast && <div className={`df-toast ${toast.type}`}>{toast.text}</div>}
		</div>
	);
}

export default AdminDeliveryFeesPage;

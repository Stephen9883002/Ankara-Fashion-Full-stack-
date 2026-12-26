import { useState, useEffect } from 'react';
import './App.css';
import './Admin/Admin.css';
import Navbar from './components/layout/Navbar.jsx';
import Hero from './components/sections/Hero.jsx';
import Categories from './components/sections/Categories.jsx';
import Featured from './components/sections/Featured.jsx';
import BestSeller from './components/sections/BestSeller.jsx';
import Gallery from './components/sections/Gallery.jsx';
import NewArrival from './components/sections/NewArrival.jsx';
import AboutBrand from './components/sections/AboutBrand.jsx';
import TrustSection from './components/sections/TrustSection.jsx';
import WhyUs from './components/sections/WhyUs.jsx';
import CategoryProducts from './components/sections/CategoryProducts.jsx';
import Footer from './components/layout/Footer.jsx';
import CardPanel from './components/modals/CardPanel.jsx';
import CheckoutModal from './components/modals/CheckoutModal.jsx';
import AuthModal from './components/modals/AuthModal.jsx';
import product from './data/product.js';
import OrderComfirmation from './components/modals/OrderComfirmation.jsx';
import TrackOrderModal from './components/modals/TrackOrderModal.jsx';
import MyOrdersModal from './components/modals/MyOrders.jsx';
import { Routes, Route, useLocation } from 'react-router-dom';
import AccountPage from './components/pages/AccountPage.jsx';
import AdminLogin from './Admin/AdminLogin.jsx';
import AdminRoute from './Admin/AdminRoute.jsx';
import AdminLayout from './Admin/AdminLayout.jsx';
import AdminPlaceholder from './Admin/AdminPlaceholder.jsx';
import { Navigate } from 'react-router-dom';
import AdminOrdersPage from './Admin/AdminOrdersPage.jsx';
import AdminOrderDetailPage from './Admin/AdminOrderDetailsPage.jsx';
import AdminUsersPage from './Admin/AdminUsersPage.jsx';
import AdminAnalyticsPage from './Admin/AdminAnalyticsPage.jsx';
import AdminSettingsPage from './Admin/AdminSettingsPage.jsx';
import { API_URL } from './config';
import AdminProductsPage from './Admin/AdminProductsPage';
import AdminProductFormPage from './Admin/AdminProductFormPage';
import CategoryPage from './components/pages/CategoryPage';
import ProductDetailPage from './components/pages/ProductDetailPage';
import SearchPage from './components/pages/SearchPage';
import ContactSection from './components/sections/ContactSection';
import AdminDeliveryFeesPage from './Admin/AdminDeliveryFeesPage';
import OpayReturnPage from './components/pages/OpayReturnPage';
import SupportChat from './components/support/SupportChat';
import ForgotPasswordPage from './components/pages/ForgotPasswordPage';
import ResetPasswordPage from './components/pages/ResetPasswordPage';
import FAQSection from './components/sections/FAQSection.jsx';
import { Analytics } from '@vercel/analytics/react';

const ORGANIZATION_SCHEMA = {
	'@context': 'https://schema.org',
	'@type': 'Organization',
	name: 'Ankara Fashion',
	url: 'https://ankarafashion.vercel.app',
	logo: 'https://ankarafashion.vercel.app/img/ANK-LOGO.PNG',
	description:
		'Premium Nigerian Ankara fashion — dresses, menswear, womenswear, shoes, jewelry, bags, watches.',
	address: {
		'@type': 'PostalAddress',
		addressLocality: 'Lagos',
		addressCountry: 'NG',
	},
	contactPoint: {
		'@type': 'ContactPoint',
		telephone: '+234-701-951-8494',
		contactType: 'customer service',
		areaServed: 'NG',
		availableLanguage: ['en'],
	},
	sameAs: [
		// Add your social URLs — uncomment and fill when ready
		// 'https://www.instagram.com/ankarafashion',
		// 'https://www.tiktok.com/@ankarafashion',
		// 'https://www.facebook.com/ankarafashion',
	],
};
function readSavedSession(key) {
	return localStorage.getItem(key) || sessionStorage.getItem(key);
}
function App() {
	const [activeCategory, setActiveCategory] = useState('');
	const [scrollSignal, setScrollSignal] = useState(0);
	const [searchTerm, setSearchTerm] = useState('');
	const [scrollTarget, setScrollTarget] = useState(null);
	const [cartItems, setCartItems] = useState([]);
	const [isCartOpen, setIsCartOpen] = useState(false);
	const [completedOrder, setCompletedOrder] = useState(null);
	const [isTrackOrderOpen, setIsTrackOrderOpen] = useState(false);
	const cartTotal = cartItems.reduce(
		(total, item) => total + item.numericPrice * item.qty,
		0,
	);
	const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
	const [checkoutItems, setCheckoutItems] = useState([]);
	const [authView, setAuthView] = useState(null);
	const location = useLocation();
	// Backend start Here
	const [serverProducts, setServerProducts] = useState([]);
	const [checkoutFromCart, setCheckoutFromCart] = useState(true);
	const [currentUser, setCurrentUser] = useState(() => {
		try {
			const saved = readSavedSession('ankaraUser');
			return saved ? JSON.parse(saved) : null;
		} catch {
			return null;
		}
	});
	const [authToken, setAuthToken] = useState(() =>
		readSavedSession('ankaraToken'),
	);
	const [isMyOrdersOpen, setIsMyOrdersOpen] = useState(false);

	function clearSavedSession() {
		localStorage.removeItem('ankaraUser');
		localStorage.removeItem('ankaraToken');
		sessionStorage.removeItem('ankaraUser');
		sessionStorage.removeItem('ankaraToke');
	}

	function handleProfileUpdated(user) {
		const storage = localStorage.getItem('ankaraUser')
			? localStorage
			: sessionStorage;
		storage.setItem('ankaraUser', JSON.stringify(user));
		setCurrentUser(user);
	}

	function handleLoginSuccess(user, token, rememberMe) {
		clearSavedSession();

		const storage = rememberMe ? localStorage : sessionStorage;
		storage.setItem('ankaraUser', JSON.stringify(user));
		storage.setItem('ankaraToken', token);
		setCurrentUser(user);
		setAuthToken(token);
	}

	function handleLogout() {
		clearSavedSession();
		setCurrentUser(null);
		setAuthToken(null);
	}

	function openCheckoutFromCart() {
		if (cartItems.length === 0) {
			alert('Your cart is Empty');
			return;
		}
		setCheckoutItems(cartItems);
		setCheckoutFromCart(false);
		setIsCheckoutOpen(true);
		setIsCartOpen(false);
	}
	function closeCheckout() {
		setIsCheckoutOpen(false);
	}
	function openCheckoutWithItem(product) {
		// Bundles: pass multiple products (the bundle items) into checkout at once
		if (Array.isArray(product.items) && product.items.length > 0) {
			const lines = product.items.map((it, idx) => ({
				...it,
				id: it.variantId
					? `${it.productId}-${it.variantId}`
					: it.id || `bundle-${idx}`,
				qty: 1,
				numericPrice: it.price,
			}));
			setCheckoutItems(lines);
			setCheckoutFromCart(false);
			setIsCheckoutOpen(true);
			return;
		}

		// Single product — existing behavior
		const numericPrice = product.price;
		const id = product.variantId
			? `${product.productId}-${product.variantId}`
			: product.id;

		setCheckoutItems([{ ...product, id, qty: 1, numericPrice }]);
		setCheckoutFromCart(true);
		setIsCheckoutOpen(true);
	}
	function clearCart() {
		setCartItems([]);
	}

	function toggleCart() {
		setIsCartOpen((prev) => !prev);
	}
	function addToCart(newItem) {
		setCartItems((prevItems) => {
			const numericPrice = newItem.price;

			// Unique key: product id + variant id (or just product id)
			const key = newItem.variantId
				? `${newItem.productId}-${newItem.variantId}`
				: String(newItem.id);

			const existing = prevItems.find((item) => {
				const itemKey = item.variantId
					? `${item.productId}-${item.variantId}`
					: String(item.id);
				return itemKey === key;
			});

			if (existing) {
				return prevItems.map((item) => {
					const itemKey = item.variantId
						? `${item.productId}-${item.variantId}`
						: String(item.id);
					return itemKey === key ? { ...item, qty: item.qty + 1 } : item;
				});
			}

			// Ensure consistent id shape — use the composite key
			return [...prevItems, { ...newItem, id: key, qty: 1, numericPrice }];
		});
	}
	function increaseQty(id) {
		setCartItems((prevItems) =>
			prevItems.map((item) =>
				item.id === id ? { ...item, qty: item.qty + 1 } : item,
			),
		);
	}

	function decreaseQty(id) {
		setCartItems((prevItems) => {
			const updated = prevItems.map((item) =>
				item.id === id ? { ...item, qty: item.qty - 1 } : item,
			);
			return updated.filter((item) => item.qty > 0);
		});
	}

	function handleSearch(term) {
		setSearchTerm(term);
		const matches = product.filter((p) =>
			p.title.toLowerCase().includes(term.toLowerCase()),
		);
		if (matches.length === 0) {
			alert('No Products found Matching Your Search.');
		}
	}
	useEffect(() => {
		if (!searchTerm) {
			setScrollTarget(null);
			return;
		}
		const match = product.find((p) =>
			p.title.toLowerCase().includes(searchTerm.toLowerCase()),
		);
		if (match) {
			if (match.section === 'category') {
				setActiveCategory(match.category);
			}
			setScrollTarget(match.id);
		} else {
			setScrollTarget(null);
		}
	}, [searchTerm]);

	useEffect(() => {
		if (!scrollTarget) return;
		const el = document.getElementById(`product-${scrollTarget}`);
		if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
	}, [scrollTarget, activeCategory]);

	useEffect(() => {
		async function loadProducts() {
			try {
				const response = await fetch(`${API_URL}/products`);
				if (!response.ok) throw new Error('Server error: ' + response.status);
				const data = await response.json();
				console.log(data);
				console.log(
					data[0].statusText,
					data[0].statusClass,
					data[0].section,
					data[0].category,
				);
				setServerProducts(data);
			} catch (error) {
				console.error('Failed to load products:', error);
			}
		}
		loadProducts();
	}, []);

	function handleCategoryClick(id) {
		setActiveCategory(id);
		setScrollSignal((prev) => prev + 1);
	}

	return (
		<>
			<Routes>
				{/* ===== HOME PAGE ===== */}
				<Route
					path="/"
					element={
						<>
							<script
								type="application/ld+json"
								dangerouslySetInnerHTML={{
									__html: JSON.stringify(ORGANIZATION_SCHEMA),
								}}
							/>

							<Navbar
								onSearch={handleSearch}
								cartItems={cartItems}
								onToggleCart={toggleCart}
								onSetAuthView={setAuthView}
								onOpenTrackOrder={() => setIsTrackOrderOpen(true)}
								currentUser={currentUser}
								onLogout={handleLogout}
								onOpenMyOrders={() => setIsMyOrdersOpen(true)}
							/>
							<Hero />

							<Categories onCategoryClick={handleCategoryClick} />
							<NewArrival
								onBuyNow={openCheckoutWithItem}
								searchTerm={searchTerm}
								onAddToCart={addToCart}
								products={serverProducts}
							/>
							<BestSeller
								onBuyNow={openCheckoutWithItem}
								searchTerm={searchTerm}
								onAddToCart={addToCart}
								products={serverProducts}
							/>
							<Gallery />
							<Featured
								searchTerm={searchTerm}
								onAddToCart={addToCart}
								onBuyNow={openCheckoutWithItem}
								products={serverProducts}
							/>

							<AboutBrand />
							<ContactSection />
							<FAQSection />
							<TrustSection />

							<WhyUs />
							<CategoryProducts
								activeCategory={activeCategory}
								scrollSignal={scrollSignal}
								searchTerm={searchTerm}
								onAddToCart={addToCart}
								onBuyNow={openCheckoutWithItem}
								products={serverProducts}
							/>

							<Footer />
						</>
					}
				/>

				{/* ===== CATEGORY PAGE (with Navbar + cart handlers) ===== */}
				<Route
					path="/category/:slug"
					element={
						<>
							<Navbar
								onSearch={handleSearch}
								cartItems={cartItems}
								onToggleCart={toggleCart}
								onSetAuthView={setAuthView}
								onOpenTrackOrder={() => setIsTrackOrderOpen(true)}
								currentUser={currentUser}
								onLogout={handleLogout}
								onOpenMyOrders={() => setIsMyOrdersOpen(true)}
							/>
							<CategoryPage
								onAddToCart={addToCart}
								onBuyNow={openCheckoutWithItem}
							/>
						</>
					}
				/>
				<Route path="/forgot-password" element={<ForgotPasswordPage />} />
				<Route path="/reset-password" element={<ResetPasswordPage />} />
				<Route
					path="/search"
					element={
						<SearchPage
							onAddToCart={addToCart}
							onBuyNow={openCheckoutWithItem}
							cartItems={cartItems}
							onToggleCart={toggleCart}
							onSetAuthView={setAuthView}
							onOpenTrackOrder={() => setIsTrackOrderOpen(true)}
							currentUser={currentUser}
							onLogout={handleLogout}
							onOpenMyOrders={() => setIsMyOrdersOpen(true)}
						/>
					}
				/>

				{/* ===== PRODUCT DETAIL PAGE (with Navbar + cart handlers) ===== */}
				<Route
					path="/product/:slug"
					element={
						<>
							<Navbar
								onSearch={handleSearch}
								cartItems={cartItems}
								onToggleCart={toggleCart}
								onSetAuthView={setAuthView}
								onOpenTrackOrder={() => setIsTrackOrderOpen(true)}
								currentUser={currentUser}
								onLogout={handleLogout}
								onOpenMyOrders={() => setIsMyOrdersOpen(true)}
							/>
							<ProductDetailPage
								onAddToCart={addToCart}
								onBuyNow={openCheckoutWithItem}
							/>
						</>
					}
				/>
				<Route path="/opay/return" element={<OpayReturnPage />} />

				{/* ===== ACCOUNT PAGE ===== */}
				<Route
					path="/account"
					element={
						<AccountPage
							currentUser={currentUser}
							authToken={authToken}
							onLogout={handleLogout}
							onProfileUpdated={handleProfileUpdated}
						/>
					}
				/>

				{/* ===== ADMIN LOGIN ===== */}
				<Route path="/admin/login" element={<AdminLogin />} />

				{/* ===== ADMIN PANEL ===== */}
				<Route
					path="/admin"
					element={
						<AdminRoute>
							<AdminLayout />
						</AdminRoute>
					}
				>
					<Route index element={<AdminOrdersPage />} />
					<Route path="users" element={<AdminUsersPage />} />
					<Route path="orders/:id" element={<AdminOrderDetailPage />} />
					<Route path="analytics" element={<AdminAnalyticsPage />} />
					<Route path="settings" element={<AdminSettingsPage />} />
					<Route path="products" element={<AdminProductsPage />} />
					<Route path="products/new" element={<AdminProductFormPage />} />
					<Route path="products/:id/edit" element={<AdminProductFormPage />} />
					<Route path="*" element={<Navigate to="/admin" replace />} />
					<Route path="delivery-fees" element={<AdminDeliveryFeesPage />} />
				</Route>
			</Routes>

			{/* ===== GLOBAL MODALS — visible on every storefront page (NOT admin) ===== */}
			{!location.pathname.startsWith('/admin') && (
				<>
					<CardPanel
						cartItems={cartItems}
						isCartOpen={isCartOpen}
						onToggleCart={toggleCart}
						onIncreaseQty={increaseQty}
						onDecreaseQty={decreaseQty}
						cartTotal={cartTotal}
						onOpenCheckout={openCheckoutFromCart}
					/>
					<CheckoutModal
						isCheckoutOpen={isCheckoutOpen}
						checkoutItems={checkoutItems}
						onClose={closeCheckout}
						onOrderComplete={setCompletedOrder}
						onClearCart={clearCart}
						currentUser={currentUser}
						authToken={authToken}
						checkoutFromCart={checkoutFromCart}
					/>
					<OrderComfirmation
						order={completedOrder}
						onClose={() => setCompletedOrder(null)}
					/>
					<TrackOrderModal
						isOpen={isTrackOrderOpen}
						onClose={() => setIsTrackOrderOpen(false)}
					/>
					<AuthModal
						onSetAuthView={setAuthView}
						onLoginSuccess={handleLoginSuccess}
						authView={authView}
					/>
					<SupportChat />
				</>
			)}
			<Analytics />
		</>
	);
}
export default App;

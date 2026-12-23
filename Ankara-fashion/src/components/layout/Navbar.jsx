import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import './brand-navbar.css';

function Navbar(props) {
	const [inputValue, setInputValue] = useState('');
	const [isMenuOpen, setIsMenuOpen] = useState(false);

	const cartCount = props.cartItems
		? props.cartItems.reduce((total, item) => total + item.qty, 0)
		: 0;
	const navWrapperRef = useRef(null);
	const navigate = useNavigate();

	useEffect(() => {
		function handleOutsideClick(e) {
			if (
				isMenuOpen &&
				navWrapperRef.current &&
				!navWrapperRef.current.contains(e.target)
			) {
				setIsMenuOpen(false);
			}
		}
		document.addEventListener('mousedown', handleOutsideClick);
		return () => {
			document.removeEventListener('mousedown', handleOutsideClick);
		};
	}, [isMenuOpen]);

	useEffect(() => {
		if (isMenuOpen) {
			document.body.style.overflow = 'hidden';
		} else {
			document.body.style.overflow = '';
		}
		return () => {
			document.body.style.overflow = '';
		};
	}, [isMenuOpen]);

	function handleSectionNav(e, sectionId) {
		e.preventDefault();
		setIsMenuOpen(false);
		navigate('/');
		setTimeout(() => {
			document
				.getElementById(sectionId)
				?.scrollIntoView({ behavior: 'smooth' });
		}, 100);
	}

	function triggerSearch() {
		if (props.onSearch) {
			props.onSearch(inputValue);
		}
	}

	const firstName = props.currentUser?.fullName?.split(' ')[0] || 'Account';

	return (
		<header className="ankara-brand-header">
			<div className="ankara-nav-shell">
				<div className="ankara-nav-container">
					{/* Top Row Header */}
					<div className="ankara-main-nav-row">
						{/* Left: Mobile Hamburger + Brand Logo */}
						<div className="ankara-nav-left">
							<button
								className="ankara-mobile-hamburger-trigger"
								type="button"
								aria-label="Open menu"
								aria-expanded={isMenuOpen}
								onClick={(e) => {
									e.stopPropagation();
									setIsMenuOpen(true);
								}}
							>
								<span className="material-icons-sharp">menu</span>
							</button>

							<div className="ankara-logo-frame">
								<a
									href="#hero"
									onClick={(e) => handleSectionNav(e, 'hero')}
									aria-label="Ankara Fashion Home"
								>
									<img src="/img/ANK-LOGO.PNG" alt="Ankara Fashion Logo" />
								</a>
							</div>
						</div>

						{/* Center: Expanded Desktop Search Bar */}
						<div className="ankara-search-wrapper desktop-search-only">
							<span
								className="material-icons-sharp ankara-search-leading-icon"
								aria-hidden="true"
							>
								search
							</span>
							<input
								type="text"
								className="ankara-search-input"
								placeholder="Search Ankara fabrics, dresses, shoes, bags..."
								aria-label="Search products"
								value={inputValue}
								onChange={(e) => setInputValue(e.target.value)}
								onKeyDown={(e) => {
									if (e.key === 'Enter') {
										e.preventDefault();
										navigate(
											'/search?q=' + encodeURIComponent(inputValue.trim()),
										);
									}
								}}
							/>
							{inputValue && (
								<button
									type="button"
									className="ankara-search-clear-btn"
									aria-label="Clear search"
									onClick={() =>
										navigate(
											'/search?q=' + encodeURIComponent(inputValue.trim()),
										)
									}
								>
									<span className="material-icons-sharp">close</span>
								</button>
							)}
							<button
								className="ankara-search-action-btn"
								type="button"
								aria-label="Execute Search"
								onClick={triggerSearch}
							>
								<span className="material-icons-sharp">arrow_forward</span>
							</button>
						</div>

						{/* Right: Clean Links + Auth & Cart Cluster (Desktop) */}
						<div className="ankara-nav-right desktop-actions-only">
							<nav
								className="ankara-desktop-nav-links"
								aria-label="Main navigation"
							>
								<a href="#about" onClick={(e) => handleSectionNav(e, 'about')}>
									About
								</a>
								<a
									href="#contact"
									onClick={(e) => handleSectionNav(e, 'contact')}
								>
									Contact
								</a>
							</nav>

							<span className="ankara-nav-divider" aria-hidden="true" />

							<div className="ankara-action-cluster">
								{props.currentUser ? (
									<>
										<span className="ankara-account-greeting-span">
											Hi, <strong>{firstName}</strong>
										</span>
										<button
											className="ankara-account-profile-btn is-gold"
											type="button"
											onClick={() => navigate('/account')}
										>
											<span className="material-icons-sharp">
												account_circle
											</span>
											<span>Account</span>
										</button>
									</>
								) : (
									<>
										<button
											className="ankara-account-profile-btn is-subtle"
											type="button"
											onClick={props.onOpenTrackOrder}
										>
											<span className="material-icons-sharp">
												local_shipping
											</span>
											<span>Track</span>
										</button>
										<button
											className="ankara-account-profile-btn is-gold"
											type="button"
											onClick={() => props.onSetAuthView('signup')}
										>
											<span className="material-icons-sharp">person_add</span>
											<span>Join</span>
										</button>
									</>
								)}

								<button
									className="ankara-premium-cart-btn"
									type="button"
									aria-label="Open Shopping Bag"
									onClick={props.onToggleCart}
								>
									<span className="material-icons-sharp">shopping_bag</span>
									<span className="cart-btn-label">Cart</span>
									<span className="ankara-cart-numeric-badge">{cartCount}</span>
								</button>
							</div>
						</div>

						{/* Mobile Right Shortcuts: Quick Account + Cart */}
						<div className="ankara-mobile-right-actions">
							<button
								className="ankara-mobile-icon-btn"
								type="button"
								aria-label={props.currentUser ? 'My Account' : 'Sign In / Join'}
								onClick={() => {
									if (props.currentUser) {
										navigate('/account');
									} else {
										props.onSetAuthView('signup');
									}
								}}
							>
								<span className="material-icons-sharp">
									{props.currentUser ? 'account_circle' : 'person_outline'}
								</span>
							</button>

							<button
								className="ankara-mobile-cart-shortcut-trigger"
								type="button"
								aria-label="Open Cart"
								onClick={props.onToggleCart}
							>
								<span className="material-icons-sharp">shopping_bag</span>
								<span className="ankara-cart-numeric-badge">{cartCount}</span>
							</button>
						</div>
					</div>

					{/* Integrated Mobile Search Bar (Inside Navbar — Never on Hero) */}
					<div className="ankara-mobile-search-row">
						<div className="ankara-search-wrapper mobile-search-only">
							<span
								className="material-icons-sharp ankara-search-leading-icon"
								aria-hidden="true"
							>
								search
							</span>
							<input
								type="text"
								className="ankara-search-input"
								placeholder="Search fabrics, outfits, shoes, bags..."
								aria-label="Search products"
								value={inputValue}
								onChange={(e) => setInputValue(e.target.value)}
								onKeyDown={(e) => {
									if (e.key === 'Enter') {
										e.preventDefault();
										navigate(
											'/search?q=' + encodeURIComponent(inputValue.trim()),
										);
									}
								}}
							/>
							{inputValue && (
								<button
									type="button"
									className="ankara-search-clear-btn"
									aria-label="Clear search"
									onClick={() =>
										navigate(
											'/search?q=' + encodeURIComponent(inputValue.trim()),
										)
									}
								>
									<span className="material-icons-sharp">close</span>
								</button>
							)}
							<button
								className="ankara-search-action-btn"
								type="button"
								aria-label="Search"
								onClick={triggerSearch}
							>
								<span className="material-icons-sharp">arrow_forward</span>
							</button>
						</div>
					</div>
				</div>
			</div>

			{/* Backdrop Overlay */}
			{isMenuOpen && (
				<div
					className="ankara-drawer-backdrop"
					aria-hidden="true"
					onClick={() => setIsMenuOpen(false)}
				/>
			)}

			{/* Mobile Slide-Out Drawer */}
			<aside
				ref={navWrapperRef}
				className={`ankara-mobile-sidebar-drawer ${isMenuOpen ? 'is-drawer-open' : ''}`}
				aria-label="Mobile Navigation Drawer"
			>
				<div className="ankara-drawer-header">
					<img
						src="/img/ANK-LOGO.PNG"
						alt="Ankara Fashion"
						className="ankara-drawer-logo"
					/>
					<button
						className="ankara-drawer-dismiss-btn"
						type="button"
						aria-label="Close menu"
						onClick={() => setIsMenuOpen(false)}
					>
						<span className="material-icons-sharp">close</span>
					</button>
				</div>

				{props.currentUser && (
					<div className="ankara-drawer-user-card">
						<span className="material-icons-sharp">account_circle</span>
						<div>
							<span className="ankara-drawer-welcome">Welcome back</span>
							<strong className="ankara-drawer-username">
								{props.currentUser.fullName || 'Valued Shopper'}
							</strong>
						</div>
					</div>
				)}
				<nav
					className="ankara-drawer-links-stack"
					aria-label="Mobile Navigation List"
				>
					<a href="#hero" onClick={(e) => handleSectionNav(e, 'hero')}>
						<span className="material-icons-sharp">home</span>
						<span>Home</span>
					</a>
					<a href="#about" onClick={(e) => handleSectionNav(e, 'about')}>
						<span className="material-icons-sharp">info</span>
						<span>About Us</span>
					</a>
					<a href="#contact" onClick={(e) => handleSectionNav(e, 'contact')}>
						<span className="material-icons-sharp">mail</span>
						<span>Contact Us</span>
					</a>
					<button
						type="button"
						className="ankara-drawer-link-btn"
						onClick={() => {
							setIsMenuOpen(false);
							props.onOpenTrackOrder();
						}}
					>
						<span className="material-icons-sharp">local_shipping</span>
						<span>Track Order</span>
					</button>
				</nav>

				<div className="ankara-drawer-auth-footprint">
					{props.currentUser ? (
						<button
							className="ankara-account-profile-btn is-gold is-full"
							type="button"
							onClick={() => {
								setIsMenuOpen(false);
								navigate('/account');
							}}
						>
							<span className="material-icons-sharp">manage_accounts</span>
							<span>My Account</span>
						</button>
					) : (
						<>
							<button
								className="ankara-account-profile-btn is-gold is-full"
								type="button"
								onClick={() => {
									setIsMenuOpen(false);
									props.onSetAuthView('signup');
								}}
							>
								<span className="material-icons-sharp">person_add</span>
								<span>Create Account</span>
							</button>
							<button
								className="ankara-account-profile-btn is-subtle is-full"
								type="button"
								onClick={() => {
									setIsMenuOpen(false);
									props.onSetAuthView('login');
								}}
							>
								<span className="material-icons-sharp">login</span>
								<span>Sign In</span>
							</button>
						</>
					)}
				</div>
			</aside>
		</header>
	);
}

export default Navbar;

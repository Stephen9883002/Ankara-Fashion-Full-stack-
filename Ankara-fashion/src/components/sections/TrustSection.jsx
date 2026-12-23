import TrustCard from './TrustCard';
import './trust-section.css';

const icons = {
	lock: (
		<svg
			viewBox="0 0 24 24"
			width="28"
			height="28"
			fill="none"
			stroke="currentColor"
			strokeWidth="1.8"
			strokeLinecap="round"
			strokeLinejoin="round"
		>
			<rect x="4" y="11" width="16" height="10" rx="2" />
			<path d="M8 11V8a4 4 0 0 1 8 0v3" />
			<circle cx="12" cy="16" r="1.4" fill="currentColor" />
		</svg>
	),
	truck: (
		<svg
			viewBox="0 0 24 24"
			width="28"
			height="28"
			fill="none"
			stroke="currentColor"
			strokeWidth="1.8"
			strokeLinecap="round"
			strokeLinejoin="round"
		>
			<path d="M3 7h11v10H3z" />
			<path d="M14 10h4l3 3v4h-7" />
			<circle cx="7.5" cy="17.5" r="1.8" />
			<circle cx="17.5" cy="17.5" r="1.8" />
		</svg>
	),
	return: (
		<svg
			viewBox="0 0 24 24"
			width="28"
			height="28"
			fill="none"
			stroke="currentColor"
			strokeWidth="1.8"
			strokeLinecap="round"
			strokeLinejoin="round"
		>
			<path d="M4 8h11a4 4 0 0 1 0 8H8" />
			<path d="M8 4L4 8l4 4" />
		</svg>
	),
	star: (
		<svg
			viewBox="0 0 24 24"
			width="28"
			height="28"
			fill="none"
			stroke="currentColor"
			strokeWidth="1.8"
			strokeLinejoin="round"
		>
			<path d="M12 3l2.7 5.7 6.3.9-4.5 4.4 1 6.3L12 17.5 6.5 20.3l1-6.3L3 9.6l6.3-.9z" />
		</svg>
	),
};

function TrustSection() {
	return (
		<section className="trust-section" id="reviews">
			<div className="section-title">
				<h2>Shop With Confidence</h2>
				<p>Your satisfaction and security are our priority.</p>
			</div>

			<div className="trust-grid">
				<TrustCard
					icon={icons.lock}
					title="Secure Payments"
					description="Protected transactions with trusted payment methods."
				/>
				<TrustCard
					icon={icons.truck}
					title="Fast Delivery"
					description="Reliable shipping to your doorstep."
				/>
				<TrustCard
					icon={icons.return}
					title="Fast Return"
					description="Hassle-free return process for eligible products."
				/>
				<TrustCard
					icon={icons.star}
					title="Quality Guaranteed"
					description="Carefully selected fashion pieces and accessories."
				/>
			</div>
		</section>
	);
}

export default TrustSection;

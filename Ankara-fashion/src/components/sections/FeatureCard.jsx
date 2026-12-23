function FeatureCard({ title, description }) {
	return (
		<div className="fcard">
			<h3 className="fcard-title">{title}</h3>
			<p className="fcard-desc">{description}</p>
		</div>
	);
}

export default FeatureCard;

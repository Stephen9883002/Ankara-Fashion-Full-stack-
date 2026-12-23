function TrustCard({ icon, title, description }) {
	return (
		<div className="tcard">
			<div className="tcard-icon">{icon}</div>
			<h3 className="tcard-title">{title}</h3>
			<p className="tcard-desc">{description}</p>
		</div>
	);
}

export default TrustCard;

function CategoryCard(props) {
	function handleOpen() {
		if (props.onCategoryClick) {
			props.onCategoryClick(props.categoryId);
		}
	}

	return (
		<article
			className="category-card"
			onClick={handleOpen}
			role="button"
			tabIndex={0}
			aria-label={`Explore ${props.title}`}
			onKeyDown={(e) => {
				if (e.key === 'Enter' || e.key === ' ') {
					e.preventDefault();
					handleOpen();
				}
			}}
		>
			<div className="category-card-media">
				<img src={props.image} alt={props.title} loading="lazy" />
				<div className="category-card-scrim" aria-hidden="true" />
			</div>

			<div className="category-card-overlay">
				<div className="category-card-text">
					<h3>{props.title}</h3>
					<span className="category-card-cta">
						<span>Explore</span>
						<span className="material-icons-sharp" aria-hidden="true">
							arrow_forward
						</span>
					</span>
				</div>
			</div>
		</article>
	);
}

export default CategoryCard;

import { useNavigate } from 'react-router-dom';
import './gallery-lookbook.css';

const LOOKBOOK_ITEMS = [
	{
		id: 'look-1',
		image: './img/dress 1e.jpeg',
		title: 'Aso-Ebi & Couture',
		tag: 'Ankara & Weeding',
		categorySlug: 'ankara',
		featured: true,
	},
	{
		id: 'look-2',
		image: './img/dress 1d.AVIF',
		title: 'Modern Dress',
		tag: 'Trending',
		categorySlug: 'modern',
	},
	{
		id: 'look-3',
		image: './img/hand bag 1c.WEBP',
		title: 'Evening Clutches',
		tag: 'Luxury Bags',
		categorySlug: 'bags',
	},
	{
		id: 'look-4',
		image: './img/shoe 2.jpeg',
		title: 'Street & Casual',
		tag: 'Footwear',
		categorySlug: 'shoes',
	},
	{
		id: 'look-5',
		image: './img/watch.PNG',
		title: 'Signature Timepieces',
		tag: 'Watches',
		categorySlug: 'watches',
	},
	{
		id: 'look-6',
		image: './img/jewel1a.jpeg',
		title: 'Statement Pieces',
		tag: 'Jewelry',
		categorySlug: 'jewelry',
	},
];

function Gallery() {
	const navigate = useNavigate();

	function handleLookClick(slug) {
		if (slug) {
			navigate('/category/' + encodeURIComponent(slug));
		}
	}

	return (
		<section className="social-gallery ankara-lookbook-rebrand" id="shopping">
			<div className="section-title">
				<span className="ankara-lookbook-eyebrow">Curated Style Guide</span>
				<h2>Shop The Look</h2>
				<p>Tap any editorial look to explore the matching collection.</p>
			</div>

			<div className="gallery-grid">
				{LOOKBOOK_ITEMS.map((item) => (
					<article
						key={item.id}
						className={`lookbook-tile ${item.featured ? 'is-featured' : ''}`}
						onClick={() => handleLookClick(item.categorySlug)}
						role="button"
						tabIndex={0}
						aria-label={`Shop ${item.title} (${item.tag})`}
						onKeyDown={(e) => {
							if (e.key === 'Enter' || e.key === ' ') {
								e.preventDefault();
								handleLookClick(item.categorySlug);
							}
						}}
					>
						<img src={item.image} alt={item.title} loading="lazy" />
						<div className="lookbook-scrim" aria-hidden="true" />

						<span className="lookbook-tag-pill">{item.tag}</span>

						<div className="lookbook-caption">
							<h3>{item.title}</h3>
							<span className="lookbook-action">
								<span>Shop Collection</span>
								<span className="material-icons-sharp" aria-hidden="true">
									arrow_outward
								</span>
							</span>
						</div>
					</article>
				))}
			</div>
		</section>
	);
}

export default Gallery;

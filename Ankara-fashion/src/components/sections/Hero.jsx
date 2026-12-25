import '../../components/sections/premium-hero.css';
import { useNavigate } from 'react-router-dom';

function Hero() {
	const navigate = useNavigate();

	function goToCategory(slug) {
		navigate('/category/' + slug);
	}

	function scrollToSection(sectionId) {
		const el = document.getElementById(sectionId);
		if (el) el.scrollIntoView({ behavior: 'smooth' });
	}

	const quickTags = [
		{ label: 'Ankara', slug: 'ankara' },
		{ label: 'Womenswear', slug: 'womenswear' },
		{ label: 'Menswear', slug: 'menswear' },
		{ label: 'Shoes', slug: 'shoes' },
		{ label: 'Bags', slug: 'bags' },
		{ label: 'Jewelry', slug: 'jewelry' },
		{ label: 'Watches', slug: 'watches' },
	];

	return (
		<section className="ankara-premium-hero-showcase" id="hero">
			<div className="ankara-hero-frame">
				<div className="ankara-hero-inner-content">
					<span className="ankara-hero-eyebrow">New Ankara Collection</span>
					<h1 className="ankara-hero-title-main">
						Fashion That Speaks For You
					</h1>
					<p className="ankara-hero-description">
						Discover premium fashion pieces, elegant styles and timeless outfits
						curated for every occasion.
					</p>
					<div className="ankara-hero-cta-group">
						<button
							className="ankara-hero-cta-action"
							type="button"
							onClick={() => scrollToSection('categories')}
						>
							<span>Shop With Style</span>
							<span className="material-icons-sharp" aria-hidden="true">
								arrow_forward
							</span>
						</button>
						<button
							className="ankara-hero-cta-secondary"
							type="button"
							onClick={() => scrollToSection('new')}
						>
							New Arrivals
						</button>
					</div>
					<div className="ankara-hero-tags" aria-label="Featured departments">
						{quickTags.map((tag) => (
							<button
								key={tag.slug}
								type="button"
								className="ankara-hero-tag-pill"
								onClick={() => goToCategory(tag.slug)}
							>
								{tag.label}
							</button>
						))}
					</div>
				</div>

				{/* <div className="ankara-hero-visual-pane" aria-hidden="true">
					<video
						className="ankara-hero-video"
						src="/video/lady.mp4"
						poster="/images/hero-fallback.jpg"
						autoPlay
						loop
						muted
						playsInline
						preload="auto"
					/>
					<div className="ankara-hero-visual-overlay" />
				</div> */}
				<div className="ankara-hero-visual-pane" aria-hidden="true">
					{/* Static image for mobile — LCP fast */}
					<picture className="ankara-hero-image-wrap">
						<source
							media="(max-width: 767px)"
							srcSet="/img/hero-fallback.jpeg"
							type="img/jpeg"
						/>
						<img
							className="ankara-hero-image"
							src="/img/hero-fallback.jpeg"
							alt="Ankara Fashion — Premium Nigerian Ankara Collection"
							fetchPriority="high"
							decoding="async"
						/>
					</picture>

					{/* Video for desktop only — avoids mobile LCP penalty */}
					<video
						className="ankara-hero-video"
						src="/video/videos.mp4"
						poster="/img/hero-fallback.JPEG"
						autoPlay
						loop
						muted
						playsInline
						preload="metadata"
					/>

					<div className="ankara-hero-visual-overlay" />
				</div>
			</div>
		</section>
	);
}

export default Hero;

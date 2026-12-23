import { useState, useRef, useEffect } from 'react';
import '../../components/sections/premium-hero.css';
import { useNavigate } from 'react-router-dom';

const HERO_VIDEOS = [
	'/video/video1.mp4.mp4',
	'/video/video1.mp4.mp4',
	'/video/video1.mp4.mp4',
];

function Hero() {
	const navigate = useNavigate();
	const [currentIndex, setCurrentIndex] = useState(0);
	const [isFading, setIsFading] = useState(false);
	const videoRef = useRef(null);

	function goToCategory(slug) {
		navigate('/category/' + slug);
	}

	function scrollToSection(sectionId) {
		const el = document.getElementById(sectionId);
		if (el) el.scrollIntoView({ behavior: 'smooth' });
	}

	function handleVideoEnd() {
		setIsFading(true);
		setTimeout(() => {
			setCurrentIndex((prev) => (prev + 1) % HERO_VIDEOS.length);
			setIsFading(false);
		}, 300);
	}

	useEffect(() => {
		if (videoRef.current) {
			videoRef.current.load();
			videoRef.current.play().catch(() => {});
		}
	}, [currentIndex]);

	// Each tag now goes directly to its real category page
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

				<div className="ankara-hero-visual-pane" aria-hidden="true">
					<video
						ref={videoRef}
						className={`ankara-hero-video ${isFading ? 'is-fading' : ''}`}
						src={HERO_VIDEOS[currentIndex]}
						autoPlay
						muted
						playsInline
						onEnded={handleVideoEnd}
					/>
					<div className="ankara-hero-visual-overlay" />
				</div>
			</div>
		</section>
	);
}

export default Hero;

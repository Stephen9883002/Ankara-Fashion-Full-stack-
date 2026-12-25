import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import CategoryCard from '../sections/CategoryCard';
import { API_URL } from '../../config';
import './categories-rebrand.css';

const CATEGORY_IMAGES = {
	womenswear: './img/img 1A.WEBP',
	menswear: './img/men.PNG',
	shoes: './img/shoe.jpeg',
	jewelry: './img/necklace 1a.jpeg',
	bags: './img/hand bag 1A.jpeg',
	watches: './img/watch.jpg',
	ankara: './img/ladies top 1a.jpeg',

	corporate: './image/local 1 (4).jpeg',
	party: './image/local 1 (4).jpeg',
	senate: './image/local 1 (4).jpeg',
	wedding: './image/local 1 (1).jpeg',
};

function Categories() {
	const [categories, setCategories] = useState([]);
	const [error, setError] = useState('');
	const navigate = useNavigate();

	useEffect(() => {
		let ignore = false;

		async function loadCategories() {
			try {
				const res = await fetch(`${API_URL}/categories`);
				if (!res.ok) throw new Error('Failed to load categories');
				const data = await res.json();
				if (ignore) return;
				const list = Array.isArray(data) ? data : data.categories || [];
				setCategories(list);
			} catch (e) {
				if (ignore) return;
				console.error(e);
				setError('Could not load categories.');
			}
		}

		loadCategories();
		return () => {
			ignore = true;
		};
	}, []);

	function handleCategoryClick(slug) {
		navigate('/category/' + encodeURIComponent(slug));
	}

	if (error) {
		return (
			<section className="categories ankara-categories-rebrand" id="categories">
				<div className="section-title">
					<span className="ankara-cat-eyebrow">Curated Departments</span>
					<h2>Shop Categories</h2>
					<p>{error}</p>
				</div>
			</section>
		);
	}

	return (
		<section className="categories ankara-categories-rebrand" id="categories">
			<div className="section-title">
				<span className="ankara-cat-eyebrow">Curated Departments</span>
				<h2>Shop Categories</h2>
				<p>Discover our carefully selected fashion collections.</p>
			</div>

			<div className="category-grid">
				{categories
					.filter((cat) => !['party', 'senate', 'corporate'].includes(cat.slug))
					.map((cat) => (
						<CategoryCard
							key={cat.slug}
							image={CATEGORY_IMAGES[cat.slug] || './img/img 1A.WEBP'}
							title={cat.name}
							categoryId={cat.slug}
							onCategoryClick={handleCategoryClick}
						/>
					))}
			</div>
		</section>
	);
}

export default Categories;

import { useState } from 'react';
import './faq-section.css';

const FAQ_ITEMS = [
	{
		q: 'How long does delivery take in Lagos?',
		a: 'Lagos Island and Mainland Near — 1–2 business days. Mainland Far — 2–3 business days. Outside Lagos — 3–5 business days.',
	},
	{
		q: 'Can I pay on delivery?',
		a: 'Yes. Pay on Delivery is available after 3 successful orders. You can also pay with Paystack or OPay.',
	},
	{
		q: 'Do you deliver outside Lagos?',
		a: 'No at the moment we do not deliver outside lagos state but very soon  we will',
	},
	{
		q: 'What are your delivery fees?',
		a: 'Lagos Island ₦3,000. Lagos Mainland (Near) ₦3,500. Lagos Mainland (Far) ₦4,500. Outside Lagos ₦7,000. Pickup at Store is free.',
	},
	{
		q: 'Can I pick up my order in person?',
		a: 'Yes. Choose "Pickup at Store" at checkout for free pickup at our Lagos store.',
	},
];

const FAQ_SCHEMA = {
	'@context': 'https://schema.org',
	'@type': 'FAQPage',
	mainEntity: FAQ_ITEMS.map((item) => ({
		'@type': 'Question',
		name: item.q,
		acceptedAnswer: {
			'@type': 'Answer',
			text: item.a,
		},
	})),
};

function FAQSection() {
	const [openIdx, setOpenIdx] = useState(0);

	return (
		<section className="faq-section" id="faq">
			<script
				type="application/ld+json"
				dangerouslySetInnerHTML={{ __html: JSON.stringify(FAQ_SCHEMA) }}
			/>

			<div className="faq-shell">
				<div className="faq-header">
					<h2>Frequently Asked Questions</h2>
					<p>Everything you need to know about ordering from Ankara Fashion.</p>
				</div>

				<div className="faq-list">
					{FAQ_ITEMS.map((item, idx) => (
						<div
							key={idx}
							className={`faq-item ${openIdx === idx ? 'open' : ''}`}
						>
							<button
								className="faq-question"
								onClick={() => setOpenIdx(openIdx === idx ? -1 : idx)}
								aria-expanded={openIdx === idx}
							>
								<span>{item.q}</span>
								<span className="faq-icon">{openIdx === idx ? '−' : '+'}</span>
							</button>
							{openIdx === idx && (
								<div className="faq-answer">
									<p>{item.a}</p>
								</div>
							)}
						</div>
					))}
				</div>
			</div>
		</section>
	);
}

export default FAQSection;

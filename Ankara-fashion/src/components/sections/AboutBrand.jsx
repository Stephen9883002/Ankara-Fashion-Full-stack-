import { useState, useEffect } from 'react';
import './about-brand-rebrand.css';

function AboutBrand() {
	const [isPolicyOpen, setIsPolicyOpen] = useState(false);

	useEffect(() => {
		if (!isPolicyOpen) return;

		function handleKeyDown(e) {
			if (e.key === 'Escape') {
				setIsPolicyOpen(false);
			}
		}

		document.body.style.overflow = 'hidden';
		document.addEventListener('keydown', handleKeyDown);

		return () => {
			document.body.style.overflow = '';
			document.removeEventListener('keydown', handleKeyDown);
		};
	}, [isPolicyOpen]);

	return (
		<section className="about-brand ankara-about-rebrand" id="about">
			<div className="ankara-about-grid">
				{/* LEFT COLUMN: ABOUT ANKARA FASHION (No button) */}
				<div className="about-content ankara-editorial-card is-about">
					<span className="ankara-section-eyebrow">Our Story</span>
					<h2>About Ankara Fashion</h2>

					<p>
						Ankara Fashion is your premier destination for contemporary African
						style across{' '}
						<strong>
							Womenswear, Menswear, Shoes, Luxury Bags, Jewelry, and Watches
						</strong>
						. We craft and curate standout pieces from authentic prints and
						quality materials—blending rich cultural heritage with modern
						tailoring and everyday confidence.
					</p>

					<p>
						Whether you are dressing for a milestone celebration, an executive
						outing, or effortless weekend elegance, every piece in our
						collection is inspected for fit, finish, and lasting comfort.
					</p>

					<div className="ankara-about-pillars">
						<div className="ankara-pillar-item">
							<span className="material-icons-sharp" aria-hidden="true">
								verified
							</span>
							<span>Authentic Quality</span>
						</div>
						<div className="ankara-pillar-item">
							<span className="material-icons-sharp" aria-hidden="true">
								checkroom
							</span>
							<span>Curated Collections</span>
						</div>
						<div className="ankara-pillar-item">
							<span className="material-icons-sharp" aria-hidden="true">
								local_shipping
							</span>
							<span>Fast Delivery</span>
						</div>
					</div>
				</div>

				{/* RIGHT COLUMN: RETURN POLICY & PROCEDURE */}
				<div className="ankara-editorial-card is-policy">
					<span className="ankara-section-eyebrow">Shop With Confidence</span>
					<h2>Return Policy &amp; Procedure</h2>

					<p>
						We want you to love every item you order. If a ready-to-wear outfit,
						pair of shoes, or bag does not fit as expected or arrives with a
						defect, you may request an{' '}
						<strong>exchange or return within 7 days</strong> of delivery.
					</p>

					<ul className="ankara-policy-highlights">
						<li>
							<span className="material-icons-sharp" aria-hidden="true">
								check_circle
							</span>
							<span>
								Items must be unworn, unwashed, with original tags &amp; box
								intact
							</span>
						</li>
						<li>
							<span className="material-icons-sharp" aria-hidden="true">
								swap_horiz
							</span>
							<span>
								Fast size swaps for clothing &amp; footwear (subject to stock)
							</span>
						</li>
						<li>
							<span className="material-icons-sharp" aria-hidden="true">
								support_agent
							</span>
							<span>Simple 3-step initiation using your Order Number</span>
						</li>
					</ul>

					<div className="ankara-policy-actions">
						<button
							type="button"
							className="ankara-policy-btn"
							onClick={() => setIsPolicyOpen(true)}
						>
							<span>Read Full Policy</span>
							<span className="material-icons-sharp" aria-hidden="true">
								arrow_forward
							</span>
						</button>
					</div>
				</div>
			</div>

			{/* FULL RETURN POLICY & PROCEDURE MODAL */}
			{isPolicyOpen && (
				<div
					className="ankara-policy-modal-backdrop"
					role="dialog"
					aria-modal="true"
					aria-labelledby="ankara-policy-modal-title"
					onClick={() => setIsPolicyOpen(false)}
				>
					<div
						className="ankara-policy-modal"
						onClick={(e) => e.stopPropagation()}
					>
						<div className="ankara-policy-modal-header">
							<div>
								<span className="ankara-modal-eyebrow">
									Customer Care &amp; Protection
								</span>
								<h3 id="ankara-policy-modal-title">
									Return, Exchange &amp; Refund Policy
								</h3>
							</div>
							<button
								type="button"
								className="ankara-modal-close-btn"
								aria-label="Close return policy"
								onClick={() => setIsPolicyOpen(false)}
							>
								<span className="material-icons-sharp">close</span>
							</button>
						</div>

						<div className="ankara-policy-modal-body">
							<div className="ankara-policy-block">
								<h4>1. Return &amp; Exchange Window</h4>
								<p>
									You have <strong>7 calendar days</strong> from the date your
									order is delivered to initiate a return or size exchange.
									Requests submitted after 7 days cannot be processed.
								</p>
							</div>

							<div className="ankara-policy-block">
								<h4>2. Eligibility &amp; Item Condition</h4>
								<p>
									To qualify for a return or exchange, items must be in their
									original purchase condition:
								</p>
								<ul>
									<li>
										<strong>Clothing (Menswear &amp; Womenswear):</strong>{' '}
										Unworn, unwashed, free of perfume, makeup, or deodorant
										marks, with all original brand tags attached.
									</li>
									<li>
										<strong>Footwear (Shoes):</strong> Tried on indoors on a
										clean surface only, with zero sole scuffs and returned in
										the original branded shoebox.
									</li>
									<li>
										<strong>Bags &amp; Watches:</strong> Unused, with protective
										films, dust bags, and authenticity cards intact.
									</li>
								</ul>
							</div>

							<div className="ankara-policy-block">
								<h4>3. Non-Returnable Items</h4>
								<p>
									For hygiene and customization reasons, the following items
									cannot be returned unless received damaged or defective:
								</p>
								<ul>
									<li>Pierced earrings and intimate jewelry sets.</li>
									<li>
										Custom-tailored Ankara outfits or cut-to-length raw Ankara
										fabrics.
									</li>
									<li>Clearance or final-sale items marked non-returnable.</li>
								</ul>
							</div>

							<div className="ankara-policy-block">
								<h4>4. Step-by-Step Return Procedure</h4>
								<ol>
									<li>
										<strong>Submit Request:</strong> Contact our support team
										via the Contact section or WhatsApp within 7 days with your{' '}
										<strong>Order Number</strong>, reason for return, and clear
										photos if the item is defective.
									</li>
									<li>
										<strong>Approval &amp; Dispatch Instructions:</strong>{' '}
										Within 24 hours, our team will confirm eligibility and share
										return drop-off or rider pickup details (Lagos &amp;
										interstate courier options available).
									</li>
									<li>
										<strong>Quality Inspection:</strong> Once received at our
										facility, your item is inspected within{' '}
										<strong>1–2 business days</strong>.
									</li>
									<li>
										<strong>Exchange or Refund:</strong> Approved exchanges are
										dispatched immediately. Approved refunds are processed back
										to your original payment method or issued as store credit
										within <strong>3–5 business days</strong>.
									</li>
								</ol>
							</div>

							<div className="ankara-policy-note">
								<span className="material-icons-sharp" aria-hidden="true">
									info
								</span>
								<p>
									Return shipping fees are covered in full by Ankara Fashion if
									you received an incorrect, damaged, or defective item. For
									voluntary size or style changes, standard courier fees apply.
								</p>
							</div>
						</div>

						<div className="ankara-policy-modal-footer">
							<button
								type="button"
								className="ankara-policy-btn"
								onClick={() => setIsPolicyOpen(false)}
							>
								Got It
							</button>
						</div>
					</div>
				</div>
			)}
		</section>
	);
}

export default AboutBrand;

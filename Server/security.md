COPY FROM HERE:

I built a fashion e-commerce web app for Ankara Fashion. The website is almost ready for products and customers.

I need you to do a full SECURITY, SCALABILITY, PERFORMANCE, and RELIABILITY audit before launch. I know 100% prevention is impossible, but I want to reduce risk and detect attacks early.

MY CURRENT SETUP:
 •  Customers data collected: Full Name, Email, Phone Number, Home Address, Order details
 •  Payment Gateway: Paystack (only one for now)
 •  Email Service: Brevo (Sendinblue) for order confirmation, password reset, notifications
 •  Passwords: Stored as hashes (check my implementation)
 •  Goal: Launch to real customers soon

1. SECURITY AUDIT - CUSTOMER DATA
 •  Review how I store and handle name, email, phone, address.
 •  Check for SQL Injection, XSS, CSRF, IDOR, Broken Access Control, Sensitive Data Exposure.
 •  Check if API endpoints leak customer data to other users.
 •  Check if admin routes, .env, debug mode, error messages, or backups are exposed.
 •  Check HTTPS, secure headers, cookies (HttpOnly, Secure, SameSite), CORS.
 •  Check file upload security if I allow product images.
 •  Check if customer data is encrypted at rest / in transit where needed.
 •  Tell me exactly what to fix, file by file, with code examples.

2. ACCOUNT SECURITY - PASSWORDS & LOGIN
 •  Audit my password hashing. Is it using bcrypt / Argon2id with proper cost? Is it salted? Can it stand against brute-force / rainbow table attacks?
 •  Check login security: What happens on too many failed tries? Do I have rate limiting, account lockout, CAPTCHA, or progressive delay?
 •  Check for brute-force, credential stuffing, and session hijacking protection.
 •  Check password reset flow: Are tokens secure, expiring, single-use, and not leaked in URL logs?
 •  Check session management: timeout, logout, token invalidation after password change.
 •  Recommend a complete login protection system.

3. SCALABILITY - 100, 200, 300, 500 CONCURRENT CUSTOMERS
 •  What happens when 100, 200, 300, 500 customers are ordering at the same time?
 •  Will my database handle it or will it crash / lock / slow down?
 •  Check for N+1 queries, missing indexes, slow queries, unoptimized product listing / search / cart queries.
 •  Check for race conditions: 2 customers buying the last item, double-charging, double order creation, stock going negative.
 •  Check if I need database connection pooling, caching (Redis), queue jobs, pagination, and indexes.
 •  Give me a load test plan with tools (k6 / JMeter / Artillery) and expected results for 100, 300, 500 concurrent users.

4. PAYMENT - PAYSTACK SINGLE GATEWAY
 •  I only use Paystack now. Can Paystack handle 100-500 simultaneous checkouts?
 •  Audit my Paystack integration: Am I verifying transactions on server-side with webhook signature verification? Am I trusting frontend amount?
 •  Check for payment bypass, amount tampering, duplicate webhook processing, replay attacks.
 •  What happens if Paystack webhook is delayed or fails? Do I have retry, idempotency keys, and order status reconciliation?
 •  Should I add a fallback gateway? Recommend a strategy.

5. PERFORMANCE - FAST RESPONSE UNDER TRAFFIC
 •  Will my app crash if 100+ people refresh at the same time?
 •  Audit frontend loading: image optimization, lazy loading, caching, CDN, minification.
 •  Audit backend response time: API latency, caching for homepage / products, database caching.
 •  Recommend rate limiting for API, bot protection, and how to handle traffic spikes during promo / TikTok viral moment.

6. EMAIL SERVICE - BREVO API
 •  Can Brevo API endpoints handle our traffic when 500 orders happen at once?
 •  Check if I am sending emails synchronously (blocking checkout) or using queue / background jobs.
 •  Check for email rate limits, retries, failures, and bounce handling.
 •  Check Brevo API key security: Is it exposed in frontend? Is it in .env? Is it rotated?
 •  Check for email spoofing, header injection, and if my emails will land in spam.
 •  Recommend queue + retry + fallback if Brevo is down.

7. MONITORING & ATTACK DETECTION
 •  How do I detect attacks early? Recommend logging, alerts for: multiple failed logins, suspicious orders, high traffic from one IP, SQL injection attempts.
 •  Recommend tools for uptime monitoring, error tracking, and security monitoring.
 •  Create a checklist for what to monitor daily after launch.

DELIVERABLE I WANT:
 1.  Critical / High / Medium / Low issues list
 2.  For each issue: What is wrong, why it matters, exact code fix
 3.  Load test script and expected results
 4.  Final Pre-Launch Checklist I can tick off

Do not just give theory. Audit my actual code and give practical fixes.
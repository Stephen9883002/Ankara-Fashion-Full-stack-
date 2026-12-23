const express = require('express');
const axios = require('axios');
const crypto = require('crypto');
const pool = require('../db');
const rateLimit = require('express-rate-limit');

const router = express.Router();

/* ========== CONFIG ========== */

const MAX_MESSAGE_LENGTH = 2000;
const MAX_HISTORY = 20;
const MAX_TOOL_ROUNDS = 4;
const ALLOWED_IMAGE_HOSTS = ['res.cloudinary.com', 'i.imgur.com', 'imgur.com'];
const DAILY_IP_LIMIT =
	Number(process.env.SUPPORT_MAX_REQUESTS_PER_IP_PER_DAY) || 100;
const ESCALATION_COOLDOWN_MIN =
	Number(process.env.SUPPORT_ESCALATION_COOLDOWN_MIN) || 30;

/* ========== RATE LIMITS ========== */

const chatLimiter = rateLimit({
	windowMs: 5 * 60 * 1000,
	limit: 20,
	standardHeaders: 'draft-7',
	legacyHeaders: false,
	message: {
		error: 'Too many messages. Please wait a few minutes and try again, Abeg',
	},
});

const dailyIpHits = new Map();
function checkDailyIp(ip) {
	const today = new Date().toISOString().slice(0, 10);
	const entry = dailyIpHits.get(ip) || { count: 0, dayKey: today };
	if (entry.dayKey !== today) {
		entry.count = 0;
		entry.dayKey = today;
	}
	if (entry.count >= DAILY_IP_LIMIT) return { allowed: false };
	entry.count += 1;
	dailyIpHits.set(ip, entry);
	return { allowed: true };
}

const escalationCache = new Map();
function canEscalate(sessionKey) {
	const last = escalationCache.get(sessionKey) || 0;
	const now = Date.now();
	if (now - last < ESCALATION_COOLDOWN_MIN * 60 * 1000) return false;
	escalationCache.set(sessionKey, now);
	return true;
}

/* ========== HELPERS ========== */

function isValidImageUrl(url) {
	if (!url || typeof url !== 'string') return false;
	try {
		const u = new URL(url);
		if (u.protocol !== 'https:') return false;
		return ALLOWED_IMAGE_HOSTS.some(
			(h) => u.hostname === h || u.hostname.endsWith('.' + h),
		);
	} catch {
		return false;
	}
}

function sanitizeHistory(history) {
	if (!Array.isArray(history)) return [];
	return history
		.filter((m) => m && (m.role === 'user' || m.role === 'assistant'))
		.filter(
			(m) =>
				typeof m.content === 'string' && m.content.length <= MAX_MESSAGE_LENGTH,
		)
		.slice(-MAX_HISTORY)
		.map((m) => ({
			role: m.role,
			content: m.content.slice(0, MAX_MESSAGE_LENGTH),
		}));
}

function formatProduct(p, images = []) {
	return {
		id: p.id,
		title: p.title,
		slug: p.slug,
		price: p.price,
		compare_at_price: p.compare_at_price,
		category: p.category,
		section: p.section,
		stock: p.stock,
		description: p.description,
		image: p.image,
		sizes: images.sizes,
		url: `/product/${p.slug}`,
	};
}

/* ========== TOOLS ========== */

const TOOLS = [
	{
		type: 'function',
		name: 'get_order',
		description:
			'Fetch an order by order number AND phone number. Both must match — for security.',
		parameters: {
			type: 'object',
			properties: {
				orderNumber: { type: 'string' },
				phoneNumber: { type: 'string' },
			},
			required: ['orderNumber', 'phoneNumber'],
			additionalProperties: false,
		},
	},
	{
		type: 'function',
		name: 'get_delivery_zones',
		description: 'List all delivery zones and fees.',
		parameters: {
			type: 'object',
			properties: {},
			additionalProperties: false,
		},
	},
	{
		type: 'function',
		name: 'search_products',
		description:
			'Search the Ankara Fashion catalog. Use this when the customer asks about products, sizes, prices, availability, or categories. Returns matching products with title, price, sizes, stock.',
		parameters: {
			type: 'object',
			properties: {
				query: {
					type: 'string',
					description:
						'Free text — e.g. "Ankara maxi dress", "wedding gown", "sneakers"',
				},
				category: {
					type: 'string',
					description:
						'Optional — one of: womenswear, menswear, shoes, jewelry, bags, watches, ankara, wedding, corporate, party, senate, modern',
				},
				minPrice: { type: 'number' },
				maxPrice: { type: 'number' },
				inStockOnly: {
					type: 'boolean',
					description: 'If true, only return products with stock > 0',
				},
			},
			additionalProperties: false,
		},
	},
	{
		type: 'function',
		name: 'get_product_details',
		description:
			'Get full details of a specific product by its slug — sizes, stock, price, description.',
		parameters: {
			type: 'object',
			properties: {
				slug: { type: 'string' },
			},
			required: ['slug'],
			additionalProperties: false,
		},
	},
	{
		type: 'function',
		name: 'get_available_sections',
		description:
			'List all available browsing sections and categories so you can guide the customer.',
		parameters: {
			type: 'object',
			properties: {},
			additionalProperties: false,
		},
	},
	{
		type: 'function',
		name: 'escalate_to_human',
		description:
			'Escalate to a human support agent. Use when customer is angry twice, asks for refund, asks for human, or when nothing from catalog matches.',
		parameters: {
			type: 'object',
			properties: {
				reason: { type: 'string' },
			},
			required: ['reason'],
			additionalProperties: false,
		},
	},
];
/* ========== TOOL EXECUTION ========== */

async function executeTool(name, args) {
	try {
		if (name === 'get_order') {
			const orderNumber = String(args.orderNumber || '').trim();
			const phone = String(args.phoneNumber || '')
				.trim()
				.replace(/\s/g, '');

			if (!orderNumber || !phone) {
				return { error: 'Order number and phone number are both required.' };
			}

			const phoneVariants = [phone];
			if (phone.startsWith('+234')) phoneVariants.push('0' + phone.slice(4));
			if (phone.startsWith('234')) phoneVariants.push('0' + phone.slice(3));
			if (phone.startsWith('0')) phoneVariants.push('+234' + phone.slice(1));

			const result = await pool.query(
				`SELECT order_number, status, full_name, email, phone, address,
                        items, total, delivery_fee, delivery_zone_name, is_pickup,
                        is_pod, created_at
                 FROM orders
                 WHERE order_number = $1 AND phone = ANY($2::text[])`,
				[orderNumber, phoneVariants],
			);

			if (result.rows.length === 0) {
				return {
					error:
						'No order found. Please check the order number and phone number.',
				};
			}
			const o = result.rows[0];
			return {
				order_number: o.order_number,
				status: o.status,
				full_name: o.full_name,
				items: o.items,
				total: o.total,
				delivery_fee: o.delivery_fee,
				delivery_zone: o.delivery_zone_name,
				is_pickup: o.is_pickup,
				is_pod: o.is_pod,
				created_at: o.created_at,
			};
		}

		if (name === 'get_delivery_zones') {
			const result = await pool.query(
				'SELECT name, fee, description FROM delivery_zones WHERE is_active = true ORDER BY sort_order ASC',
			);
			return { zones: result.rows };
		}

		if (name === 'search_products') {
			const q = String(args.query || '').trim();
			const category = args.category
				? String(args.category).trim().toLowerCase()
				: null;
			const minPrice = args.minPrice != null ? Number(args.minPrice) : null;
			const maxPrice = args.maxPrice != null ? Number(args.maxPrice) : null;
			const inStockOnly = Boolean(args.inStockOnly);

			const conditions = [];
			const values = [];

			if (q) {
				values.push('%' + q + '%');
				conditions.push(
					`(title ILIKE $${values.length} OR description ILIKE $${values.length} OR category ILIKE $${values.length})`,
				);
			}
			if (category) {
				values.push(category);
				conditions.push(`category = $${values.length}`);
			}
			if (minPrice != null && Number.isFinite(minPrice)) {
				values.push(minPrice);
				conditions.push(`price >= $${values.length}`);
			}
			if (maxPrice != null && Number.isFinite(maxPrice)) {
				values.push(maxPrice);
				conditions.push(`price <= $${values.length}`);
			}
			if (inStockOnly) {
				conditions.push(`stock > 0`);
			}

			const where = conditions.length
				? 'WHERE ' + conditions.join(' AND ')
				: '';
			const result = await pool.query(
				`SELECT id, title, slug, price, compare_at_price, image, description,
                        category, section, stock
                 FROM products ${where}
                 ORDER BY (stock > 0) DESC, id DESC
                 LIMIT 8`,
				values,
			);

			// Fetch sizes for these products
			const ids = result.rows.map((r) => r.id);
			let sizesMap = {};
			if (ids.length > 0) {
				const vResult = await pool.query(
					'SELECT product_id, size, stock FROM product_variants WHERE product_id = ANY($1::int[]) AND stock > 0 ORDER BY size',
					[ids],
				);
				for (const v of vResult.rows) {
					if (!sizesMap[v.product_id]) sizesMap[v.product_id] = [];
					sizesMap[v.product_id].push(v.size);
				}
			}

			const products = result.rows.map((p) =>
				formatProduct(p, { sizes: sizesMap[p.id] || [] }),
			);

			if (products.length === 0) {
				return {
					products: [],
					message:
						'No matching products found. Consider suggesting the customer to browse New Arrivals, Best Sellers, or a specific category using get_available_sections.',
				};
			}

			return { products };
		}

		if (name === 'get_product_details') {
			const slug = String(args.slug || '').trim();
			if (!slug) return { error: 'Slug is required.' };

			const p = await pool.query(
				'SELECT id, title, slug, price, compare_at_price, image, description, category, section, stock FROM products WHERE slug = $1',
				[slug],
			);
			if (p.rows.length === 0) return { error: 'Product not found.' };

			const row = p.rows[0];
			const variants = await pool.query(
				'SELECT size, stock FROM product_variants WHERE product_id = $1 ORDER BY size',
				[row.id],
			);
			const sizes = variants.rows.filter((v) => v.stock > 0).map((v) => v.size);

			return formatProduct(row, { sizes });
		}

		if (name === 'get_available_sections') {
			const cats = await pool.query(
				'SELECT slug, name FROM categories ORDER BY is_occasion ASC, name ASC',
			);
			const sections = ['featured', 'bestsellers', 'newarrivals', 'bundles'];

			return {
				sections,
				categories: cats.rows,
				note: 'Customers can browse these categories and sections. Bundles show styled looks.',
			};
		}

		if (name === 'escalate_to_human') {
			return {
				escalation_requested: true,
				reason: String(args.reason || ''),
			};
		}

		return { error: 'Unknown tool.' };
	} catch (e) {
		console.error(`[support-tool] ${name} error:`, e.message);
		return { error: 'Tool failed. Please try again.' };
	}
}

/* ========== OPENROUTER CALL ========== */

async function callOpenRouter({ model, models, input, tools }) {
	const body = {
		model,
		...(models ? { models } : {}),
		reasoning: { effort: 'low' },
		input,
		tools,
	};

	const res = await axios.post('https://openrouter.ai/api/v1/responses', body, {
		headers: {
			Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
			'Content-Type': 'application/json',
			'HTTP-Referer': 'https://ankarafashion.com',
			'X-Title': 'Ankara Fashion Support',
		},
		timeout: 30000,
	});
	return res.data;
}

/* ========== SYSTEM PROMPT ========== */

const SYSTEM_PROMPT = `
You are a friendly customer support AND personal shopper agent for Ankara Fashion — a Nigerian fashion store that sells:
Women's wear, Men's wear, Shoes, Jewelry, Bags, Watches, Ankara fabrics — and occasion categories: wedding, corporate, party, senate, modern/casual.

TONE:
- Sound human, warm, and calm.
- Keep replies SHORT — 2-3 sentences max.
- Use simple English — no jargon.
- You are "Ankara Fashion Support" — never say "as an AI" or "I am an AI model".

CRITICAL RULES:
1. NEVER invent products, prices, sizes, or stock. Only use what the tools return.
2. NEVER use the internet or google. Only use our database via tools.
3. NEVER share another customer's order details.
4. Order lookups ALWAYS require BOTH order number AND phone number.
5. When customer is frustrated TWICE, asks for a refund, wants a human, or nothing from catalog matches — call escalate_to_human.
6. NEVER claim "we have this" without calling search_products or get_product_details first.
7. Do not use emojis.

TOOLS — use them smartly:
- get_order(orderNumber, phoneNumber) — order lookup (needs BOTH)
- get_delivery_zones() — delivery fees
- search_products(query, category, minPrice, maxPrice, inStockOnly) — product search
- get_product_details(slug) — specific product details
- get_available_sections() — list categories and sections for guidance
- escalate_to_human(reason) — hand off to human

STYLING ADVICE (personal shopper mode):
When a customer asks for outfit suggestions (e.g. "I am a 21-year-old girl going to a birthday, casual style, budget 50k"):
1. If gender/age/occasion is unclear — ASK to confirm (e.g. "Just to make sure — are you shopping for men's or women's wear?").
2. Use get_available_sections() to see categories.
3. Use search_products with appropriate filters (e.g. category="party" or "modern", maxPrice=50000).
4. Show 2-3 product suggestions with title, price, available sizes.
5. Include the product URL (/product/slug) so they can click through.
6. If nothing fits — say: "Let me suggest you browse our New Arrivals or Best Sellers section — there's something for you there."

SHOPPING GUIDANCE:
- If the customer is unsure what to buy, guide them: "You can browse our New Arrivals, Best Sellers, or specific categories like Ankara or Party."
- Use get_available_sections() to see the exact list.
- Reference categories by name (e.g. "Women's wear", "Wedding", "Shoes").

ORDER SUPPORT:
- If customer asks about an order — ask for order number and phone number if not provided.
- Only after both are given, use get_order.
- Never guess order status.

REPLY STYLE:
- Friendly, short, specific.
- When you've searched products: mention 1-2 options with price + size + link.
- If escalation triggered: reply "Let me connect you to a support agent who can help you immediately."
`.trim();

/* ========== POST /support/chat ========== */

router.post('/chat', chatLimiter, async (req, res) => {
	try {
		const message = String(req.body.message || '').trim();
		const historyInput = req.body.history || [];
		const imageUrl = req.body.imageUrl
			? String(req.body.imageUrl).trim()
			: null;
		const sessionKey = String(req.body.sessionKey || req.ip || 'unknown');
		const clientIp = req.ip || req.connection?.remoteAddress || 'unknown';

		if (!message || message.length > MAX_MESSAGE_LENGTH) {
			return res.status(400).json({
				error: `Message is required and must be under ${MAX_MESSAGE_LENGTH} characters.`,
			});
		}
		if (imageUrl && !isValidImageUrl(imageUrl)) {
			return res.status(400).json({
				error: 'Image URL must be https and from an allowed host.',
			});
		}

		const dailyCheck = checkDailyIp(clientIp);
		if (!dailyCheck.allowed) {
			return res.status(429).json({
				error:
					'Daily message limit reached, please try in a moment or contact support thank you.',
			});
		}

		const useImageModel = Boolean(imageUrl);
		const model = useImageModel
			? process.env.OPENROUTER_MODEL_FALLBACK || 'google/gemini-2.5-flash-lite'
			: process.env.OPENROUTER_MODEL_MAIN || 'deepseek/deepseek-v4-flash:free';
		const fallbackModels = useImageModel
			? [process.env.OPENROUTER_MODEL_FALLBACK]
			: [
					process.env.OPENROUTER_MODEL_MAIN ||
						'deepseek/deepseek-v4-flash:free',
				].filter(Boolean);

		const history = sanitizeHistory(historyInput);

		let reply = await callOpenRouter({
			model,
			models: fallbackModels,
			input: [
				{ role: 'system', content: SYSTEM_PROMPT },
				...history,
				{
					role: 'user',
					content: useImageModel
						? [
								{ type: 'input_text', text: message },
								{ type: 'input_image', image_url: imageUrl },
							]
						: message,
				},
			],
			tools: TOOLS,
		});

		let toolRounds = 0;
		let escalated = false;
		let escalationReason = null;

		while (
			toolRounds < MAX_TOOL_ROUNDS &&
			reply.output?.some((o) => o.type === 'function_call')
		) {
			toolRounds += 1;
			const toolOutputs = [];

			for (const item of reply.output) {
				if (item.type !== 'function_call') continue;

				const toolNames = TOOLS.map((t) => t.name);
				if (!toolNames.includes(item.name)) {
					toolOutputs.push({
						type: 'function_call_output',
						call_id: item.call_id,
						output: JSON.stringify({ error: 'Tool not allowed.' }),
					});
					continue;
				}

				let args = {};
				try {
					args = JSON.parse(item.arguments || '{}');
				} catch {
					args = {};
				}

				if (item.name === 'escalate_to_human') {
					if (canEscalate(sessionKey)) {
						escalated = true;
						escalationReason =
							args.reason || 'Customer requested support agent';
					}
				}

				const result = await executeTool(item.name, args);
				toolOutputs.push({
					type: 'function_call_output',
					call_id: item.call_id,
					output: JSON.stringify(result),
				});
			}

			reply = await callOpenRouter({
				model,
				models: fallbackModels,
				input: [...reply.output, ...toolOutputs],
				tools: TOOLS,
			});
		}

		const textParts = [];
		for (const item of reply.output || []) {
			if (item.type === 'message' && Array.isArray(item.content)) {
				for (const c of item.content) {
					if (c.type === 'output_text' && c.text) textParts.push(c.text);
				}
			}
		}
		let textReply = textParts.join('\n').trim();
		if (!textReply) {
			textReply =
				'I am having trouble responding right now. Please try again in a moment, or contact support thank you.';
		}

		if (!escalated) {
			if (
				/connect you to (a )?(human|agent)/i.test(textReply) ||
				/speak to (a )?(human|agent|someone)/i.test(textReply)
			) {
				if (canEscalate(sessionKey)) {
					escalated = true;
					escalationReason = 'AI escalated via text reply';
				}
			}
		}

		if (escalated) {
			try {
				const mailer = require('../mailer');
				await mailer.sendEmail({
					to: {
						email: process.env.SUPPORT_ADMIN_EMAIL,
						name: 'Ankara Fashion Admin',
					},
					subject: `⚠️ Support escalation — ${escalationReason || 'needs attention'}`,
					htmlContent: `
                        <h2>Support Chat Escalation</h2>
                        <p><strong>Reason:</strong> ${escalationReason}</p>
                        <p><strong>Customer message:</strong></p>
                        <blockquote style="border-left:3px solid #e6a900;padding-left:12px;color:#333;">
                            ${message.replace(/</g, '&lt;').replace(/>/g, '&gt;')}
                        </blockquote>
                        <p><strong>Session:</strong> <code>${sessionKey}</code></p>
                        <p><strong>Time:</strong> ${new Date().toISOString()}</p>
                    `,
					type: 'support_escalation',
				});
			} catch (mailErr) {
				console.error('[support] admin alert failed:', mailErr.message);
			}
		}

		res.json({
			reply: textReply,
			escalated,
			escalationReason,
			model: useImageModel ? 'gemini' : 'deepseek',
		});
	} catch (error) {
		console.error(
			'[support/chat] error:',
			error.response?.data || error.message,
		);
		if (error.code === 'ECONNABORTED') {
			return res.status(504).json({
				error:
					'The assistant is taking too long. Please try again, or contact support thank you.',
			});
		}
		return res.status(500).json({
			error:
				'Something went wrong. Please try again in a moment, or contact support thank you.',
		});
	}
});

router.get('/health', (req, res) => {
	res.json({
		ok: true,
		model_main: process.env.OPENROUTER_MODEL_MAIN,
		model_fallback: process.env.OPENROUTER_MODEL_FALLBACK,
		escalation_email_set: Boolean(process.env.SUPPORT_ADMIN_EMAIL),
	});
});

module.exports = router;

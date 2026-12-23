const OPAY_ALLOWED_HOSTS = [
	'testapi.opaycheckout.com',
	'liveapi.opaycheckout.com',
];
function validateOpayConfig() {
	const required = [
		'OPAY_BASE_URL',
		'OPAY_MERCHANT_ID',
		'OPAY_PUBLIC_KEY',
		'OPAY_SECRET_KEY',
	];

	const missing = required.filter((k) => !process.env[k]);
	if (missing.length > 0) {
		throw new Error(
			`OPay config missing: ${missing.join(', ')}. Server cannot boot.`,
		);
	}

	const baseUrl = process.env.OPAY_BASE_URL.trim();

	// Must be HTTPS and an opaycheckout.com host — keys never go elsewhere
	if (!baseUrl.startsWith('https://')) {
		throw new Error(
			`OPAY_BASE_URL must use https:// (got: ${baseUrl}). Server cannot boot.`,
		);
	}

	let host;
	try {
		host = new URL(baseUrl).hostname;
	} catch {
		throw new Error(`OPAY_BASE_URL is not a valid URL: ${baseUrl}`);
	}

	if (!OPAY_ALLOWED_HOSTS.includes(host)) {
		throw new Error(
			`OPAY_BASE_URL host "${host}" is not an approved OPay host. Allowed: ${OPAY_ALLOWED_HOSTS.join(', ')}`,
		);
	}

	return {
		baseUrl: baseUrl.replace(/\/+$/, ''), // trim trailing slash
		merchantId: process.env.OPAY_MERCHANT_ID.trim(),
		publicKey: process.env.OPAY_PUBLIC_KEY.trim(),
		secretKey: process.env.OPAY_SECRET_KEY.trim(),
		country: process.env.OPAY_COUNTRY || 'NG',
		currency: process.env.OPAY_CURRENCY || 'NGN',
		expireMinutes: Number(process.env.OPAY_EXPIRE_MINUTES) || 30,
		timeoutMs: Number(process.env.OPAY_TIMEOUT_MS) || 30000,
	};
}

let cached = null;

function getOpayConfig() {
	if (!cached) cached = validateOpayConfig();
	return cached;
}

module.exports = { getOpayConfig, validateOpayConfig };

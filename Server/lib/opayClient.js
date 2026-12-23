'use strict';

const crypto = require('crypto');
const axios = require('axios');
const { getOpayConfig } = require('./opayConfig');

// OPay Nigeria: country is always NG and currency always NGN.
// Hardcoded on purpose, so an empty environment variable can never blank it out.
const COUNTRY = 'NG';
const CURRENCY = 'NGN';

const EXPECTED_CALLBACK_HOST = /(^|\.)opaycheckout\.com$/i;

// Errors never carry request headers or keys. Only safe fields are logged.
class OpayError extends Error {
	constructor(message, code) {
		super(message);
		this.name = 'OpayError';
		this.code = code;
	}
}

function signBody(bodyString, secretKey) {
	return crypto
		.createHmac('sha512', secretKey)
		.update(bodyString)
		.digest('hex');
}

// Sign the exact bytes we send. OPay verifies this signature against the body.
function signStatusRequest(bodyString, secretKey) {
	return signBody(bodyString, secretKey);
}

// Callback signature: HMAC-SHA3-512 over a fixed field string, keyed with the secret.
function verifyCallbackSignature(payload, receivedSignature, secretKey) {
	if (!payload || typeof receivedSignature !== 'string') return false;

	const signContent =
		`{Amount:"${payload.amount ?? ''}",` +
		`Currency:"${payload.currency ?? ''}",` +
		`Reference:"${payload.reference ?? ''}",` +
		`Refunded:${payload.refunded === true ? 't' : 'f'},` +
		`Status:"${payload.status ?? ''}",` +
		`Timestamp:"${payload.timestamp ?? ''}",` +
		`Token:"${payload.token ?? ''}",` +
		`TransactionID:"${payload.transactionId ?? ''}"}`;

	const expected = Buffer.from(
		crypto.createHmac('sha3-512', secretKey).update(signContent).digest('hex'),
		'utf8',
	);
	const received = Buffer.from(receivedSignature.toLowerCase(), 'utf8');

	if (received.length !== expected.length) return false;
	return crypto.timingSafeEqual(received, expected);
}

async function createCashierPayment({
	reference,
	amountKobo,
	returnUrl,
	callbackUrl,
	cancelUrl,
	customer,
	productName,
	productDescription,
}) {
	const cfg = getOpayConfig();

	const body = {
		country: COUNTRY,
		reference,
		amount: { total: amountKobo, currency: CURRENCY },
		returnUrl,
		callbackUrl,
		cancelUrl,
		expireAt: cfg.expireMinutes,
		product: {
			name: productName || 'School fees',
			description: productDescription || 'Payment for school fees',
		},
		userInfo: customer
			? {
					userName: customer.name || '',
					userEmail: customer.email || '',
					userMobile: customer.phone || '',
				}
			: undefined,
	};

	let response;
	try {
		response = await axios.post(
			`${cfg.baseUrl}/api/v1/international/cashier/create`,
			JSON.stringify(body),
			{
				headers: {
					'Content-Type': 'application/json',
					Authorization: `Bearer ${cfg.publicKey}`,
					MerchantId: cfg.merchantId,
				},
				timeout: cfg.timeoutMs,
			},
		);
	} catch (err) {
		console.error('[opay] create request failed:', err.code || 'network error');
		throw new OpayError('OPay payment could not be created.');
	}

	const data = response.data;
	if (!data || data.code !== '00000') {
		console.error(
			`[opay] create rejected code=${data?.code} message=${data?.message}`,
		);
		throw new OpayError('OPay payment could not be created.', data?.code);
	}

	const cashierUrl = data.data?.cashierUrl;
	if (typeof cashierUrl !== 'string') {
		throw new OpayError('OPay returned no checkout address.');
	}
	let host;
	try {
		const parsed = new URL(cashierUrl);
		if (parsed.protocol !== 'https:') throw new Error('not https');
		host = parsed.hostname;
	} catch {
		throw new OpayError('OPay returned an invalid checkout address.');
	}
	if (!EXPECTED_CALLBACK_HOST.test(host)) {
		throw new OpayError(
			'OPay returned a checkout address on an unexpected host.',
		);
	}

	return {
		cashierUrl,
		orderNo: data.data?.orderNo,
		reference: data.data?.reference || reference,
	};
}

async function queryCashierStatus(reference) {
	const cfg = getOpayConfig();

	const body = { country: COUNTRY, reference };

	// Send the exact string we signed, byte for byte.
	const bodyString = JSON.stringify(body);
	console.log('[opay] status body sent:', bodyString);
	const signature = signBody(bodyString, cfg.secretKey);

	let response;
	try {
		response = await axios.post(
			`${cfg.baseUrl}/api/v1/international/cashier/status`,
			bodyString,
			{
				headers: {
					'Content-Type': 'application/json',
					Authorization: `Bearer ${signature}`,
					MerchantId: cfg.merchantId,
				},
				timeout: cfg.timeoutMs,
			},
		);
	} catch (err) {
		console.error('[opay] status request failed:', err.code || 'network error');
		throw new OpayError('Could not verify payment status with OPay.');
	}

	const data = response.data;
	if (!data || data.code !== '00000' || !data.data) {
		console.error(
			`[opay] status rejected code=${data?.code} message=${data?.message}`,
		);
		throw new OpayError(
			'Could not verify payment status with OPay.',
			data?.code,
		);
	}

	return {
		status: data.data.status,
		amount: data.data.amount?.total,
		currency: data.data.amount?.currency,
		reference: data.data.reference,
		orderNo: data.data.orderNo,
		failureReason: data.data.failureReason || null,
	};
}

module.exports = {
	OpayError,
	createCashierPayment,
	queryCashierStatus,
	verifyCallbackSignature,
	signStatusRequest,
};

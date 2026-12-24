import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

const errorRate = new Rate('errors');
const productsLatency = new Trend('products_latency');
const categoriesLatency = new Trend('categories_latency');
const detailLatency = new Trend('detail_latency');

export const options = {
	stages: [
		{ duration: '30s', target: 50 },
		{ duration: '1m', target: 100 },
		{ duration: '2m', target: 100 },
		{ duration: '1m', target: 300 },
		{ duration: '2m', target: 300 },
		{ duration: '1m', target: 500 },
		{ duration: '2m', target: 500 },
		{ duration: '1m', target: 0 },
	],
	thresholds: {
		http_req_duration: ['p(95)<1500', 'p(99)<3000'],
		http_req_failed: ['rate<0.02'],
		errors: ['rate<0.02'],
	},
};

const BASE = __ENV.BASE_URL || 'http://localhost:3000';

export default function () {
	const productsRes = http.get(`${BASE}/products`);
	productsLatency.add(productsRes.timings.duration);
	const ok1 = check(productsRes, {
		'products status 200': (r) => r.status === 200,
		'products has content': (r) => r.body && r.body.length > 100,
	});
	if (!ok1) errorRate.add(1);

	const categoriesRes = http.get(`${BASE}/categories`);
	categoriesLatency.add(categoriesRes.timings.duration);
	const ok2 = check(categoriesRes, {
		'categories status 200': (r) => r.status === 200,
	});
	if (!ok2) errorRate.add(1);

	const detailRes = http.get(`${BASE}/product/elegant-dress`);
	detailLatency.add(detailRes.timings.duration);
	const ok3 = check(detailRes, {
		'product detail 200 or 404': (r) => r.status === 200 || r.status === 404,
	});
	if (!ok3) errorRate.add(1);

	const zonesRes = http.get(`${BASE}/delivery-zones`);
	const ok4 = check(zonesRes, {
		'zones status 200': (r) => r.status === 200,
	});
	if (!ok4) errorRate.add(1);

	sleep(1);
}

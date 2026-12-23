require('dotenv').config();
const mailer = require('./mailer');

(async () => {
	const test = {
		order_number: 'ANK-ORDER-TEST',
		full_name: 'Test',
		email: 'geoffreystephen988@gmail.com',
		phone: '+234 701',
		address: 'Lagos',
		total: 50000,
		items: [{ id: 1, title: 'Test', price: 50000, qty: 1, size: 'M' }],
	};

	console.log('Sending shipped...');
	const r = await mailer.sendShippedEmail(test);
	console.log('Result:', r);

	process.exit(0);
})();

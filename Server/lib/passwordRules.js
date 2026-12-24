const MIN_PASSWORD_LENGTH = 6;
const COMMON_PASSWORDS = [
	'password',
	'password1',
	'password123',
	'123456',
	'1234567',
	'12345678',
	'qwerty',
	'qwerty123',
	'abc123',
	'iloveyou',
	'admin123',
	'letmein',
];

function getPasswordPoints(password) {
	let points = 0;
	if (password.length >= 10) points += 1;
	if (/[a-z]/.test(password) && /[A-Z]/.test(password)) points += 1;
	if (/\d/.test(password)) points += 1;
	if (/[^A-Za-z0-9]/.test(password)) points += 1;
	return points;
}

function validatePasswordRules(password) {
	if (typeof password !== 'string' || !password) return 'Password is required';
	if (password.length < MIN_PASSWORD_LENGTH)
		return `Password must be at least ${MIN_PASSWORD_LENGTH} characters`;
	if (getPasswordPoints(password) < 2)
		return 'Please choose a stronger password. Mix upper and lower case letters, numbers or symbols.';
	if (COMMON_PASSWORDS.includes(password.toLowerCase()))
		return 'That password is too common. Please choose another.';
	if (Buffer.byteLength(password, 'utf8') > 72)
		return 'Password is too long (72 bytes maximum)';
	return null;
}

module.exports = {
	validatePasswordRules,
	MIN_PASSWORD_LENGTH,
	COMMON_PASSWORDS,
};

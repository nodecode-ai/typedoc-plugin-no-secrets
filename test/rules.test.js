import assert from 'node:assert/strict';
import {test} from 'node:test';
import {hide, isSecretName} from '../src/rules.js';
import {harmless, random, real} from './keys.js';

const scan = (text, allowed = []) => {
	const found = [];
	return {text: hide(text, allowed, (kind, shown, secret) => found.push({kind, shown, secret})), found};
};

for (const [name, key] of Object.entries(real)) {
	test(`hides ${name}, wherever it stands`, () => {
		for (const [before, after] of [['', ''], ['const key = "', '";'], ['<code>', '</code>'], ['(', ')'], ['Use `', '` here.'], ['a\n', '\nb']]) {
			const {text, found} = scan(before + key + after);
			assert.equal(found.length, 1, `${before}${key}${after}`);
			assert.ok(!text.includes(found[0].secret));
			assert.ok(!found[0].shown.includes(found[0].secret));
			assert.ok(text.startsWith(before) && text.endsWith(after));
			assert.equal(scan(text).text, text, 'a second look changes nothing');
		}
	});
}

for (const text of harmless) {
	test(`leaves alone: ${text.slice(0, 60).replaceAll('\n', ' ')}`, () => {
		for (const t of [text, `const key = "${text}";`, `\`${text}\``]) { assert.deepEqual(scan(t), {text: t, found: []}); }
	});
}

test('finds several in one text', () => {
	const {found} = scan(`${real.github} and ${real.stripe}, then ${real.github}`);
	assert.deepEqual(found.map(f => f.kind).sort(), ['GitHub token', 'GitHub token', 'Stripe key']);
});

test('leaves allowed texts alone', () => {
	assert.deepEqual(scan(`"${real.google}"`, [real.google]).found, []);
	assert.equal(scan(`"${real.google}" "${real.github}"`, [real.google]).found.length, 1);
});

test('misses few keys', () => {
	const make = {hex: () => `sk-${random('hex', 32)}`, letters: () => `sk-${random('x', 48)}`, aws: () => `AKIA${random('aws', 16)}`, github: () => `ghp_${random('x', 36)}`};
	for (const [name, key] of Object.entries(make)) {
		const missed = Array.from({length: 3000}, key).filter(k => !scan(k).found.length).length;
		assert.ok(missed <= 15, `${name}: ${missed} of 3000 missed`);
	}
});

test('knows names of secrets', () => {
	for (const name of ['apiKey', 'API_KEY', 'stripeSecretKey', 'clientSecret', 'accessToken', 'dbPassword', 'JWT_SECRET', 'botToken']) { assert.ok(isSecretName(name), name); }
	for (const name of ['key', 'token', 'cancelToken', 'keyboard', 'secretary', 'passwordField', 'apiKeyHeader', 'publicKey', 'tokenEndpoint']) { assert.ok(!isSecretName(name), name); }
});

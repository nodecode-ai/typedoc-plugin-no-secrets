// Made up while the tests run, so no scanner finds a key in this repository. Always the same ones, so the tests don't depend on luck.
import {generateKeyPairSync} from 'node:crypto';

let seed = 20261230;
function randomInt(from, to) {
	if (to === undefined) { [from, to] = [0, from]; }
	seed = (seed + 0x6D2B79F5) | 0;
	let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
	t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
	return from + Math.floor(((t ^ (t >>> 14)) >>> 0) / 2 ** 32 * (to - from));
}

const digits = '0123456789', lower = 'abcdefghijklmnopqrstuvwxyz', upper = lower.toUpperCase();
const sets = {hex: `${digits}abcdef`, HEX: `${digits}ABCDEF`, a: lower + upper, A0: upper + digits, aws: `${upper}234567`, x: lower + upper + digits, w: `${lower}${upper}${digits}_-`};

export function random(set, length) {
	const chars = sets[set];
	for (;;) {
		const text = Array.from({length}, () => chars[randomInt(chars.length)]).join('');
		// No run of five and no word by accident, and it ends on a letter or digit like the real ones
		if (!/(.)\1{4}|example|sample|dummy|your|insert|abcdef|12345|98765/i.test(text) && /^[a-z\d].*[a-z\d]$/i.test(text)) { return text; }
	}
}

const jwt = body => [{alg: 'HS256', typ: 'JWT'}, body].map(p => Buffer.from(JSON.stringify(p)).toString('base64url')).join('.') + `.${random('w', 43)}`;
const pem = (type, options, format) => generateKeyPairSync(type, options).privateKey.export(format);

export const real = {
	aws: `AKIA${random('aws', 16)}`,
	github: `ghp_${random('x', 36)}`,
	githubFine: `github_pat_${random('x', 22)}_${random('x', 59)}`,
	gitlab: `glpat-${random('w', 20)}`,
	npm: `npm_${random('x', 36)}`,
	pypi: `pypi-AgEIcHlwaS5vcmc${random('w', 120)}`,
	docker: `dckr_pat_${random('w', 27)}`,
	anthropic: `sk-ant-api03-${random('w', 93)}AA`,
	openai: `sk-proj-${random('w', 120)}`,
	openaiOld: `sk-${random('x', 48)}`,
	deepseek: `sk-${random('hex', 32)}`,
	openrouter: `sk-or-v1-${random('hex', 64)}`,
	stripe: `sk_live_${random('x', 24)}`,
	stripeHook: `whsec_${random('x', 32)}`,
	google: `AIza${random('w', 35)}`,
	googleClient: `GOCSPX-${random('w', 28)}`,
	slack: `xoxb-${randomInt(1e10, 9e10)}-${randomInt(1e11, 9e11)}-${random('x', 24)}`,
	slackHook: `https://hooks.slack.com/services/T${random('A0', 10)}/B${random('A0', 10)}/${random('x', 24)}`,
	discordHook: `https://discord.com/api/webhooks/${randomInt(1e11, 9e11)}${randomInt(1e6, 9e6)}/${random('w', 68)}`,
	telegram: `${randomInt(1e8, 9e8)}:AA${random('w', 33)}`,
	huggingface: `hf_${random('a', 34)}`,
	groq: `gsk_${random('x', 52)}`,
	xai: `xai-${random('x', 80)}`,
	replicate: `r8_${random('x', 37)}`,
	sendgrid: `SG.${random('w', 22)}.${random('w', 43)}`,
	mailgun: `key-${random('hex', 32)}`,
	mailchimp: `${random('hex', 32)}-us21`,
	twilio: `SK${random('hex', 32)}`,
	shopify: `shpat_${random('hex', 32)}`,
	digitalocean: `dop_v1_${random('hex', 64)}`,
	databricks: `dapi${random('hex', 32)}`,
	linear: `lin_api_${random('x', 40)}`,
	notion: `ntn_${random('x', 46)}`,
	supabase: `sbp_${random('hex', 40)}`,
	airtable: `pat${random('x', 14)}.${random('hex', 64)}`,
	grafana: `glsa_${random('x', 32)}_${random('hex', 8)}`,
	rubygems: `rubygems_${random('hex', 48)}`,
	googleAccess: `ya29.a0${random('w', 80)}`,
	discordBot: `M${random('x', 25)}.${random('x', 6)}.${random('w', 38)}`,
	perplexity: `pplx-${random('x', 48)}`,
	square: `sq0atp-${random('w', 22)}`,
	supabaseSecret: `sb_secret_${random('w', 31)}`,
	figma: `figd_${random('w', 40)}`,
	newRelic: `NRAK-${random('A0', 27)}`,
	sentry: `sntrys_eyJ${random('x', 80)}_${random('x', 43)}`,
	atlassian: `ATATT3xFfGF0${random('w', 170)}=${random('HEX', 8)}`,
	jwt: jwt({sub: 'user-81', role: 'service_role', exp: 4102444800}),
	urlPassword: `postgres://app:${random('x', 20)}@db.internal:5432/app`,
	bearer: `curl -H "Authorization: Bearer ${random('x', 40)}" https://api.acme.dev`,
	envFile: `ACME_API_KEY=${random('hex', 40)}`,
	rsa: pem('rsa', {modulusLength: 2048}, {type: 'pkcs8', format: 'pem'}),
	ec: pem('ec', {namedCurve: 'prime256v1'}, {type: 'sec1', format: 'pem'}),
	ed25519: pem('ed25519', {}, {type: 'pkcs8', format: 'pem'})
};

// What docs are full of. None of it is a secret.
export const harmless = [
	'sk-...', 'sk-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx', 'sk-your-api-key-goes-here-1234', 'sk-1234567890abcdef1234567890abcdef',
	'sk-loading-spinner-container-wrapper-2', 'ghp_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx', 'AKIAIOSFODNN7EXAMPLE',
	'sk_test_' + '4eC39HqLyjWDarjtT1zdp7dc', 'ANTHROPIC_API_KEY=sk-ant-...', 'API_KEY=your-api-key-goes-right-here',
	'const token = await getAccessTokenFromKeychainV2(accountIdentifier)', 'accessToken: CancellationTokenSourceV2HandlerFactory',
	'token: my-service-token-name-2024-v2-production', 'postgres://user:password@localhost:5432/database', 'https://user:${PASSWORD}@example.com/path',
	'redis://:changeme-please-now@localhost', 'Authorization: Bearer <token>', 'Authorization: Bearer YOUR_ACCESS_TOKEN_GOES_HERE',
	'-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----', '-----BEGIN PUBLIC KEY-----\nMFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAE\n-----END PUBLIC KEY-----',
	jwt({sub: '1234567890', name: 'John Doe', iat: 1516239022}), jwt({sub: 'user-81', exp: 1516239022}), jwt({role: 'anon', exp: 4102444800}),
	'https://github.com/acme/app/blob/3f786850e387550fdab836ed7e6dc881de23001b/src/index.ts#L12', 'sha512-I0wYEKdLyoGjVZ1n4WqT8xRb7cUeHs2kPmQf9aLd0gYtNvJo3iKwXzB5rCu6ESDGh==',
	'550e8400-e29b-41d4-a716-446655440000', 'token: "0x2dc3685cA34163952CF4A5395b0039c00DFa851D"', 'const privateKey = Secp256k1.randomPrivateKey4096FromSeed()', 'const authToken = useMyKeyForThisAppOnly', 'refreshToken: rotateRefreshTokenV2WithGracePeriod', 'import {hookSecretTokenProviderFactory} from "./secrets"', 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk'
];

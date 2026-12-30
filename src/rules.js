// Each pattern keeps the part that says what it is and hides the rest: ghp_********
const rules = [
	['Private key', /(?<keep>-----BEGIN (?:[A-Z]+ )*PRIVATE KEY(?: BLOCK)?-----)(?<secret>[\s\S]{64,}?)(?=-----END)/g, false, isKeyBody],
	['AWS access key', /\b(?<keep>AKIA|ASIA)(?<secret>[A-Z2-7]{16})\b/g],
	['GitHub token', /\b(?<keep>gh[pousr]_|github_pat_)(?<secret>\w{36,255})\b/g],
	['GitLab token', /\b(?<keep>gl(?:pat|dt|rt|cbt|ptt|ft|agent|oas|soat)-)(?<secret>[\w-]{20,}(?:\.[\w.]+)?)/g],
	['npm token', /\b(?<keep>npm_)(?<secret>[A-Za-z0-9]{36})\b/g],
	['PyPI token', /\b(?<keep>pypi-)(?<secret>AgE[\w-]{50,})/g],
	['RubyGems key', /\b(?<keep>rubygems_)(?<secret>[a-f0-9]{48})\b/g],
	['Docker Hub token', /\b(?<keep>dckr_(?:pat|oat)_)(?<secret>[\w-]{27,})/g],
	['Anthropic key', /\b(?<keep>sk-ant-)(?<secret>[\w-]{40,})/g],
	['OpenAI key', /\b(?<keep>sk-(?:proj|svcacct|admin)-)(?<secret>[\w-]{40,})/g],
	['API key', /\b(?<keep>sk-(?:[a-z]{2,8}-(?:v\d-)?)?)(?<secret>[\w-]{20,})/g, true],
	['Stripe key', /\b(?<keep>[sr]k_live_)(?<secret>[A-Za-z0-9]{20,})\b/g],
	['Stripe webhook secret', /\b(?<keep>whsec_)(?<secret>[A-Za-z0-9+/]{32,}=*)/g],
	['Google API key', /\b(?<keep>AIza)(?<secret>[\w-]{35})(?![\w-])/g],
	['Google client secret', /\b(?<keep>GOCSPX-)(?<secret>[\w-]{28})(?![\w-])/g],
	['Google access token', /\b(?<keep>ya29\.)(?<secret>[\w-]{40,})/g],
	['Slack token', /\b(?<keep>xox[abeoprs]-|xapp-)(?<secret>\d[\w-]{28,})/g],
	['Slack webhook', /(?<keep>hooks\.slack\.com\/(?:services|workflows)\/)(?<secret>[A-Z0-9]{8,}\/[A-Z0-9]{8,}\/\w{20,})/g],
	['Discord webhook', /(?<keep>discord(?:app)?\.com\/api\/webhooks\/\d{17,20}\/)(?<secret>[\w-]{60,})/g],
	['Discord bot token', /\b(?<keep>)(?<secret>[MNO][\w-]{23,27}\.[\w-]{6}\.[\w-]{27,})(?![\w-])/g],
	['Telegram bot token', /\b(?<keep>\d{8,10}:)(?<secret>AA[\w-]{33})(?![\w-])/g],
	['Hugging Face token', /\b(?<keep>hf_)(?<secret>[A-Za-z]{34})\b/g],
	['Groq key', /\b(?<keep>gsk_)(?<secret>[A-Za-z0-9]{52})\b/g],
	['xAI key', /\b(?<keep>xai-)(?<secret>[A-Za-z0-9]{80})\b/g],
	['Perplexity key', /\b(?<keep>pplx-)(?<secret>[A-Za-z0-9]{48})\b/g],
	['Replicate token', /\b(?<keep>r8_)(?<secret>[A-Za-z0-9]{37})\b/g],
	['SendGrid key', /\b(?<keep>SG\.)(?<secret>[\w-]{22}\.[\w-]{43})(?![\w-])/g],
	['Mailgun key', /\b(?<keep>key-)(?<secret>[a-f0-9]{32})\b/g],
	['Mailchimp key', /\b(?<keep>)(?<secret>[a-f0-9]{32}-us\d{1,2})\b/g],
	['Twilio key', /\b(?<keep>SK)(?<secret>[a-f0-9]{32})\b/g],
	['Shopify token', /\b(?<keep>shp(?:at|ca|pa|ss)_)(?<secret>[a-fA-F0-9]{32})\b/g],
	['Square token', /\b(?<keep>sq0(?:atp|csp)-)(?<secret>[\w-]{22,43})(?![\w-])/g],
	['DigitalOcean token', /\b(?<keep>do[opr]_v1_)(?<secret>[a-f0-9]{64})\b/g],
	['Databricks token', /\b(?<keep>dapi)(?<secret>[a-f0-9]{32})\b/g],
	['Linear key', /\b(?<keep>lin_(?:api|oauth)_)(?<secret>[A-Za-z0-9]{40,})\b/g],
	['Notion token', /\b(?<keep>secret_|ntn_)(?<secret>[A-Za-z0-9]{43,46})\b/g],
	['Supabase key', /\b(?<keep>sbp_|sb_secret_)(?<secret>[\w-]{31,40})(?![\w-])/g],
	['Airtable token', /\b(?<keep>pat)(?<secret>[A-Za-z0-9]{14}\.[a-f0-9]{64})\b/g],
	['Figma token', /\b(?<keep>fig[du]_)(?<secret>[\w-]{40,})(?![\w-])/g],
	['Grafana token', /\b(?<keep>gl(?:sa|c)_)(?<secret>[A-Za-z0-9+/]{32,}(?:_[a-f0-9]{8}|={0,3}))/g],
	['New Relic key', /\b(?<keep>NRAK-)(?<secret>[A-Z0-9]{27})\b/g],
	['Sentry token', /\b(?<keep>sntry[su]_)(?<secret>[\w+/=-]{64,})/g],
	['Atlassian token', /\b(?<keep>ATATT3)(?<secret>[\w=-]{100,})/g],
	['JSON Web Token', /\b(?<keep>)(?<secret>eyJ[\w-]{10,}\.eyJ[\w-]{10,}\.[\w-]{20,})(?![\w-])/g, false, isLiveJWT],
	['Password in a URL', /\b(?<keep>[a-z][a-z\d+.-]{1,20}:\/\/[^\s/:@"'`<>]*:)(?<secret>[^\s/@"'`<>${}]{12,})(?=@[^\s/"'`]+)/gi, true],
	['Bearer token', /\b(?<keep>Bearer\s+)(?!eyJ)(?<secret>[\w.~+/-]{20,}=*)/g, true],
	['Secret', /\b(?<keep>\w*(?:API_?KEY|ACCESS_?KEY|PRIVATE_?KEY|SECRET|TOKEN|PASSWORD)["']?\s*[=:]\s*["'`]?)(?!eyJ|0x[a-f\d]{40}\b)(?<secret>[\w+/-]{20,}=*)(?![\w.(])/gi, true]
];

const placeholder = /example|sample|placeholder|dummy|your|change_?me|redacted|replace|insert|abcdef|12345|98765|(.)\1{4}/i;

/** Tells a key from text that only has the shape of one. `strict` also asks for the jumble of letters and digits that names and words don't have. */
export function looksReal(value, strict = false) {
	if (placeholder.test(value) || new Set(value).size < 8) { return false; }
	if (!strict) { return true; }
	const chars = value.replace(/[^a-z\d]/gi, '');
	const share = pattern => (chars.match(pattern) ?? []).length / chars.length;
	const digitChanges = share(/\d(?=[a-z])|[a-z](?=\d)/gi);
	const caseChanges = share(/[a-z](?=[A-Z])|[A-Z](?=[a-z])/g);
	return chars.length >= 12 && /\d/.test(chars) && (digitChanges >= 0.12 || digitChanges + caseChanges >= 0.4);
}

function isKeyBody(body) {
	return !/\.{3}|…|[<>[\]]/.test(body) && new Set(body).size > 20;
}

// Tokens that have run out, Supabase's public key and the sample from jwt.io do no harm.
function isLiveJWT(token) {
	try {
		const [head, body] = token.split('.').map((part, i) => (i < 2 ? JSON.parse(Buffer.from(part, 'base64url')) : null));
		return Boolean(head.alg) && !(body.exp < Date.now() / 1000) && body.role !== 'anon' && body.sub !== '1234567890';
	} catch {
		return false;
	}
}

export const mask = '********';

/**
 * Returns the text with every secret in it hidden, and calls `found(kind, shown, secret)` for each.
 * `allowed` holds texts that aren't secrets.
 */
export function hide(text, allowed, found) {
	if (text.length < 20) { return text; }
	for (const [kind, pattern, strict, check] of rules) {
		text = text.replace(pattern, (match, ...rest) => {
			const {keep, secret} = rest.at(-1);
			if (secret.startsWith(mask) || allowed.some(a => a && (match.includes(a) || a.includes(match)))) { return match; }
			if (!(check ?? looksReal)(secret, strict)) { return match; }
			const label = kind === 'Private key' || kind === 'Secret' || kind === 'Bearer token' ? '' : keep;
			found(kind, label + mask, secret);
			return keep + mask;
		});
	}
	return text;
}

/** Whether a constant or parameter is named like something that holds a secret. */
export function isSecretName(name) {
	const snake = name.replace(/([a-z\d])([A-Z])/g, '$1_$2').toLowerCase();
	return /(^|_)((api|access|private|secret|signing|encryption|auth|service|license)_?key|secret|(api|access|auth|refresh|bearer|bot|session|deploy)_?token|password|passwd|passphrase)$/.test(snake);
}

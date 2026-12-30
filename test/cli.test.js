import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {after, test} from 'node:test';
import {fileURLToPath} from 'node:url';
import {inflateSync} from 'node:zlib';
import {harmless, random, real} from './keys.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const cli = join(root, 'node_modules/typedoc/bin/typedoc');
const plugin = join(root, 'src/index.js');
const work = mkdtempSync(join(tmpdir(), 'no-secrets-'));
after(() => rmSync(work, {recursive: true, force: true}));

let count = 0;
function project(files) {
	const dir = join(work, `project-${count++}`);
	for (const [name, text] of Object.entries(files)) {
		mkdirSync(dirname(join(dir, name)), {recursive: true});
		writeFileSync(join(dir, name), typeof text === 'string' ? text : JSON.stringify(text));
	}
	return dir;
}

function typedoc(dir, options = {}, withPlugin = true) {
	writeFileSync(join(dir, 'typedoc.json'), JSON.stringify({entryPoints: ['src/index.ts'], out: 'out', githubPages: false, disableGit: true, sourceLinkTemplate: 'https://git.test/{path}#{line}', gitRevision: 'main', ...(withPlugin ? {plugin: [plugin]} : {}), ...options}));
	const {status, stdout, stderr} = spawnSync(process.execPath, [cli], {cwd: dir, encoding: 'utf8', env: {...process.env, NO_COLOR: '1'}});
	return {status, log: stdout + stderr};
}

// Everything in the output, with TypeDoc's packed search and navigation data unpacked
function published(dir) {
	return readdirSync(dir, {recursive: true, withFileTypes: true}).filter(f => f.isFile()).map((f) => {
		const text = readFileSync(join(f.parentPath ?? f.path, f.name), 'utf8');
		const packed = /^window\.\w+ = "([A-Za-z0-9+/=]+)"/.exec(text);
		return packed ? inflateSync(Buffer.from(packed[1], 'base64')).toString() : text;
	}).join('\n').replaceAll(/<\/?span[^>]*>/g, '').replaceAll('&quot;', '"').replaceAll('&#39;', '\'').replaceAll('&amp;', '&');
}

const tsconfig = {compilerOptions: {target: 'es2022', module: 'nodenext', strict: true, skipLibCheck: true, types: []}, include: ['src']};

// One key in each place TypeDoc publishes from
const nameOnly = random('hex', 40), nameOnlyConst = random('x', 32), nameOnlyParam = random('x', 32), nameOnlyProperty = random('hex', 32);
const leaks = {
	'constant': real.github, 'named constant': nameOnlyConst, 'named property': nameOnlyProperty, 'named variable': nameOnly, 'named parameter': nameOnlyParam, 'parameter default': real.openai,
	'object property': real.stripe, 'enum member': real.shopify, 'literal type': real.aws, 'summary': real.gitlab, 'example': real.anthropic, 'param text': real.sendgrid,
	'remarks': real.huggingface, 'defaultValue tag': real.npm, 'class property': real.digitalocean, 'module comment': real.linear, 'interface comment': real.databricks,
	'readme': real.slack, 'document': real.telegram, 'linked file': real.google, 'included code': real.replicate, 'property name': real.twilio
};

const leaky = () => project({
	'package.json': {name: 'leaky', version: '1.0.0', type: 'module'},
	'tsconfig.json': tsconfig,
	'README.md': `# Leaky\n\nRun it with \`SLACK=${leaks.readme}\`. See [the settings](./settings.env).\n`,
	'settings.env': `# settings\nMAPS=${leaks['linked file']}\n`,
	'docs/guide.md': `---\ntitle: Guide\n---\n\nTalk to the bot with ${leaks.document}.\n`,
	'snippets/use.ts': `// #region use\nrun('${leaks['included code']}');\n// #endregion use\n`,
	'src/index.ts': `/**
 * Uses ${leaks['module comment']} to file issues.
 * @packageDocumentation
 */
export const GITHUB = '${leaks.constant}';
export const signingKey = '${leaks['named constant']}';
export let apiToken = '${leaks['named variable']}';
export const settings = {stripe: '${leaks['object property']}', clientSecret: '${leaks['named property']}', retries: 3};
export enum Shop { Main = '${leaks['enum member']}' }
export type Account = '${leaks['literal type']}' | 'none';
export interface Keyed {
	/** Falls back to ${leaks['interface comment']}. */
	id: string;
	'${leaks['property name']}': number;
}
export class Client {
	/** @defaultValue \`${leaks['defaultValue tag']}\` */
	registry?: string;
	static readonly host = '${leaks['class property']}';
}
/**
 * Connects. Internally ${leaks.summary} is used.
 * @param key - such as ${leaks['param text']}
 * @param clientSecret - the secret
 * @remarks Ask for ${leaks.remarks}.
 *
 * {@includeCode ../snippets/use.ts#use}
 * @example
 * \`\`\`ts
 * connect('${leaks.example}');
 * \`\`\`
 */
export function connect(key = '${leaks['parameter default']}', clientSecret = '${leaks['named parameter']}'): void { void key; void clientSecret; }
`});
const documents = {projectDocuments: ['docs/guide.md'], json: 'out/api.json', searchInComments: true, searchInDocuments: true};

test('without the plugin all of them are published', () => {
	const dir = leaky();
	assert.equal(typedoc(dir, documents, false).status, 0);
	const text = published(join(dir, 'out'));
	for (const [place, key] of Object.entries(leaks)) { assert.ok(text.includes(key), place); }
});

test('stops before anything is written, and says where', () => {
	const dir = leaky();
	mkdirSync(join(dir, 'out'));
	writeFileSync(join(dir, 'out/old.html'), 'last good version');
	const {status, log} = typedoc(dir, documents);
	assert.notEqual(status, 0);
	assert.deepEqual(readdirSync(join(dir, 'out')), ['old.html']);
	for (const [place, key] of Object.entries(leaks)) { assert.ok(!log.includes(key), `the log shows the ${place}`); }
	assert.equal(log.split('\n').filter(l => /^\[error\] .*: \S*\*{8}$/.test(l)).length, Object.keys(leaks).length, log);
	for (const where of [/GitHub token in index\.GITHUB \(\S*index\.ts:5\): ghp_\*{8}/, /Secret in index\.signingKey \(\S*index\.ts:6\): \*{8}/, /Slack token in the readme: xox/, /Telegram bot token in Guide/, /Google API key in settings\.env, which the docs link to/, /Secret in index\.connect\.clientSecret/]) { assert.match(log, where); }
});

test('"mask" publishes the docs without them', () => {
	const dir = leaky();
	const {status, log} = typedoc(dir, {...documents, secretsFound: 'mask'});
	assert.equal(status, 0, log);
	const text = published(join(dir, 'out'));
	assert.ok(existsSync(join(dir, 'out/api.json')) && existsSync(join(dir, 'out/media/settings.env')));
	for (const [place, key] of Object.entries(leaks)) { assert.ok(!text.includes(key) && !log.includes(key), place); }
	assert.ok(text.includes('ghp_********') && text.includes('MAPS=AIza********'));
	assert.match(readFileSync(join(dir, 'settings.env'), 'utf8'), new RegExp(leaks['linked file']), 'the file itself stays as it is');
});

test('packages: stops for a key in any of them, and in the readme of the whole', () => {
	const pack = (name, code) => ({
		[`packages/${name}/package.json`]: {name, version: '1.0.0', type: 'module', exports: './src/index.ts'},
		[`packages/${name}/tsconfig.json`]: tsconfig,
		[`packages/${name}/typedoc.json`]: {entryPoints: ['src/index.ts']},
		[`packages/${name}/src/index.ts`]: code
	});
	const files = {'package.json': {name: 'all', private: true}, 'README.md': `Uses ${real.stripe}.`, ...pack('one', 'export const fine = 1;\n'), ...pack('two', `export const KEY = '${real.github}';\n`)};
	const options = {entryPoints: ['packages/*'], entryPointStrategy: 'packages'};
	const dir = project(files);
	const {status, log} = typedoc(dir, options);
	assert.notEqual(status, 0);
	assert.ok(!existsSync(join(dir, 'out')));
	assert.match(log, /GitHub token in KEY/);
	assert.match(log, /Stripe key in the readme/);

	const masked = project(files);
	assert.equal(typedoc(masked, {...options, secretsFound: 'mask'}).status, 0);
	const text = published(join(masked, 'out'));
	assert.ok(!text.includes(real.github) && !text.includes(real.stripe) && text.includes('ghp_********'));
});

test('"secretsAllowed" lets a text through', () => {
	const dir = project({'package.json': {name: 'a', type: 'module'}, 'tsconfig.json': tsconfig, 'README.md': 'Hi', 'src/index.ts': `export const MAPS = '${real.google}';\nexport const publicApiKey = '${nameOnly}';\n`});
	assert.notEqual(typedoc(dir).status, 0);
	const {status, log} = typedoc(dir, {secretsAllowed: [real.google, nameOnly]});
	assert.equal(status, 0, log);
	assert.ok(published(join(dir, 'out')).includes(real.google));
});

test('refuses an unknown setting', () => {
	const dir = project({'package.json': {name: 'a', type: 'module'}, 'tsconfig.json': tsconfig, 'src/index.ts': 'export const a = 1;\n'});
	assert.match(typedoc(dir, {secretsFound: 'warn'}).log, /secretsFound must be "stop" or "mask"/);
});

test('docs without secrets come out exactly the same', () => {
	const text = harmless.map(h => h.replaceAll('*/', '* /'));
	const dir = project({
		'package.json': {name: 'clean', version: '1.0.0', type: 'module'}, 'tsconfig.json': tsconfig,
		'README.md': `# Clean\n\n${text.map(h => `\`\`\`\n${h}\n\`\`\``).join('\n\n')}\n`,
		'src/index.ts': text.map((h, i) => `/**\n * \`\`\`\n * ${h.replaceAll('\n', '\n * ')}\n * \`\`\`\n */\nexport const text${i} = ${JSON.stringify(h)};\n`).join('\n')
	});
	const copy = join(work, 'clean-copy');
	cpSync(dir, copy, {recursive: true});
	const {status, log} = typedoc(dir, {json: 'out/api.json'});
	assert.equal(status, 0, log);
	assert.ok(!/warning|error/i.test(log), log);
	assert.equal(typedoc(copy, {json: 'out/api.json'}, false).status, 0);
	const list = d => readdirSync(join(d, 'out'), {recursive: true}).sort();
	assert.deepEqual(list(dir), list(copy));
	for (const f of list(dir)) {
		try { assert.ok(readFileSync(join(dir, 'out', f)).equals(readFileSync(join(copy, 'out', f))), f); } catch (e) { if (e.code !== 'EISDIR') { throw e; } }
	}
});

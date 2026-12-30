import {readFileSync, statSync, writeFileSync} from 'node:fs';
import {join, relative} from 'node:path';
import {Application, Converter, ParameterType, Renderer, Serializer} from 'typedoc';
import {hide, isSecretName, looksReal, mask} from './rules.js';

// After everything else that adds text
const last = -100000;

/** @param {import('typedoc').Application} app */
export function load(app) {
	app.options.addDeclaration({
		name: 'secretsFound',
		help: 'What to do when a secret would be published: "stop" (default) or "mask"',
		type: ParameterType.String,
		defaultValue: 'stop',
		validate(value) {
			if (value !== 'stop' && value !== 'mask') { throw new Error('secretsFound must be "stop" or "mask"'); }
		}
	});
	app.options.addDeclaration({
		name: 'secretsAllowed',
		help: 'Texts that look like a secret and are not',
		type: ParameterType.Array
	});

	// While a package is converted `app.options` holds that package's options. These two are for the whole build.
	const {options} = app;
	const hideIn = (text, add) => hide(text, options.getValue('secretsAllowed'), add);

	const maskedFiles = new Map();

	// The text is always masked, also in "stop": watch mode writes the docs no matter what went wrong
	app.converter.on(Converter.EVENT_RESOLVE_END, context => check(context.project), last);
	app.on(Application.EVENT_PROJECT_REVIVE, check, last);

	app.renderer.on(Renderer.EVENT_END_PAGE, (page) => {
		if (typeof page.contents !== 'string') { return; }
		const report = createReport();
		page.contents = hideIn(page.contents, report.add(`the page ${page.url}`));
		report.log();
	}, last);

	// The JSON has a second copy of every name
	app.serializer.on(Serializer.EVENT_END, (event) => {
		const report = createReport();
		hideInObject(event.output, report.add('the JSON'));
		report.log();
	}, last);

	app.renderer.on(Renderer.EVENT_END, (event) => {
		for (const [name, path] of event.project.files.getNameToAbsoluteMap()) {
			if (maskedFiles.has(path)) { writeFileSync(join(event.outputDirectory, 'media', name), maskedFiles.get(path)); }
		}
	}, last);

	function check(project) {
		const report = createReport();
		hideInModel(project, report);
		for (const path of linkedFiles(project.files)) {
			const text = readText(path);
			const masked = hideIn(text, report.add(`${relative(process.cwd(), path)}, which the docs link to`));
			if (masked !== text) { maskedFiles.set(path, masked); }
		}
		report.log();
	}

	// Goes over everything TypeDoc keeps about the project: names, comments, types, default values, documents and the readme
	function hideInModel(project, report) {
		const seen = new Set([project.files]);
		const visit = (node, place) => {
			if (seen.has(node) || node instanceof Map || node instanceof Set) { return; }
			seen.add(node);
			if (typeof node.getFriendlyFullName === 'function') {
				place = () => describe(node);
				hideNamedValue(node, report);
			}
			for (const key of Object.keys(node)) {
				const value = node[key];
				if (typeof value === 'string') {
					const masked = hideIn(value, (...secret) => report.add(place())(...secret));
					if (masked !== value) { node[key] = masked; }
				} else if (value && typeof value === 'object') {
					visit(value, node === project && key === 'readme' ? () => 'the readme' : place);
				}
			}
		};
		visit(project);
	}

	function hideInObject(object, add) {
		for (const [key, value] of Object.entries(object ?? {})) {
			if (typeof value === 'string') {
				object[key] = hideIn(value, add);
			} else if (typeof value === 'object') {
				hideInObject(value, add);
			}
		}
	}

	// `const apiKey = '9f8b…'`: no prefix gives it away, the name does
	function hideNamedValue(reflection, report) {
		if (!isSecretName(reflection.name)) { return; }
		const add = value => report.add(describe(reflection))('Secret', mask, value);
		const isSecret = value => typeof value === 'string' && value.length >= 16 && !/\s/.test(value) &&
			!options.getValue('secretsAllowed').includes(value) && !value.includes(mask) && looksReal(value, true);

		const [, quote, text] = /^(["'`])(.*)\1$/s.exec(reflection.defaultValue ?? '') ?? [];
		if (isSecret(text)) {
			add(text);
			reflection.defaultValue = quote + mask + quote;
		}
		if (reflection.type?.type === 'literal' && isSecret(reflection.type.value)) {
			add(reflection.type.value);
			reflection.type.value = mask;
		}
	}

	// One line per secret, however often it turns up. The secret itself never reaches the log.
	function createReport() {
		const secrets = new Map();
		return {
			add: place => (kind, shown, secret) => {
				const entry = secrets.get(secret) ?? {kind, shown, places: new Set()};
				entry.places.add(place);
				secrets.set(secret, entry);
			},
			log() {
				if (!secrets.size) { return; }
				const masking = options.getValue('secretsFound') === 'mask';
				const log = (message) => {
					// a name can hold a secret too
					message = hideIn(message, () => {});
					if (masking) { app.logger.warn(message); } else { app.logger.error(message); }
				};
				for (const {kind, shown, places: [first, ...others]} of secrets.values()) {
					log(`${kind} in ${first}${others.length ? ` and ${others.length} other ${others.length > 1 ? 'places' : 'place'}` : ''}: ${shown}`);
				}
				const [it, them] = secrets.size > 1 ? ['these', 'them'] : ['this', 'it'];
				log(`${masking ? `The docs show ${mask} instead of ${it}.` : `Your docs would have shown ${it}.`} ` +
					`Take ${them} out of the code, and revoke ${them} if the code was ever shared. What isn't a secret can go in "secretsAllowed".`);
			}
		};
	}
}

function describe(reflection) {
	let source, owner = reflection;
	while (owner && !source) {
		source = owner.sources?.[0];
		owner = owner.parent;
	}
	const name = reflection.isProject() ? 'the project' : reflection.getFriendlyFullName();
	return source ? `${name} (${source.fileName}:${source.line})` : name;
}

// The files a comment or document links to. TypeDoc copies them as they are.
function linkedFiles(files) {
	return files.getMediaPaths?.() ?? [...files.mediaToPath].filter(([id]) => !files.mediaToReflection.has(id)).map(([, path]) => path);
}

function readText(path) {
	try {
		if (statSync(path).size > 5e6) { return ''; }
		const text = readFileSync(path, 'utf8');
		return text.includes('\0') ? '' : text;
	} catch {
		return '';
	}
}

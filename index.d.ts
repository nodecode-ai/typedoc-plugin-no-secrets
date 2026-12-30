import type {Application} from 'typedoc';

export function load(app: Application): void;

declare module 'typedoc' {
	export interface TypeDocOptionMap {
		/** What to do when a secret would be published. */
		secretsFound: 'stop' | 'mask';
		/** Texts that look like a secret and are not. */
		secretsAllowed: string[];
	}
}

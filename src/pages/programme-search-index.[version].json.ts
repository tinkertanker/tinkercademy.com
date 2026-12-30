import { getSearchIndex } from '../lib/programmes.ts';

export async function getStaticPaths() {
	if (import.meta.env.DEV) return [];
	const { version } = await getSearchIndex();
	return [{ params: { version } }];
}

export { GET } from './programme-search-index.json.ts';

import type { APIRoute } from 'astro';
import { getSearchIndex } from '../lib/programmes.ts';

export const GET: APIRoute = async () => {
	const { json } = await getSearchIndex();
	return new Response(json, {
		status: 200,
		headers: {
			'Content-Type': 'application/json; charset=utf-8',
		},
	});
};

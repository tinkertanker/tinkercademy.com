import socialVideo from './src/generated/social-video.json' with { type: 'json' };
import { BLOG_404_PATH, BLOG_PATH, LEGACY_BLOG_HOST, planHostRequest } from './src/lib/blog-host-routing.js';

// SHA-256 originals and Astro's WebP variants with a transform hash.
const HASHED_BLOG_MEDIA = /^\/blog-media\/[a-f0-9]{64}(?:\.(?:jpg|png|gif|webp)|_[A-Za-z0-9]+\.webp)$/;

function withAssetPath(request, pathname) {
	const url = new URL(request.url);
	url.pathname = pathname;
	return new Request(url, request);
}

async function blogNotFound(request, env) {
	const page = await env.ASSETS.fetch(withAssetPath(request, BLOG_404_PATH));
	return new Response(page.body, { status: 404, statusText: 'Not Found', headers: page.headers });
}

async function readVideoRange(body, start, end) {
	// Workers needs a fixed-size body to send the exact partial Content-Length.
	const bytes = new Uint8Array(end - start + 1);
	const reader = body.getReader();
	let offset = 0;
	while (offset <= end) {
		const { value, done } = await reader.read();
		if (done) throw new Error('Unexpected end of video');
		const first = Math.max(start, offset);
		const next = Math.min(end + 1, offset + value.byteLength);
		if (first < next) bytes.set(value.subarray(first - offset, next - offset), first - start);
		offset += value.byteLength;
	}
	// A slow or broken tail must not hold up an already complete range.
	reader.cancel().catch(() => {});
	return bytes.buffer;
}

async function videoResponse(request, assets, pathname) {
	// Workers Assets can ignore Range, so request the complete representation.
	const assetRequest = new Request(request);
	assetRequest.headers.delete('Range');
	assetRequest.headers.delete('If-Range');
	const response = await assets.fetch(assetRequest);
	if (response.status !== 200 || response.headers.get('Content-Type') !== 'video/mp4'
		|| response.headers.has('Content-Encoding')) return response;

	const headers = new Headers(response.headers);
	headers.set('Accept-Ranges', 'bytes');
	headers.set('Cache-Control', 'public, max-age=0, must-revalidate, no-transform');
	const fullResponse = () => new Response(response.body, { status: 200, headers });
	const range = /^bytes=(\d*)-(\d*)$/i.exec(request.headers.get('Range')?.trim() ?? '');
	if (request.method !== 'GET' || !range || (!range[1] && !range[2])) return fullResponse();
	if (range[1] && range[2] && Number(range[2]) < Number(range[1])) return fullResponse();

	const ifRange = request.headers.get('If-Range');
	if (ifRange) {
		const modified = headers.get('Last-Modified');
		const matches = ifRange.startsWith('"')
			? ifRange === headers.get('ETag')
			: !ifRange.startsWith('W/') && modified && Number.isFinite(Date.parse(ifRange))
				&& Date.parse(ifRange) === Date.parse(modified);
		if (!matches) return fullResponse();
	}

	// Assets can omit Content-Length. Use the size generated with the social
	// clip; for unknown clips measure the whole body.
	const length = headers.get('Content-Length');
	let size = /^\d+$/.test(length) ? Number(length) : NaN;
	if (length === null && pathname === socialVideo.src) size = socialVideo.byteLength;
	let full;
	if (!Number.isSafeInteger(size) || !response.body) {
		full = await response.arrayBuffer();
		size = full.byteLength;
	}
	const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
	const end = Math.min(range[1] && range[2] ? Number(range[2]) : size - 1, size - 1);
	if (start >= size || size === 0) {
		if (!full) response.body.cancel().catch(() => {});
		headers.set('Content-Range', `bytes */${size}`);
		headers.set('Content-Length', '0');
		return new Response(null, { status: 416, headers });
	}
	headers.set('Content-Range', `bytes ${start}-${end}/${size}`);
	headers.set('Content-Length', String(end - start + 1));
	// Players often start with bytes=0-. Workers strips Content-Length from
	// ordinary streams. pipeThrough forwards both errors and cancellation.
	if (!full && start === 0 && end === size - 1 && typeof FixedLengthStream === 'function') {
		return new Response(response.body.pipeThrough(new FixedLengthStream(size)), { status: 206, headers });
	}
	const bytes = full ? full.slice(start, end + 1) : await readVideoRange(response.body, start, end);
	return new Response(bytes, { status: 206, headers });
}

export default {
	async fetch(request, env) {
		if (request.method !== 'GET' && request.method !== 'HEAD') {
			return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
		}

		const plan = planHostRequest(request.url);
		if (plan.action === 'pass') {
			const pathname = new URL(request.url).pathname;
			if (pathname.startsWith('/videos/') && pathname.endsWith('.mp4')) {
				return videoResponse(request, env.ASSETS, pathname);
			}
			const response = await env.ASSETS.fetch(request);
			// A wildcard in _headers would also cache misses. Assets can return 304 for the HTML 404 page.
			if (HASHED_BLOG_MEDIA.test(pathname) && (response.status === 200 || response.status === 304)
				&& response.headers.get('Content-Type')?.startsWith('image/')) {
				const image = new Response(response.body, response);
				image.headers.set('Cache-Control', 'public, max-age=31536000, immutable');
				return image;
			}
			return response.status === 404 && pathname.startsWith(`${BLOG_PATH}/`)
				? blogNotFound(request, env)
				: response;
		}
		if (plan.action === 'redirect') return Response.redirect(plan.location, plan.status);
		if (plan.action === 'not-found') {
			return new URL(request.url).hostname === LEGACY_BLOG_HOST
				? blogNotFound(request, env)
				: new Response('Not found', { status: 404 });
		}

		const response = await env.ASSETS.fetch(withAssetPath(request, plan.pathname));
		return response.status === 404 && new URL(request.url).pathname.startsWith(`${BLOG_PATH}/`)
			? blogNotFound(request, env)
			: response;
	},
};

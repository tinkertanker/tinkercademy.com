import type { APIRoute, InferGetStaticPropsType } from 'astro';
import sharp from 'sharp';
import { losslessBlogPngs } from '../../lib/blog-images';

export function getStaticPaths() {
	return Array.from(losslessBlogPngs, ([src, hash]) => ({ params: { hash }, props: { src } }));
}

// Astro's WebP lossless option is service-wide, not a per-image quality setting.
type Props = InferGetStaticPropsType<typeof getStaticPaths>;
export const GET: APIRoute<Props> = async ({ props: { src } }) => {
	const webp = await sharp(`public${src}`).webp({ lossless: true, exact: true }).toBuffer();
	return new Response(new Uint8Array(webp), { headers: { 'Content-Type': 'image/webp' } });
};

import media from '../../docs/migrations/medium/media-manifest.json';

export const articleImageWidth = 832;

// The article markup and static WebP endpoint must agree on which originals have a variant.
export const losslessBlogPngs = new Map(
	media.assets
		.filter(({ localPath, animated, width, bytes }) =>
			localPath.endsWith('.png') && !animated && width <= articleImageWidth * 2 && bytes >= 1024 * 1024)
		.map(({ localPath, sha256 }) => [localPath, sha256]),
);

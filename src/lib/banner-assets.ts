import manifest from '../generated/banner-assets.json';

export type BannerAsset = {
	background: string;
	foreground: string;
	mobileForeground?: string;
	smallForeground?: string;
	card?: string;
	backgroundWidth: number;
	backgroundHeight: number;
	foregroundWidth: number;
	foregroundHeight: number;
	stamp?: string;
	stampWidth?: number;
	stampHeight?: number;
};

export function getBannerAsset(src: string | null | undefined): BannerAsset | null {
	if (!src) return null;
	return (manifest.images as Record<string, BannerAsset>)[src] ?? null;
}

// The preload and image must select the same file at each viewport and DPR.
export function getBannerForeground(asset: BannerAsset) {
	const src = asset.foreground;
	if (asset.mobileForeground) {
		return {
			src,
			srcset: `${asset.mobileForeground} 560w, ${src} ${asset.foregroundWidth}w`,
			sizes: '(max-width: 809px) 68vw, min(47vw, 749px)',
		};
	}
	if (!asset.smallForeground) return { src };
	return {
		src,
		srcset: `${asset.smallForeground} 800w, ${src} ${asset.foregroundWidth}w`,
		sizes: '(max-width: 809px) min(100vw, 390px), min(52vw, 680px)',
	};
}

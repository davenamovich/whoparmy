/**
 * Amazon product-image hygiene (shared logic mirrored in bot/src/lib/amazon/image-url.ts).
 * Product pages leak junk into og:image/gallery data: SVG sprites, tiny 38px thumbnails, site
 * graphics (/images/G/…), and 350px QL50 previews. Keep only real photo IDs and request a
 * large render; anything else is dropped so the UI shows an honest "no photo" state.
 */
const ID_RE = /\/images\/I\/([A-Za-z0-9%+_-]+?)(?:\.[^/]*)?$/;

export function amazonImageId(url: string): string | null {
  return ID_RE.exec(url.split("?")[0] ?? "")?.[1] ?? null;
}

export function cleanAmazonImage(url: string | null | undefined, size = 1000): string | null {
  const raw = String(url ?? "").trim();
  if (!/^https:\/\//i.test(raw)) return null;
  const path = raw.split("?")[0] ?? "";
  if (/\.(svg|gif|webp\.svg)$/i.test(path)) return null;
  if (/\/images\/G\//i.test(path)) return null; // site graphics / sprites
  if (/(sprite|play-?button|360_icon|PKplay|play-icon|transparent-pixel|grey-pixel)/i.test(path))
    return null;
  if (
    !/(?:^|\.)(?:media-amazon\.com|ssl-images-amazon\.com)\//i.test(raw.replace(/^https:\/\//i, ""))
  )
    return raw; // non-Amazon host: leave as-is
  const id = amazonImageId(path);
  if (!id) return raw; // Amazon-hosted but not a /images/I/ photo path: keep unless junk (filtered above)
  if (id.length < 9) return null;
  // Tiny crops (e.g. _SX38_SY50_CR) are thumbnails/icons, not product photos.
  const tiny = /_S[XYL](\d{1,3})_/.exec(path);
  if (tiny && Number(tiny[1]) < 100) return null;
  return `https://m.media-amazon.com/images/I/${id}._AC_SL${size}_.jpg`;
}

/**
 * Real product photos are roughly square-ish. Listing pages also leak wide promo strips and
 * tiny badges under ordinary-looking photo ids (e.g. a 320x45 banner shared by unrelated
 * products), which no URL rule can catch. Judge by the rendered shape instead.
 */
export function looksLikeBanner(width: number, height: number): boolean {
  if (!width || !height) return false; // not decoded yet — can't judge
  if (Math.min(width, height) < 120) return true; // strip / badge / thumbnail
  const ratio = width / height;
  return ratio > 2.5 || ratio < 0.4;
}

/** Is this loaded <img> a banner rather than a product photo? (Safe to call before load: returns false.) */
export function isBannerImg(img: HTMLImageElement | null | undefined): boolean {
  return !!img && img.complete && looksLikeBanner(img.naturalWidth, img.naturalHeight);
}

/** Clean + de-duplicate by image id, preserving order. */
export function cleanAmazonImages(
  urls: (string | null | undefined)[],
  size = 1000,
  max = 8,
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const u of urls) {
    const c = cleanAmazonImage(u, size);
    if (!c) continue;
    const key = amazonImageId(c) ?? c;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(c);
    if (out.length >= max) break;
  }
  return out;
}

import Image from "next/image";
import { SUBURB_PHOTOS } from "./suburbPhotos";

/**
 * Real Melbourne photography from Wikimedia Commons (free-licence files;
 * licence terms are on each Commons file page, linked in the credits).
 * These are illustrative suburb photographs — never a photo of the actual
 * listing, and labelled as such wherever they appear.
 * Images load unoptimized, straight from Wikimedia: the Next image
 * optimizer's SSRF guard rejects hosts that resolve to private IPs
 * (as Wikimedia does behind some proxies), which blanked every photo.
 */
export interface RoostPhoto {
  src: string;
  alt: string;
  credit: string;
  filePage: string;
  position: string;
}

const DRUMMOND: Omit<RoostPhoto, "position"> = {
  src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c8/Drummond_Street_Terrace_Houses.jpg/960px-Drummond_Street_Terrace_Houses.jpg?utm_source=commons.wikimedia.org&utm_campaign=index&utm_content=thumbnail&_=20130522021810",
  alt: "Terrace houses on Drummond Street, Carlton",
  credit: "Drummond Street terraces, Carlton — rexness, via Wikimedia Commons",
  filePage: "https://commons.wikimedia.org/wiki/File:Drummond_Street_Terrace_Houses.jpg",
};
const VICTORIAN: Omit<RoostPhoto, "position"> = {
  src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a0/Victorian_Terrace_Houses%2C_Melbourne%2C_Australia.jpg/960px-Victorian_Terrace_Houses%2C_Melbourne%2C_Australia.jpg?utm_source=commons.wikimedia.org&utm_campaign=index&utm_content=thumbnail&_=20130120101707",
  alt: "Victorian terrace houses in Melbourne",
  credit: "Victorian terrace houses, Melbourne — Rexness, via Wikimedia Commons",
  filePage: "https://commons.wikimedia.org/wiki/File:Victorian_Terrace_Houses,_Melbourne,_Australia.jpg",
};

export const HERO_PHOTO: RoostPhoto = { ...DRUMMOND, position: "50% 42%" };
export const PHOTO_CREDITS: RoostPhoto[] = [HERO_PHOTO, { ...VICTORIAN, position: "50% 50%" }];

/** Deterministic per-listing hash: same listing, same starting photo on
 * every reload; different listings in one suburb start on different
 * neighbourhood photos, so a street of cards does not repeat. */
export function photoSeed(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
const FALLBACK_CROPS: RoostPhoto[] = [
  { ...DRUMMOND, position: "50% 38%" }, { ...VICTORIAN, position: "50% 45%" },
  { ...DRUMMOND, position: "18% 62%" }, { ...VICTORIAN, position: "82% 58%" },
];
export function galleryFor(suburb: string, key: string): RoostPhoto[] {
  const set = SUBURB_PHOTOS[suburb];
  if (!set?.length) return FALLBACK_CROPS;
  // Curated order: first two are hero-quality. Randomise the starting frame
  // only within that hero pool so a weak frame never leads a card; the rest
  // follow behind the arrows.
  const heroPool = Math.min(2, set.length);
  const start = photoSeed(key) % heroPool;
  const ordered = [set[start]!, ...set.filter((_, i) => i !== start)];
  return ordered.map((photo) => ({ ...photo, position: photo.position ?? "50% 50%" }));
}
export function photoFor(suburb: string, key: string): RoostPhoto {
  return galleryFor(suburb, key)[0]!;
}
export default function ListingPhoto({ seed, suburb }: { seed: string; suburb: string }) {
  const photo = photoFor(suburb, seed);
  return (
    <Image
      className="cardPhoto"
      src={photo.src}
      alt={`${photo.alt} (neighbourhood photo, illustrative, not this ${suburb} property)`}
      fill unoptimized
      sizes="(max-width: 900px) 100vw, 560px"
      style={{ objectPosition: photo.position }}
    />
  );
}

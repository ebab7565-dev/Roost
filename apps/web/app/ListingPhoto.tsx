import Image from "next/image";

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

/** Two real photographs, varied by crop so cards do not look identical. */
const CARD_CROPS: RoostPhoto[] = [
  { ...DRUMMOND, position: "50% 38%" },
  { ...VICTORIAN, position: "50% 45%" },
  { ...DRUMMOND, position: "18% 62%" },
  { ...VICTORIAN, position: "82% 58%" },
];
export function photoFor(seed: number): RoostPhoto {
  return CARD_CROPS[Math.abs(seed) % CARD_CROPS.length] ?? HERO_PHOTO;
}
/** Gallery: every licensed crop, rotated so each card starts differently.
 * All frames are illustrative suburb photography, never the property. */
export function galleryFor(seed: number): RoostPhoto[] {
  const start = Math.abs(seed) % CARD_CROPS.length;
  return CARD_CROPS.map((_, i) => CARD_CROPS[(start + i) % CARD_CROPS.length]!);
}

export default function ListingPhoto({ seed, suburb }: { seed: number; suburb: string }) {
  const photo = photoFor(seed);
  return (
    <Image
      className="cardPhoto"
      src={photo.src}
      alt={`${photo.alt} (illustrative suburb photography, not this ${suburb} property)`}
      fill unoptimized
      sizes="(max-width: 900px) 100vw, 560px"
      style={{ objectPosition: photo.position }}
    />
  );
}

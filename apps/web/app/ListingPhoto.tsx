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

/** Licensed city-level fallback photography (Wikimedia Commons PD/CC) for
 *  expansion-city suburbs without a curated suburb set yet. Labelled as a
 *  city photo — never as the suburb or the property. Alt/credit name the
 *  place actually pictured. */
export const CITY_PHOTOS: Record<string, RoostPhoto[]> = {
  Sydney: [
    { src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/29/Phillip_Street_Terraces.jpg/1280px-Phillip_Street_Terraces.jpg",
      alt: "Terrace houses on Phillip Street, Sydney CBD",
      credit: "Phillip Street Terraces, Sydney — via Wikimedia Commons",
      filePage: "https://commons.wikimedia.org/wiki/File:Phillip_Street_Terraces.jpg", position: "50% 50%" },
    { src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e0/Watch_House_Terrace_01.jpg/1280px-Watch_House_Terrace_01.jpg",
      alt: "Watch House Terrace, Erskine Street, Sydney",
      credit: "Watch House Terrace, Sydney — via Wikimedia Commons",
      filePage: "https://commons.wikimedia.org/wiki/File:Watch_House_Terrace_01.jpg", position: "50% 50%" },
  ],
  Brisbane: [
    { src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1c/Queenslander_House_Brisbane1.jpg/1280px-Queenslander_House_Brisbane1.jpg",
      alt: "Queenslander-style house in Brisbane",
      credit: "Queenslander house, Brisbane — Wade Johanson, CC BY 2.0, via Wikimedia Commons",
      filePage: "https://commons.wikimedia.org/wiki/File:Queenslander_House_Brisbane1.jpg", position: "50% 50%" },
    { src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0c/Queenslander_style_house_in_Paddington%2C_Queensland%2C_2019.jpg/1280px-Queenslander_style_house_in_Paddington%2C_Queensland%2C_2019.jpg",
      alt: "Queenslander-style house in Paddington, Brisbane",
      credit: "Queenslander house, Paddington — Chris Olszewski, CC BY-SA 4.0, via Wikimedia Commons",
      filePage: "https://commons.wikimedia.org/wiki/File:Queenslander_style_house_in_Paddington,_Queensland,_2019.jpg", position: "50% 50%" },
  ],
  Perth: [
    { src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d8/William_Street%2C_Perth%2C_August_2022.jpg/1280px-William_Street%2C_Perth%2C_August_2022.jpg",
      alt: "William Street, Perth, at the Northbridge boundary",
      credit: "William Street, Perth — Calistemon, via Wikimedia Commons",
      filePage: "https://commons.wikimedia.org/wiki/File:William_Street,_Perth,_August_2022.jpg", position: "50% 50%" },
    { src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fd/Outram_Street_Terraces%2C_West_Perth%2C_March_2022_02.jpg/1280px-Outram_Street_Terraces%2C_West_Perth%2C_March_2022_02.jpg",
      alt: "Outram Street Terraces, West Perth",
      credit: "Outram Street Terraces, West Perth — Calistemon, via Wikimedia Commons",
      filePage: "https://commons.wikimedia.org/wiki/File:Outram_Street_Terraces,_West_Perth,_March_2022_02.jpg", position: "50% 50%" },
  ],
  Adelaide: [
    { src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1f/North_Adelaide_King_William_Road.jpg/1280px-North_Adelaide_King_William_Road.jpg",
      alt: "King William Road, North Adelaide, looking to the city",
      credit: "North Adelaide, King William Road — via Wikimedia Commons",
      filePage: "https://commons.wikimedia.org/wiki/File:North_Adelaide_King_William_Road.jpg", position: "50% 50%" },
    { src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4b/Adelaide-NthTce-EastEnd-TerraceHouses-Aug08.jpg/1280px-Adelaide-NthTce-EastEnd-TerraceHouses-Aug08.jpg",
      alt: "Terrace houses on North Terrace, Adelaide east end",
      credit: "North Terrace terrace houses, Adelaide — via Wikimedia Commons",
      filePage: "https://commons.wikimedia.org/wiki/File:Adelaide-NthTce-EastEnd-TerraceHouses-Aug08.jpg", position: "50% 50%" },
  ],
};
export function galleryFor(suburb: string, key: string, city?: string): RoostPhoto[] {
  // Suburb sets are Melbourne-curated; a same-named suburb in another city
  // (Kensington) must not borrow Melbourne photos.
  const set = (!city || city === "Melbourne") ? SUBURB_PHOTOS[suburb] : undefined;
  if (!set?.length) {
    const citySet = city ? CITY_PHOTOS[city] : undefined;
    if (citySet?.length) {
      const start = photoSeed(key) % citySet.length;
      return [citySet[start]!, ...citySet.filter((_, i) => i !== start)];
    }
    return FALLBACK_CROPS;
  }
  // Curated order: first two are hero-quality. Randomise the starting frame
  // only within that hero pool so a weak frame never leads a card; the rest
  // follow behind the arrows.
  const heroPool = Math.min(2, set.length);
  const start = photoSeed(key) % heroPool;
  const ordered = [set[start]!, ...set.filter((_, i) => i !== start)];
  return ordered.map((photo) => ({ ...photo, position: photo.position ?? "50% 50%" }));
}
export function photoFor(suburb: string, key: string, city?: string): RoostPhoto {
  return galleryFor(suburb, key, city)[0]!;
}
export default function ListingPhoto({ seed, suburb, city }: { seed: string; suburb: string; city?: string }) {
  const photo = photoFor(suburb, seed, city);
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

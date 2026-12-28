export type AnchorKind = "campus" | "work" | "hospital" | "cbd";
export type CitySlug = "melbourne" | "sydney" | "brisbane" | "perth" | "adelaide";
export interface City { slug: CitySlug; name: string; defaultAnchor: string }
export const CITIES: City[] = [
  { slug: "melbourne", name: "Melbourne", defaultAnchor: "monash-clayton" },
  { slug: "sydney", name: "Sydney", defaultAnchor: "usyd-camperdown" },
  { slug: "brisbane", name: "Brisbane", defaultAnchor: "uq-st-lucia" },
  { slug: "perth", name: "Perth", defaultAnchor: "perth-cbd" },
  { slug: "adelaide", name: "Adelaide", defaultAnchor: "adelaide-university-city" },
];
export const cityBySlug = (slug: string): City =>
  CITIES.find(c => c.slug === slug) ?? CITIES[0]!;

export interface Anchor {
  slug: string; name: string; kind: AnchorKind; city: CitySlug;
  /** Catalogue slug whose listings/PT estimates serve this anchor. New-city
   *  anchors are their own catalogue slug; Melbourne work/hospital anchors
   *  still reuse the nearest campus catalogue (labelled prototype). */
  dataCampusSlug: string; note?: string;
}
const a = (slug: string, name: string, kind: AnchorKind, city: CitySlug,
  dataCampusSlug = slug, note?: string): Anchor =>
  ({ slug, name, kind, city, dataCampusSlug, note });

export const ANCHORS: Anchor[] = [
  // Melbourne (existing catalogue)
  a("monash-clayton", "Monash Clayton", "campus", "melbourne"),
  a("monash-caulfield", "Monash Caulfield", "campus", "melbourne"),
  a("unimelb-parkville", "UniMelb Parkville", "campus", "melbourne"),
  a("rmit-city", "RMIT City", "campus", "melbourne"),
  a("deakin-burwood", "Deakin Burwood", "campus", "melbourne"),
  a("latrobe-bundoora", "La Trobe Bundoora", "campus", "melbourne"),
  a("swinburne-hawthorn", "Swinburne Hawthorn", "campus", "melbourne"),
  a("melbourne-cbd", "Melbourne CBD (work)", "cbd", "melbourne", "rmit-city",
    "Prototype: CBD results reuse City catalogue until CBD anchors have own PT model."),
  a("monash-health-clayton", "Monash Health Clayton (hospital)", "hospital", "melbourne",
    "monash-clayton", "Prototype: hospital results reuse Clayton catalogue."),
  a("box-hill-hospital", "Box Hill Hospital", "hospital", "melbourne", "deakin-burwood",
    "Prototype: Box Hill results reuse Burwood catalogue until own PT model."),
  a("docklands-work", "Docklands (work)", "work", "melbourne", "rmit-city",
    "Prototype: Docklands results reuse City catalogue."),
  // Sydney (research catalogue checked 2026-12-28; thin vs Melbourne — see docs)
  a("usyd-camperdown", "University of Sydney, Camperdown", "campus", "sydney"),
  a("uts-city", "UTS City", "campus", "sydney"),
  a("unsw-kensington", "UNSW Kensington", "campus", "sydney"),
  a("macquarie-university", "Macquarie University", "campus", "sydney"),
  a("sydney-cbd", "Sydney CBD (work)", "cbd", "sydney"),
  a("rpa-hospital", "Royal Prince Alfred Hospital", "hospital", "sydney"),
  a("prince-of-wales-hospital", "Prince of Wales Hospital, Randwick", "hospital", "sydney"),
  // Brisbane
  a("uq-st-lucia", "UQ St Lucia", "campus", "brisbane"),
  a("qut-gardens-point", "QUT Gardens Point", "campus", "brisbane"),
  a("griffith-nathan", "Griffith Nathan", "campus", "brisbane"),
  a("brisbane-cbd", "Brisbane CBD (work)", "cbd", "brisbane"),
  a("royal-brisbane-hospital", "Royal Brisbane and Women's Hospital", "hospital", "brisbane"),
  a("pa-hospital", "Princess Alexandra Hospital", "hospital", "brisbane"),
  // Perth
  a("uwa-crawley", "UWA Crawley", "campus", "perth"),
  a("curtin-bentley", "Curtin Bentley", "campus", "perth"),
  a("ecu-joondalup", "ECU Joondalup", "campus", "perth"),
  a("murdoch-university", "Murdoch University", "campus", "perth"),
  a("perth-cbd", "Perth CBD (work)", "cbd", "perth"),
  a("royal-perth-hospital", "Royal Perth Hospital", "hospital", "perth"),
  a("fiona-stanley-hospital", "Fiona Stanley Hospital", "hospital", "perth"),
  // Adelaide
  a("adelaide-university-city", "Adelaide University, City", "campus", "adelaide"),
  a("flinders-bedford-park", "Flinders Bedford Park", "campus", "adelaide"),
  a("adelaide-cbd", "Adelaide CBD (work)", "cbd", "adelaide"),
  a("royal-adelaide-hospital", "Royal Adelaide Hospital", "hospital", "adelaide"),
  a("flinders-medical-centre", "Flinders Medical Centre", "hospital", "adelaide"),
];
export const anchorBySlug = (slug: string): Anchor =>
  ANCHORS.find(x => x.slug === slug) ?? ANCHORS[0]!;
export const anchorsForCity = (city: CitySlug): Anchor[] =>
  ANCHORS.filter(x => x.city === city);

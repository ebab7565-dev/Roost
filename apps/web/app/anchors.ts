export type AnchorKind = "campus" | "work" | "hospital" | "cbd";
export interface Anchor { slug: string; name: string; kind: AnchorKind; dataCampusSlug: string; note?: string }
export const ANCHORS: Anchor[] = [
  { slug:"monash-clayton", name:"Monash Clayton", kind:"campus", dataCampusSlug:"monash-clayton" },
  { slug:"monash-caulfield", name:"Monash Caulfield", kind:"campus", dataCampusSlug:"monash-caulfield" },
  { slug:"unimelb-parkville", name:"UniMelb Parkville", kind:"campus", dataCampusSlug:"unimelb-parkville" },
  { slug:"rmit-city", name:"RMIT City", kind:"campus", dataCampusSlug:"rmit-city" },
  { slug:"deakin-burwood", name:"Deakin Burwood", kind:"campus", dataCampusSlug:"deakin-burwood" },
  { slug:"latrobe-bundoora", name:"La Trobe Bundoora", kind:"campus", dataCampusSlug:"latrobe-bundoora" },
  { slug:"swinburne-hawthorn", name:"Swinburne Hawthorn", kind:"campus", dataCampusSlug:"swinburne-hawthorn" },
  { slug:"melbourne-cbd", name:"Melbourne CBD (work)", kind:"cbd", dataCampusSlug:"rmit-city", note:"Prototype: CBD results reuse City catalogue until CBD anchors have own PT model." },
  { slug:"monash-health-clayton", name:"Monash Health Clayton (hospital)", kind:"hospital", dataCampusSlug:"monash-clayton", note:"Prototype: hospital results reuse Clayton catalogue." },
  { slug:"box-hill-hospital", name:"Box Hill Hospital", kind:"hospital", dataCampusSlug:"deakin-burwood", note:"Prototype: Box Hill results reuse Burwood catalogue until own PT model." },
  { slug:"docklands-work", name:"Docklands (work)", kind:"work", dataCampusSlug:"rmit-city", note:"Prototype: Docklands results reuse City catalogue." },
];
export const anchorBySlug=(slug:string):Anchor=>ANCHORS.find(a=>a.slug===slug) ?? ANCHORS[0]!;

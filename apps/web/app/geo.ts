/** Approximate suburb centres (WGS84) for map pins. Privacy rule: Roost
 * never pins an exact address unless a source publicly lists it; staging
 * observations only carry suburb, so pins are suburb-centre approximate
 * and labelled as such. */
export const SUBURB_CENTRES: Record<string, [number, number]> = {
  "Ashwood": [-37.866, 145.101], "Box Hill": [-37.819, 145.123],
  "Box Hill South": [-37.836, 145.125], "Brunswick": [-37.767, 144.960],
  "Bundoora": [-37.693, 145.061], "Burwood": [-37.852, 145.102],
  "Burwood East": [-37.856, 145.128], "Camberwell": [-37.826, 145.058],
  "Carlton": [-37.800, 144.967], "Carnegie": [-37.889, 145.057],
  "Caulfield East": [-37.884, 145.043], "Caulfield North": [-37.869, 145.030],
  "Caulfield South": [-37.889, 145.026], "Chadstone": [-37.885, 145.083],
  "Clayton": [-37.923, 145.120], "Clayton South": [-37.937, 145.120],
  "Elsternwick": [-37.883, 145.000], "Glen Waverley": [-37.879, 145.165],
  "Greensborough": [-37.705, 145.101], "Hawthorn": [-37.822, 145.035],
  "Hawthorn East": [-37.827, 145.055], "Kensington": [-37.794, 144.928],
  "Kew East": [-37.803, 145.065], "Kingsbury": [-37.723, 145.033],
  "Lalor": [-37.665, 145.017], "Malvern East": [-37.874, 145.061],
  "Melbourne CBD": [-37.814, 144.963], "Mount Waverley": [-37.877, 145.130],
  "North Melbourne": [-37.804, 144.941], "Northcote": [-37.770, 144.999],
  "Notting Hill": [-37.907, 145.131], "Oakleigh": [-37.900, 145.089],
  "Oakleigh East": [-37.899, 145.108], "Parkville": [-37.784, 144.950],
  "Prahran": [-37.851, 144.992], "Preston": [-37.740, 145.011],
  "Reservoir": [-37.718, 145.011], "Richmond": [-37.824, 145.001],
  "Springvale South": [-37.963, 145.138], "St Kilda East": [-37.863, 145.001],
  "Thornbury": [-37.754, 145.005], "West Melbourne": [-37.809, 144.941],
  "Bentleigh": [-37.918, 145.038], "Bentleigh East": [-37.912, 145.065],
  "Box Hill North": [-37.808, 145.125], "Brunswick East": [-37.770, 144.978],
  "Brunswick West": [-37.764, 144.924], "Coburg": [-37.742, 144.966],
  "Collingwood": [-37.800, 144.986], "Footscray": [-37.801, 144.900],
  "Glen Huntly": [-37.894, 145.040], "Mitcham": [-37.817, 145.189],
  "Noble Park": [-37.972, 145.180], "Ormond": [-37.903, 145.040],
  "South Yarra": [-37.839, 144.992], "Southbank": [-37.825, 144.966],
  // Expansion cities (2026-12-28): suburb-centre pins, approximate.
  "Newtown": [-33.898, 151.179], "Glebe": [-33.880, 151.186],
  "Randwick": [-33.914, 151.241], "Macquarie Park": [-33.783, 151.125],
  "North Ryde": [-33.795, 151.130], "Redfern": [-33.892, 151.205],
  "Ultimo": [-33.880, 151.198], "Chippendale": [-33.886, 151.200],
  "St Lucia": [-27.500, 153.008], "West End": [-27.481, 153.007],
  "Mount Gravatt East": [-27.540, 153.083], "Upper Mount Gravatt": [-27.560, 153.082],
  "Herston": [-27.450, 153.025], "South Brisbane": [-27.481, 153.019],
  "Brisbane City": [-27.470, 153.026], "Woolloongabba": [-27.494, 153.035],
  "Victoria Park": [-31.968, 115.891], "East Victoria Park": [-31.980, 115.900],
  "Perth": [-31.953, 115.858], "Bentley": [-32.005, 115.898],
  "Murdoch": [-32.066, 115.838], "Joondalup": [-31.745, 115.768],
  "Adelaide": [-34.928, 138.600], "Bedford Park": [-35.023, 138.566],
  "Norwood": [-34.921, 138.631], "Stepney": [-34.913, 138.622],
  "Kensington Gardens": [-34.923, 138.647],
};
/** City-qualified suburb centres where the name repeats across cities. */
export const CITY_SUBURB_CENTRES: Record<string, [number, number]> = {
  "Sydney:Kensington": [-33.911, 151.224], "Melbourne:Kensington": [-37.794, 144.928],
};
export function suburbCentre(suburb: string, city?: string): [number, number] | undefined {
  return (city ? CITY_SUBURB_CENTRES[`${city}:${suburb}`] : undefined) ?? SUBURB_CENTRES[suburb];
}
export const ANCHOR_CENTRES: Record<string, [number, number]> = {
  "monash-clayton": [-37.911, 145.134], "monash-caulfield": [-37.877, 145.045],
  "unimelb-parkville": [-37.796, 144.961], "rmit-city": [-37.808, 144.963],
  "deakin-burwood": [-37.847, 145.115], "latrobe-bundoora": [-37.721, 145.048],
  "swinburne-hawthorn": [-37.822, 145.038], "melbourne-cbd-work": [-37.814, 144.963],
  "docklands-work": [-37.815, 144.945], "monash-health-clayton": [-37.923, 145.121],
  "box-hill-hospital": [-37.819, 145.121],
  "usyd-camperdown": [-33.888, 151.187], "uts-city": [-33.883, 151.201],
  "unsw-kensington": [-33.917, 151.231], "macquarie-university": [-33.775, 151.113],
  "sydney-cbd": [-33.868, 151.209], "rpa-hospital": [-33.889, 151.183],
  "prince-of-wales-hospital": [-33.918, 151.242],
  "uq-st-lucia": [-27.497, 153.013], "qut-gardens-point": [-27.477, 153.028],
  "griffith-nathan": [-27.552, 153.052], "brisbane-cbd": [-27.470, 153.026],
  "royal-brisbane-hospital": [-27.448, 153.029], "pa-hospital": [-27.498, 153.034],
  "uwa-crawley": [-31.981, 115.819], "curtin-bentley": [-32.006, 115.895],
  "ecu-joondalup": [-31.745, 115.770], "murdoch-university": [-32.066, 115.835],
  "perth-cbd": [-31.953, 115.858], "royal-perth-hospital": [-31.955, 115.873],
  "fiona-stanley-hospital": [-32.072, 115.844],
  "adelaide-university-city": [-34.921, 138.604], "flinders-bedford-park": [-35.026, 138.569],
  "adelaide-cbd": [-34.928, 138.600], "royal-adelaide-hospital": [-34.920, 138.587],
  "flinders-medical-centre": [-35.023, 138.568],
};
export function osmEmbedUrl(lat: number, lon: number, span = 0.035): string {
  const bbox = [lon - span, lat - span * 0.7, lon + span, lat + span * 0.7]
    .map(n => n.toFixed(5)).join("%2C");
  return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat}%2C${lon}`;
}
export function osmLinkUrl(lat: number, lon: number): string {
  return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=14/${lat}/${lon}`;
}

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
};
export const ANCHOR_CENTRES: Record<string, [number, number]> = {
  "monash-clayton": [-37.911, 145.134], "monash-caulfield": [-37.877, 145.045],
  "unimelb-parkville": [-37.796, 144.961], "rmit-city": [-37.808, 144.963],
  "deakin-burwood": [-37.847, 145.115], "latrobe-bundoora": [-37.721, 145.048],
  "swinburne-hawthorn": [-37.822, 145.038], "melbourne-cbd-work": [-37.814, 144.963],
  "docklands-work": [-37.815, 144.945], "monash-health-clayton": [-37.923, 145.121],
  "box-hill-hospital": [-37.819, 145.121],
};
export function osmEmbedUrl(lat: number, lon: number, span = 0.035): string {
  const bbox = [lon - span, lat - span * 0.7, lon + span, lat + span * 0.7]
    .map(n => n.toFixed(5)).join("%2C");
  return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat}%2C${lon}`;
}
export function osmLinkUrl(lat: number, lon: number): string {
  return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=14/${lat}/${lon}`;
}

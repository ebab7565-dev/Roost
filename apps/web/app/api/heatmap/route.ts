import { NextResponse } from "next/server";
import { heatmapData } from "../../../lib/heatmap";
import { isResearchCatalogueMode } from "../../../lib/env";
export const dynamic = "force-dynamic";
/** Read-only research snapshot for the heatmap. No writes, no API key. */
export async function GET() {
  if (!isResearchCatalogueMode())
    return NextResponse.json({ pins: [], suburbs: [], cities: [], checkedDates: [],
      exactPins: 0, suburbPins: 0, listedAddressPins: 0,
      snapshotNote: "Research catalogue is only shown in staging/public demo." });
  return NextResponse.json(heatmapData());
}

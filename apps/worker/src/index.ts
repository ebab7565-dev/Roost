export const jobs = [
  { name:"ingest-direct", schedule:"on submission", description:"Validate, risk-score, moderation queue" },
  { name:"ingest-paste-email", schedule:"on submission", description:"Parse preview, never auto-publish private capture" },
  { name:"ingest-feed", schedule:"hourly when partners exist", description:"CSV/REAXML/partner API under licence" },
  { name:"dedupe", schedule:"nightly", description:"Exact then fuzzy entity resolution" },
  { name:"enrich", schedule:"nightly", description:"Geocode, commute, true cost" },
  { name:"freshness", schedule:"daily", description:"Decay, reconfirm day 7, expire rooms day 14" },
  { name:"listings-refresh", schedule:"daily + manual import", description:"Recheck public-source observations, log price/availability changes, dedupe, drop stale >21d (staging)" },
  { name:"alerts", schedule:"batched", description:"Saved-search matches with consent and unsubscribe" },
  { name:"gtfs-refresh", schedule:"weekly", description:"PTV GTFS download, validate, rebuild commute cache" },
] as const;
export function listJobs(): string[] { return jobs.map(j => j.name); }

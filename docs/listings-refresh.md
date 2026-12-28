# Listings: real, continually updated, accurate (staging demonstration)

Eb priority (2026-12-27): get real listings online first, continually
updated and accurate, truly functional demonstration on private staging.
Proper sustainable methodology before public launch.

## How listings get in now
1. Individual public pages are read one by one (Flatmates, Gumtree,
   portals, providers, university boards). Factual observations only:
   suburb, price, type, availability, bills/bond if shown, source link,
   checked-at timestamp, confidence. Original Roost summaries; licensed
   suburb photography labelled illustrative. No copied photos or copy,
   no bulk scraping, no private-group bypass.
2. Capture imports (paste/CSV/JSON) feed the same observation format:
   `node scripts/refresh-listings.mjs <file.json|file.csv>` merges into
   `apps/web/app/observations.json`, dedupes by source page + room identity (newest check
   wins; one property/rate-card page can carry several room types), logs price/availability changes to `refresh-log.json`, drops
   observations not rechecked within 21 days.
3. Search enriches every observation: true weekly cost (rent + estimated
   bills), PT estimate, freshness/accuracy label (source, checked date,
   confidence), stale demotion after 7 days, expiry 7 days rooms/sublets
   and 14 days others from last check. View source opens the original.
4. Refresh loop: worker job `listings-refresh` is registered; today the
   recheck itself is a manual/agent research pass plus manual import,
   change log and stale removal — no scheduler fetches sources yet.
   Expiry cliff: rooms/sublets checked 2026-12-27 expire 2027-01-03,
   rooms/sublets checked 2026-12-28 expire 2027-01-04, and the rest expire
   2027-01-10/11 unless rechecked, so recheck before then.
   Enquiries/payments
   to real posters do not go through Roost yet; View source is the path.

## Honest limits
- Staging only (SSO-private, noindex). Public-source observations are
  excluded in production mode in code.
- Availability is as checked, not live inventory. Cards say so.
- PT times are fixture estimates until real PTV GTFS is loaded.

## Pre-public-launch methodology backlog (must do before public)
- Source registry: see `docs/source-registry.md` (~140 sources/channels,
  access route, terms class, freshness, partner route, priority). Before
  launch add robots/rate-limit policy, attribution and kill switch per
  source; default deny publish.
- Partner feeds/APIs under licence (uhomes/Amber/AHN, REAXML/CSV),
  Domain only with written approved purpose, no REA/Flatmates/Facebook
  scraping. Facebook/forum supply via consented relay + admin/captain
  invites only.
- Rights gate, moderation, invite queue, hosted DB/auth, legal review of
  privacy/terms, trademark/domain clearance, bought hero photography.

## All-campuses catalogue + source expansion (2026-12-27/28)
- 1550 unique observations: Melbourne 300, Sydney 317, Brisbane 329, Perth 300, Adelaide 304; Melbourne 300 across 7 campuses (Clayton 76, Caulfield 31,
  UniMelb Parkville 124, RMIT City 123, Deakin Burwood 28, La Trobe
  Bundoora 35, Swinburne Hawthorn 26; a place can serve two campuses, so
  443 campus views). Each observation carries `campusSlugs`; search
  filters by serving campus and PT is estimated per campus.
- 2026-12-28 expansion added 162 listings beyond Flatmates/Gumtree:
  Scape 27, UniLodge 14, Student Housing Australia 9, Domain 8, Iglu 7,
  Journal 7, realestate.com.au 7, ThinkCozy 7, UniMelb 5, Yugo 4,
  Monash/La Trobe/Swinburne/Amber/View 4 each, FlatmateFinders and
  UniMelb Off-Campus 3 each, plus Dwell, homestay, co-living, agencies
  and 2 Facebook-group posts found via a public index. Six cross-source
  duplicates and one no-campus listing were excluded. Flatmates is now
  Flatmates 998 of 1550 (64%) after deep city research; Melbourne-only Flatmates 99 of 300 (33%)
  checked 2026-12-28 (rooms/sublets recheck by 2027-01-04, rest 2027-01-11).
- Exact publicly listed addresses are shown for 148 listings; 25 carry
  geocoded exact pins, the rest are labelled street/suburb approximate.
- PT: Clayton fixture corridors unchanged; other campuses use a labelled
  rough suburb-centroid distance model (walk + wait + ride), median 4 min
  from the research estimates. Not live PTV data.
- Dedupe by source page + title/address: newest check wins, confidence
  breaks ties, campusSlugs/notes unioned (ingest + refresh script).

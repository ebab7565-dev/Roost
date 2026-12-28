# Roost source registry

Current state after the 2026-12-28 multi-city expansion: **359 research
listings** checked 27–28 Dec 2026 — Melbourne 300 (56 suburbs, 443 campus
views), Sydney 17, Brisbane 14, Perth 14, Adelaide 14 (603 anchor views
total). Flatmates is 99/359 (28%). New-city sources checked 2026-12-28 via
individual public pages/search snippets only (no bulk scraping, no private
groups, no copied photos/copy): Flatmates, Scape, Iglu, UniLodge, Student
One (via IDP), Campus Perth, Yugo, The Switch, Murdoch Village, Flinders
University residences, UNSW Study Stays, OzFlatmates, Zuwu, Genesis 1,
realestate.com.au, and aggregators Casita/Kosmate/IDP where operator pages
were not indexed (labelled lower confidence). New-city mix is
student-accommodation-heavy and thin (14–17 per city vs Melbourne 300);
several anchors rest on 1–3 listings (ECU Joondalup, Murdoch, Fiona
Stanley, RBWH, Flinders). Adelaide share-house crawls were 27–37 days old
at check (low confidence). 0/359 are publishable consented supply. New coverage includes Scape, UniLodge, Iglu,
Yugo, Journal, Dwell, Student Housing Australia, Amber/GoDorm, Casita,
UniAcco, Roomgo, Homestay.com, university residences/boards, Domain,
realestate.com.au, rent.com.au, View, Homely, FlatmateFinders, ThinkCozy,
co-living operators and agencies. Two Facebook-group posts were found via a
public index; direct Facebook groups/Marketplace remain blocked until Eb
connects Facebook and joins the relevant groups (see section 4). Reddit
public search surfaced no usable current Melbourne room posts on 28 Dec;
that is an indexing limit, not proof none exist. CAV/council rooming
registers prove registration, not vacancy or rent, so they are a trust and
operator-discovery layer rather than listing supply.

The registry below was researched 2026-12-28. Its opening catalogue audit
describes the pre-expansion 138-listing state; source/access guidance still
applies. Member/bed/listing counts are source claims, directional only.
Terms summaries are operational guidance, not legal advice.

---

# Roost — Melbourne room / roommate source registry

**Date:** 28 Dec 2026 · **Scope:** every lawful source type for Melbourne rooms, sharehouses, sublets, lease transfers, PBSA, homestay, co-living/BTR and rooming houses. **No outreach made. No bulk scraping, no private-group bypass, no photo/copy republication proposed.**

> Plain English: Roost today is basically Flatmates (99 of 138). The biggest lawful unlocks are (1) Facebook groups + Marketplace once Eb connects Facebook and joins/groups consent, (2) the other sharehouse sites Flatmates doesn't cover, (3) PBSA operators + aggregators as partner feeds, (4) university off-campus boards, and (5) direct-post supply from posters/operators. Everything else is long-tail coverage, trust checks, or referral partners — useful, but not listing volume.

## 1. Current Roost catalogue audit

Source: `~/workspace/nestegg-repo/apps/web/app/observations.json` — **138 listings, 17 distinct `sourceName` values** (checked 28 Dec 2026).

| sourceName | Count | Share |
|---|---:|---:|
| Flatmates | 99 | 72% |
| realestate.com.au | 8 | 6% |
| Domain | 7 | 5% |
| UniLodge | 6 | 4% |
| Gumtree | 4 | 3% |
| rent.com.au | 2 | 1% |
| Deakin University Accommodation | 2 | 1% |
| Betah, Cedar Elm Property, RoomingKos, Spire Student Living, Yugo, La Trobe University, Monash Accommodation (private provider) | 1 each (7) | 5% |
| GoDorm / Amber Student (incl. Scape Carlton, Iglu Flagstaff variants) | 3 total across 3 labels | 2% |

**Gaps that matter:** 0 Facebook (groups/Marketplace), 0 Flatmate Finders / Sharehouse / Homee / HousemateHive / Flatler, 0 Scape/Iglu/Journal/Dwell direct, 0 Student Housing Australia, 0 UniMelb Off-Campus Housing Network, 0 homestay, 0 co-living/BTR, 0 rooming-register-sourced operators. Concentration risk: if Flatmates terms/access change, 72% of catalogue is exposed.

## 2. How to read this registry

**Access method:** `PIR` = public individual research (human/agent reads individual public pages, records facts + link, no bulk scrape, no photos) · `PF` = partner feed/API/licence (only lawful route to bulk) · `CR` = consented relay (poster/operator agrees Roost republishes, ideally with their photos) · `DP` = direct post (supply posts natively on Roost) · `PC` = private capture (user pastes a link they can see; never auto-published).
**Terms codes:** `T1` site terms/copyright bar scraping + photo/copy reuse — facts+link only until licence · `T2` bulk needs written partner licence · `T3` poster consent + group/platform rules govern · `T4` public register — reuse with attribution, verify current terms, addresses may be suppressed · `T5` eligibility-gated, no public inventory — referral/info only.
**Freshness:** how fast inventory turns / recheck cadence. **Priority:** P0 do next, P1 soon, P2 later, P3 long-tail/reference. **In Roost:** Y (count) / N.
**Partner route** = who to approach later (no outreach in this research). Where a contact page is the route, that is stated generically rather than inventing an email.

**Universal rules for every source:** never copy/hotlink listing photos; never republish full ad copy; suburb-level location unless exact address is publicly listed by the poster/operator; expiry/reconfirm date on every research listing; takedown path; scam flags (pay-before-inspection, bond not via RTBA, lease transfer without landlord/agent consent).

---

## 3. Registry

### A. Property portals (whole place + some rooms/studios)

| Source | URL | Listing types / Melbourne coverage | Access | Terms | Freshness | Partner route | Pri | In Roost |
|---|---|---|---|---|---|---|---|---|
| realestate.com.au (REA) | realestate.com.au/rent | Whole rentals, studios, PBSA units via agents; all Melbourne | PIR, PF | T1/T2 | Daily | REA partner/API team | P0 | Y (8) |
| Domain | domain.com.au/rent | Whole rentals, studios; all Melbourne | PIR, PF | T1/T2 | Daily | Domain partner team | P0 | Y (7) |
| rent.com.au | rent.com.au | Whole + some share/room; national | PIR, PF | T1/T2 | Daily | Site partnership contact | P1 | Y (2) |
| View.com.au | view.com.au | Agent rentals incl. SHA student studios (seen in research) | PIR, PF | T1/T2 | Daily | Site contact | P1 | N |
| Homely | homely.com.au | Rentals via agents; also owns Snug/Fairy Floss admin link | PIR, PF | T1/T2 | Daily | Homely/Snug partnerships | P1 | N |
| Snug | snug.com | Rental applications/profiles, some listings | PF, CR | T2 | Daily | Snug partnerships | P2 | N |
| realcommercial / Commercial Real Estate | realcommercial.com.au | Rooming-house/BTR asset sales, not rooms | PIR (intel) | T1 | Weekly | n/a | P3 | N |
| Allhomes | allhomes.com.au | Mostly ACT; thin Melbourne | PIR | T1 | Daily | Domain group | P3 | N |
| Property.com.au / REA data products | property.com.au | Market data, not room supply | PF | T2 | Monthly | REA data team | P3 | N |
| SQM Research | sqmresearch.com.au | Vacancy/asking-rent benchmarks | PF (paid) | T2 | Weekly | SQM sales | P2 | N |
| CoreLogic / Cotality | corelogic.com.au | Rent benchmarks | PF (paid) | T2 | Monthly | Sales | P3 | N |
| PropTrack | proptrack.com.au | REA research/benchmarks | PF | T2 | Monthly | REA | P3 | N |

### B. Dedicated sharehouse / roommate sites & apps

| Source | URL | Listing types / Melbourne coverage | Access | Terms | Freshness | Partner route | Pri | In Roost |
|---|---|---|---|---|---|---|---|---|
| Flatmates.com.au (REA) | flatmates.com.au | Rooms, sharehouses, team-ups; largest AU pool, all Melbourne | PIR, PF, CR | T1/T2 | Daily; rooms expire fast | REA/Flatmates partnerships | P0 | Y (99) |
| Flatmate Finders | flatmatefinders.com.au | Rooms + seekers, compatibility; national, Melbourne pool | PIR, PF, CR | T1/T2 | Daily | Site contact | P0 | N |
| Sharehouse (app/web) | sharehouse.app | Rooms/housemates, map search; Melbourne FB community too | PIR, PF, CR | T1/T2 | Daily | Sharehouse Tech contact | P0 | N |
| Homee | homeeapp.co | Rooms + lifestyle match; Melbourne guide/live app | PIR (web), CR, DP | T1/T3 | Daily | Homee contact | P1 | N |
| HousemateHive | housematehive.com/rooms/melbourne | Claimed 146 Melbourne rooms / 682 profiles (Nov 2026 check) — verify quality/dupes | PIR, CR | T1/T3 | Daily claimed | Site contact | P1 | N |
| Flatler | flatler.com | Newer rooms/flatmates, lifestyle/language match | PIR, CR | T1/T3 | Daily | Site contact | P1 | N |
| UniRenter | unirenter.com.au | Melbourne student/graduate matching + housing specialist referral | CR, PF | T3 | Intake-based | Site contact | P1 | N |
| Roomgo | roomgo.net | Rooms/flatmates, AU presence claimed | PIR, CR | T1 | Weekly | Site contact | P2 | N |
| Roomster | roomster.com | Global rooms; thin AU | PIR, CR | T1 | Weekly | Site contact | P3 | N |
| Diggz | diggz.co | Matching, mostly US; check AU depth | PIR | T1 | Weekly | Site contact | P3 | N |
| SpareRoom | spareroom.com | UK/US-led; AU thin — check before effort | PIR | T1 | Weekly | Site contact | P3 | N |
| RoommateFinder.com.au | roommatefinder.com.au | AU rooms/professionals (verify live depth) | PIR | T1 | Weekly | Site contact | P2 | N |
| Flatshare.net | flatshare.net/australia/melbourne | Aggregated rooms incl. homestay feed (72 claimed Dec 2026) | PIR | T1 | Daily claimed | Site contact | P2 | N |
| Betah / Cedar Elm / RoomingKos (existing micro-sources) | via observations.json sourceUrls | Niche rooming/student operators already sampled | PIR, CR | T1/T3 | Weekly | Direct operator | P1 | Y (1 ea) |

### C. Classifieds & general marketplaces

| Source | URL | Listing types / Melbourne coverage | Access | Terms | Freshness | Partner route | Pri | In Roost |
|---|---|---|---|---|---|---|---|---|
| Gumtree AU — Flatshare & Houseshare | gumtree.com.au | Rooms, sublets, private rentals; deep Melbourne, scam-prone | PIR, CR | T1/T3 | Daily | Gumtree partnerships | P0 | Y (4) |
| Facebook Marketplace rentals | facebook.com/marketplace/category/propertyrentals | Rooms/sublets/whole; huge, private posters | PC, CR (see §4 — connector cannot search housing) | T3 | Daily | Poster consent only | P0 | N |
| Craigslist Melbourne | melbourne.craigslist.org | Rooms/shared; small, scam-prone | PIR, CR | T1/T3 | Daily | n/a | P2 | N |
| Locanto Melbourne | locanto.com.au | Classified rooms; quality/adult-adjacency risk | PIR, CR | T1/T3 | Daily | Site contact | P3 | N |
| Vivastreet AU | vivastreet.com.au | Classified rooms; thin | PIR | T1 | Weekly | Site contact | P3 | N |
| Jora / Trovit / Mitula / Nestoria (aggregators) | jora.com.au etc. | Scraped/aggregated rental ads — duplicate + rights risk | PIR (discovery only) | T1/T2 | Daily | Aggregator sales | P3 | N |
| Trading Post | tradingpost.com.au | General classifieds, minimal rooms | PIR | T1 | Weekly | Site contact | P3 | N |
| Quokka / other AU classifieds | quokka.com.au | WA-led, negligible Melbourne | — | T1 | — | n/a | P3 | N |
| eBay AU | ebay.com.au | Not a housing channel | — | T1 | — | n/a | P3 | N |
| Nextdoor | nextdoor.com.au | Neighbourhood posts incl. rooms; suburb-gated | PC, CR | T3 | Daily | Poster consent | P2 | N |

### D. PBSA operators (purpose-built student accommodation)

Melbourne context: ~113 student-housing schemes / ~27k beds tracked Dec 2026; largest site operators Student Housing Australia, Scape, UniLodge. Operator-direct is the cleanest partner-feed target: one agreement = hundreds of beds, licensed photos, live availability.

| Source | URL | Listing types / Melbourne coverage | Access | Terms | Freshness | Partner route | Pri | In Roost |
|---|---|---|---|---|---|---|---|---|
| Scape | scape.com/en-au | Studios/shared apts, many CBD/Carlton sites | PIR, PF | T1/T2 | Intake + weekly | Scape partnerships/leasing | P0 | N direct (1 via Amber) |
| UniLodge | unilodge.com.au | Studios/shared, CBD + campus sites (incl. VU, RMIT Bundoora) | PIR, PF | T1/T2 | Intake + weekly | UniLodge partnerships | P0 | Y (6) |
| Iglu | iglu.com.au | CBD/Flagstaff/South Yarra etc. | PIR, PF | T1/T2 | Intake | Iglu partnerships | P0 | N direct (1 via Amber) |
| Yugo | yugo.com/en-au | University Square, Infinity Place, Berkeley St | PIR, PF | T1/T2 | Intake | Yugo AU team | P0 | Y (1) |
| Journal Student Living | journalstudentliving.com.au | Campus House Carlton, Market Way | PIR, PF | T1/T2 | Intake | Journal leasing | P0 | N |
| Dwell Village Melbourne City | dwellstudent.com.au | CBD village, ~597 beds | PIR, PF | T1/T2 | Intake | Dwell leasing | P1 | N |
| Student Housing Australia (SHA) | sha.com.au | ~50 Melbourne sites claimed; Carlton studios from ~$360/wk; also lists on View/REA | PIR, PF, CR | T1/T2 | Weekly | SHA (info@sha.com.au as published) | P0 | N |
| Campus Living Villages / Student Village Melbourne | campuslivingvillages.com | Carlton village ~648 beds | PIR, PF | T1/T2 | Intake | CLV partnerships | P1 | N |
| Y Suites (on A'Beckett) | ysuites.com | Largest single Melbourne site ~888 beds | PIR, PF | T1/T2 | Intake | Y Suites leasing | P1 | N |
| The Switch | theswitch.com.au | Carlton (Berkeley St) student living | PIR, PF | T1/T2 | Intake | Operator contact | P1 | N |
| Spire Student Living | via observations.json | Melbourne PBSA sampled | PIR, PF | T1/T2 | Intake | Operator | P1 | Y (1) |
| OZiVILLAGE (OZiHOUSE) | ozihouse.com | Carlton Swanston/Cardigan/Drummond apts | PIR, PF | T1/T2 | Intake | OZiHOUSE | P1 | N |
| Arrow on Swanston / Carlton student operators (long tail) | arrowonswanston.com.au etc. | Independent Carlton/CBD buildings | PIR, CR | T1/T3 | Weekly | Building operator | P2 | N |
| Realm Caulfield / BELONG Clayton (via aggregators) | via Amber/Admistay listings | Caulfield/Clayton PBSA-style | PIR, PF | T1/T2 | Intake | Operator via aggregator | P2 | N |
| Atira / Urbanest (legacy brands) | — | Absorbed into Scape 2019; do not chase separately | — | — | — | Scape | P3 | N |
| GSA / The Student Housing Company (legacy) | — | Portfolio changed hands; verify current operator per site | PIR | T1 | Intake | Current operator | P3 | N |

### E. Student-accommodation aggregators / booking platforms

Value = one partner deal covers many operators, but inventory duplicates operator-direct and prices may be marked up/stale. Use for discovery + gap-fill, prefer operator-direct for truth.

| Source | URL | Listing types / Melbourne coverage | Access | Terms | Freshness | Partner route | Pri | In Roost |
|---|---|---|---|---|---|---|---|---|
| Amber Student | amberstudent.com/places/search/melbourne-1811011846366 | ~96–142 Melbourne listings claimed Dec 2026, PBSA + houses | PIR, PF | T1/T2 | Weekly | Amber partnerships | P0 | Y (3 as GoDorm/Amber) |
| Student.com | student.com | Global PBSA marketplace, Melbourne presence | PIR, PF | T1/T2 | Weekly | Student.com partnerships | P1 | N |
| Casita | casita.com | Global PBSA marketplace incl. AU | PIR, PF | T1/T2 | Weekly | Casita partnerships | P1 | N |
| University Living | universityliving.com | Global PBSA marketplace incl. AU | PIR, PF | T1/T2 | Weekly | UL partnerships | P1 | N |
| uhomes | uhomes.com | Global student halls incl. AU | PIR, PF | T1/T2 | Weekly | uhomes partnerships | P2 | N |
| Unilodgers | unilodgers.com | Student housing marketplace incl. AU | PIR, PF | T1/T2 | Weekly | Site contact | P2 | N |
| Admistay | admistay.com/student-accommodation/australia/melbourne | 115 Melbourne properties claimed Dec 2026 | PIR, PF | T1/T2 | Weekly | Site contact | P1 | N |
| Yeeliving | yeeliving.com/en/schools | Campus-radius listings (563 near UniMelb claimed — verify source/dupes) | PIR | T1 | Weekly claimed | Site contact | P2 | N |
| Best Student Halls | beststudenthalls.com | Comparison, incl. AU | PIR, PF | T1/T2 | Weekly | Site contact | P3 | N |
| Gradding Homes | graddinghomes.com | India-led aggregator incl. AU | PIR, PF | T1/T2 | Weekly | Site contact | P3 | N |
| GoDorm | via observations.json | Aggregator label already in catalogue | PIR, PF | T1/T2 | Weekly | Operator | P2 | Y (in Amber count) |
| IDP accommodation search | idp.com/student-essentials/accommodations | 466 Melbourne-area properties claimed via partners | PIR, PF | T1/T2 | Weekly | IDP partnerships | P1 | N |


### F. Homestay

Homestay is placement-based (host addresses private, under-18 welfare rules) — Roost can list the *provider + package price + suburbs*, never host homes. Melbourne guide prices seen Dec 2026: ~$360–440/wk single depending on meals/provider.

| Source | URL | Listing types / Melbourne coverage | Access | Terms | Freshness | Partner route | Pri | In Roost |
|---|---|---|---|---|---|---|---|---|
| Australian Homestay Network (AHN) + MyRoomStay | homestaynetwork.org | Largest AU homestay; Melbourne office; room-stay variant | PF, CR (provider card) | T2/T5 | Intake | AHN partnerships | P1 | N |
| Study Vision | studyvision.com.au/homestay-melbourne | Melbourne homestay, NEAS-endorsed, published rates | PF, CR | T2/T5 | Intake | Study Vision | P1 | N |
| OZiHOMESTAY (OZiHOUSE) | ozihouse.com | Melbourne homestay + apartments | PF, CR | T2/T5 | Intake | OZiHOUSE | P1 | N |
| Homestay Plus | homestayplus.com.au | Melbourne/Sydney/Brisbane/GC/Perth since 2006 | PF, CR | T2/T5 | Intake | Provider contact | P2 | N |
| Good Homestay Australia | good-homestay.com/australia | AU homestay placements | PF, CR | T2/T5 | Intake | Provider contact | P2 | N |
| Global Experience Australia | globalexperience.com.au | Homestay placements | PF, CR | T2/T5 | Intake | Provider contact | P3 | N |
| Homestay.com | homestay.com | Global host listings incl. Melbourne (nightly bias) | PIR, PF | T1/T2 | Daily | Site partnerships | P2 | N |
| NEAS Quality Homestay directory | neas.org.au | Directory of endorsed providers (discovery source) | PIR | T4-ish | Static | NEAS | P2 | N |
| University homestay programs (Monash/RMIT/Deakin etc.) | via uni accommodation pages | Student-only placements | CR (info card) | T5 | Intake | Uni accommodation office | P2 | N |
| English-college homestay desks (Navitas etc.) | via college sites | ELICOS student placements | CR | T5 | Intake | College | P3 | N |

### G. University boards, residences & colleges

Off-campus boards are high-trust, low-volume, fast-expiring — ideal consented-relay targets: ask the board owner/poster, don't scrape behind login.

| Source | URL | Listing types / Melbourne coverage | Access | Terms | Freshness | Partner route | Pri | In Roost |
|---|---|---|---|---|---|---|---|---|
| UniMelb Off-Campus Housing Network | housing.unimelb.edu.au/Listings/Search | Rooms, sublets, lease takeovers (22–27 matches in Dec 2026 samples) | PIR (public listings), CR | T1/T3 | Daily in intake | UniMelb housing team | P0 | N |
| UniMelb residences (Little Hall, Lisa Bellear, Lofts, Wilam) | unimelb.edu.au/accommodation | University PBSA/colleges | PIR, PF | T1/T2 | Intake | UniMelb accommodation | P1 | N |
| UniMelb residential colleges (10: Trinity, Ormond, Queen's etc.) | via unimelb colleges pages | Catered colleges, annual fees | PIR (info) | T1/T5 | Annual | Each college | P2 | N |
| Monash Residential Services (Clayton/Peninsula) + Mannix | monash.edu/accommodation | Halls/apartments Clayton-first | PIR, PF | T1/T2 | Intake | Monash MRS | P0 | N direct* |
| Monash off-campus / private provider listings | via observations.json label | Private near-campus supply | PIR, CR | T1/T3 | Weekly | Provider | P1 | Y (1, private provider) |
| Deakin Res + Deakin Houseme/StudyStays | deakin.edu.au/accommodation | Burwood res + off-campus share board | PIR, CR | T1/T3 | Intake/daily | Deakin housing | P0 | Y (2) |
| RMIT accommodation + Walert House Bundoora | rmit.edu.au/accommodation | PBSA referrals + Bundoora res | PIR, CR | T1/T3 | Intake | RMIT housing | P1 | N |
| La Trobe Living (colleges, North & South Apts) | latrobe.edu.au/accommodation | Bundoora colleges/apartments | PIR, PF | T1/T2 | Intake | La Trobe Living | P1 | Y (1) |
| Swinburne Res + UniLodge Vivida Hawthorn | swinburne.edu.au/accommodation | Hawthorn res/PBSA | PIR, PF | T1/T2 | Intake | Swinburne housing | P1 | N |
| Victoria University housing + vu.studystays.com.au + UniLodge@VU | vu.edu.au/accommodation | Footscray/CBD, StudyStays board | PIR, CR | T1/T3 | Intake/daily | VU housing | P1 | N |
| ACU Melbourne accommodation referrals | acu.edu.au/accommodation | Referrals (Iglu, colleges) | PIR (info) | T1 | Intake | ACU housing | P2 | N |
| StudyStays platform (multi-uni boards) | studystays.com.au | White-label off-campus boards (VU, Deakin etc.) | PF, CR | T2/T3 | Daily | StudyStays operator | P0 | N |
| TAFE/private college boards (Holmesglen, Box Hill, Navitas, Kaplan) | via institute sites | Student rooms/referrals | CR | T3/T5 | Intake | Institute student services | P2 | N |
| Study Melbourne (Vic Govt) | studymelbourne.vic.gov.au | Official guidance, housing help, scam warnings — trust content, not listings | PIR (content link) | T4 | Static | Study Melbourne | P1 | N |

### H. Social & community platforms

This is where the informal Melbourne market actually lives — and where consent matters most. Public post ≠ permission to republish. Lawful model: read individually where you have legitimate access, then consented relay (poster agrees, supplies photos) or private capture for the seeker only. Never bulk-collect members/posts.

| Source | URL | Listing types / Melbourne coverage | Access | Terms | Freshness | Partner route | Pri | In Roost |
|---|---|---|---|---|---|---|---|---|
| Fairy Floss Real Estate (FB group) | facebook.com/groups/117412174975402 | ~387–405k members claimed; rooms, sublets, lease transfers, wanted; hundreds of posts/day claimed | CR, PC (connector read if member — §4) | T3 | Hourly/daily | Group admins / Snug-Homely | P0 | N |
| THE RENT NETWORK (MELBOURNE) (FB) | facebook.com/groups (search name) | ~26.9k members claimed | CR, PC | T3 | Daily | Admins | P0 | N |
| Melbourne Sharehouses/Housemates (FB) | facebook.com/groups (search name) | Rooms/housemates | CR, PC | T3 | Daily | Admins | P0 | N |
| Sharehouse Melbourne FB community | via sharehouse.app | Rooms/housemates | CR, PC | T3 | Daily | Sharehouse team | P1 | N |
| Suburb FB groups (Fitzroy/Brunswick/Clayton share house etc.) | facebook.com/groups (search suburb) | Hyperlocal rooms; dozens of groups | CR, PC | T3 | Daily | Each admin | P1 | N |
| Uni FB groups (Monash/UniMelb/RMIT/Deakin housing & marketplace) | facebook.com/groups (search uni) | Student rooms, sublets, takeovers; often private/student-gated | CR, PC only if legit member | T3 | Daily in intake | Admins / student union | P0 | N |
| Expat/nationality FB groups (Irish in Melbourne etc.) | facebook.com/groups (search) | Rooms within community; sensitive — consent essential | CR, PC | T3 | Daily | Admins | P2 | N |
| LGBTQ+/women-only/queer housing FB groups | facebook.com/groups (search) | Safer-space rooms; do not expose posters | CR only, poster-controlled | T3 | Daily | Admins | P2 | N |
| Facebook Pages: PBSA/agencies/rooming operators | facebook.com (search operator) | Operator posts/offers | PIR, CR | T1/T3 | Weekly | Page owner | P2 | N |
| Instagram/TikTok operator & housemate posts | instagram.com / tiktok.com | PBSA marketing, room tours; no structured inventory | PIR (discovery), CR | T1/T3 | Daily | Creator/operator | P3 | N |
| Reddit r/melbourne | reddit.com/r/melbourne | Occasional room/sublet posts; mostly advice | PIR, CR | T1/T3 | Daily | Poster consent | P2 | N |
| Reddit uni subs (r/Monash, r/unimelb, r/rmit, r/Deakin) | reddit.com (search) | Sublets/takeovers in intake | PIR, CR | T1/T3 | Intake | Poster/mod consent | P1 | N |
| Reddit r/AusProperty / r/AusFinance housing threads | reddit.com | Market intel, not supply | PIR | T1 | Daily | n/a | P3 | N |
| Discord uni/community servers | discord.com (public invites only) | Student housing channels where public | CR, PC if member | T3 | Daily | Server mods | P2 | N |
| Telegram public channels (student/expat Melbourne) | telegram.org (public only) | Rooms in some language communities | CR, PC | T3 | Daily | Channel admin | P3 | N |
| WhatsApp / WeChat / KakaoTalk / LINE groups | invite-only | Large hidden supply in intl-student communities | PC/CR only via member poster; **no joining under false pretences, no scraping** | T3 | Daily | Poster consent | P2 | N |
| Xiaohongshu (RED) Melbourne housing posts | xiaohongshu.com | Chinese student sublets/rooms — significant, language-gated | PIR (public posts), CR | T1/T3 | Daily | Poster consent | P1 | N |
| YouTube room tours / moving-to-Melbourne creators | youtube.com | Discovery/trust content | PIR | T1 | Weekly | Creator | P3 | N |

### I. Registers, councils, community & church housing

Mostly trust/verification and referral — not open-market volume. Do not present eligibility-gated housing as available rooms.

| Source | URL | Listing types / Melbourne coverage | Access | Terms | Freshness | Partner route | Pri | In Roost |
|---|---|---|---|---|---|---|---|---|
| CAV Registered Rooming Houses public register | consumer.vic.gov.au (search registered rooming houses) | Statewide consolidation of council registrations: address/operator, searchable by suburb/postcode/council | PIR | T4 | Register updates; verify each | Consumer Affairs Victoria | P0 (trust layer) | N |
| CAV public register of licensed rooming house operators | consumer.vic.gov.au | Licensed operators (BLA) | PIR | T4 | Ongoing | BLA/CAV | P0 (trust) | N |
| Local council rooming-house registers (31 metro councils) | via knowyourcouncil.vic.gov.au | Premises registration under Public Health & Wellbeing Act | PIR | T4 | Annual renewal | Each council | P1 | N |
| Registered Accommodation Association of Victoria (RAAV) | via CAV operator resources | Rooming operator industry body | CR (member referral) | T3 | Static | RAAV | P2 | N |
| Victorian Housing Register + 45 participating agencies | housing.vic.gov.au | Social housing allocation — eligibility-gated | Info/referral only | T5 | Waitlist | Homes Victoria | P3 | N |
| Launch Housing / Unison / HousingFirst / Salvation Army Housing | launchhousing.org.au etc. | Crisis/transitional/rooming for homeless/at-risk | Referral only | T5 | Program-based | Each provider | P3 | N |
| Community housing orgs (Housing Choices, Baptcare, EACH, MCM etc.) | homes.vic.gov.au/community-housing-organisations | Affordable/social, some rooming | Referral; rare public affordable listings | T5 | Program | Each org | P3 | N |
| Church/charity student housing (e.g. Marist House Fitzroy, St Mary's College) | via operator/uni pages | Low-cost student rooms/colleges | PIR, CR | T1/T3 | Intake | Operator | P2 | N |
| Co-operative housing (Common Equity Housing, Murundaka, housing co-ops) | cehl.com.au etc. | Co-op rentals, waitlists | Info/referral | T5 | Waitlist | Co-op | P3 | N |
| Tenants Victoria / CAV renter guidance | tenantsvic.org.au / consumer.vic.gov.au | Rights, scam warnings — trust content | PIR (link) | T4 | Static | n/a | P1 | N |
| Council housing/homelessness pages (City of Melbourne etc.) | melbourne.vic.gov.au etc. | Local help/referrals | PIR (link) | T4 | Static | Council | P3 | N |

### J. Co-living, build-to-rent, serviced & short-stay

Whole-unit product mostly — relevant to Roost as (a) studio/1-bed comparison set, (b) team-up destinations, (c) short-stay bridge. Per-room co-living supply in Melbourne is thin; verify per operator before claiming rooms.

| Source | URL | Listing types / Melbourne coverage | Access | Terms | Freshness | Partner route | Pri | In Roost |
|---|---|---|---|---|---|---|---|---|
| Local: Residential (Kensington, Box Hill, South Melbourne) | localresidential.com.au | BTR studios–3-bed, amenities, 10% impact housing | PIR, PF | T1/T2 | Weekly | Local leasing/partnerships | P1 | N |
| Indi (Southbank, Footscray) — Investa/Oxford | indiliving.com.au | BTR studio–2-bed, ~10% affordable | PIR, PF | T1/T2 | Weekly | Indi leasing | P1 | N |
| Assemble (Kensington etc.) | assemble.com.au | Rent-to-own/BTR-style | PIR, PF | T1/T2 | Project-based | Assemble | P2 | N |
| Nightingale Housing projects | nightingalehousing.org | Ethical apartments, mostly sale/rent via agents | PIR | T1 | Project | Nightingale | P3 | N |
| Other BTR operators (Mirvac LIV, Greystar, Novus, Hines etc.) | operator sites | Melbourne BTR pipeline/live | PIR, PF | T1/T2 | Weekly | Each operator | P2 | N |
| Quest Apartment Hotels | questapartments.com.au | Serviced apts, long-stay rates, many suburbs | PIR, PF | T1/T2 | Daily pricing | Quest corporate/leasing | P2 | N |
| Oaks / Mantra / Adina (TFE/Accor) | oakshotels.com / mantrahotels.com / adinahotels.com | Serviced apts CBD/inner | PIR, PF | T1/T2 | Daily | Hotel groups | P2 | N |
| Blueground / Studentground | theblueground.com/m/student-housing/melbourne-aus | Furnished monthly apts, student positioning | PIR, PF | T1/T2 | Daily | Blueground partnerships | P1 | N |
| Airbnb monthly stays | airbnb.com.au | Rooms/whole, monthly discounts; sublet legality varies | PIR (discovery), CR | T1/T3 | Daily | Host consent only | P2 | N |
| Booking.com / Expedia long-stay | booking.com | Aparthotels | PIR | T1 | Daily | Affiliate program | P3 | N |
| Flatmates short-term / Gumtree short-term (existing) | flatmates.com.au / gumtree.com.au | Sublets 2–12 weeks | PIR, CR | T1/T3 | Daily | Poster | P0 | Y (part) |
| Hostels with long-stay (YHA Melbourne, Space Hotel etc.) | yha.com.au etc. | Dorm/private bridge stays | PIR, PF | T1/T2 | Daily | Operator | P3 | N |
| House-sitting (Aussie House Sitters, Mindahome) | aussiehousesitters.com.au | Free stays for pet/house care — not rent | PIR | T1 | Daily | Site contact | P3 | N |
| TrustedHousesitters etc. | trustedhousesitters.com | As above, global | PIR | T1 | Daily | Site contact | P3 | N |

### K. Real-estate agencies with rooming / student / share arms

Agencies rarely list single rooms on portals — the supply sits in their student/rooming portfolios and inspection lists. Direct-post/feed from a few specialist agencies beats scraping portals.

| Source | URL | Listing types / Melbourne coverage | Access | Terms | Freshness | Partner route | Pri | In Roost |
|---|---|---|---|---|---|---|---|---|
| Student Housing Australia (agency arm) | sha.com.au | See §D — also REA/View listings | PF, CR | T2 | Weekly | SHA | P0 | N |
| Cedar Elm Property (existing) | via observations.json | Student/rooming sampled | CR, PF | T3 | Weekly | Direct | P1 | Y (1) |
| Inner-city student-leasing agencies (Carlton/CBD specialists) | via REA/Domain agent search | Student studios, share apartments | CR, DP | T3 | Weekly | Agency leasing manager | P1 | N |
| Clayton/Monash-corridor agencies | via REA/Domain agent search | Share houses near Monash (whole-house team-ups) | CR, DP | T3 | Weekly | Agency | P1 | N |
| Burwood/Box Hill, Bundoora/Reservoir, Footscray agency clusters | via portal agent search | Campus-corridor whole rentals | CR, DP | T3 | Weekly | Agency | P2 | N |
| Rooming-house operators/managers (from CAV register) | consumer.vic.gov.au register | Licensed rooming rooms — direct supply if operator consents | CR, DP | T3/T4 | Weekly | Operator (register gives identity, not marketing consent) | P0 | N |
| Property-management platforms (PropertyMe, Console, Reapit feeds) | propertyme.com.au etc. | Feed plumbing agencies already use | PF (via agency) | T2 | Daily | Platform/agency | P2 | N |
| Listing syndication (ListOnce, VaultRE, Agentbox) | listonce.com.au etc. | SHA site powered by ListOnce; agency feed routes | PF | T2 | Daily | Platform | P2 | N |
| Private landlords via DP/CR (Roost-native) | Roost /post | Rooms, granny flats, homestay-style | DP | T3 | Daily | Roost itself | P0 | N |
| Head-renters / lease-transfer posters (Roost-native) | Roost /post + /wanted | Sublets, transfers, team-ups | DP, CR | T3 | Daily | Roost itself | P0 | N |

### L. Relocation, expat, employer & international-student channels

Demand-side and referral partners more than inventory — but they control trusted distribution to newcomers, which is Roost's wedge.

| Source | URL | Listing types / Melbourne coverage | Access | Terms | Freshness | Partner route | Pri | In Roost |
|---|---|---|---|---|---|---|---|---|
| IDP Education | idp.com | Accommodation search + counsellor referral | PF, CR | T2 | Weekly | IDP partnerships | P1 | N |
| AECC Global | aeccglobal.com/au | Melbourne office, accommodation help | CR (referral) | T3 | Intake | AECC Melbourne | P2 | N |
| SIEC / KC Overseas / other education agents | agent sites | Student placement + housing referral | CR | T3 | Intake | Each agent | P3 | N |
| Navitas / Kaplan / Study Group pathway colleges | navitas.com etc. | Pathway student housing referrals | CR | T3/T5 | Intake | College partnerships | P2 | N |
| English Australia / NEAS member colleges | englishaustralia.com.au / neas.org.au | ELICOS housing desks | CR | T3 | Intake | College | P3 | N |
| Relocation agents (Relocation Specialists, Executive Relocation etc.) | via industry search | Corporate/expat rentals, serviced | CR | T3 | Case-based | Each firm | P3 | N |
| Expat forums (Expat.com, Internations Melbourne, British Expats) | expat.com etc. | Rooms/advice for newcomers | PIR, CR | T1/T3 | Weekly | Poster/admin | P3 | N |
| Working-holiday channels (Backpacker Job Board, Travello, hostel boards) | backpackerjobboard.com.au | WHM rooms/short stays | PIR, CR | T1/T3 | Daily | Site/poster | P2 | N |
| Employer/graduate intake housing (hospitals, unis, big grad programs) | employer intranets (private) | Relocating staff rooms — private only | CR via employer | T3/T5 | Intake | HR/relocation team | P3 | N |
| Student unions/clubs (MSA, UMSU, RUSU, DUSA, LTSU, SSU, VUSU) | union sites/socials | Housing posts, noticeboards, O-week distribution | CR, DP promotion | T3 | Intake | Union/club exec | P0 (distribution) | N |
| Cultural/faith student societies & chaplaincies | via uni club lists | Trusted room circulation | CR | T3 | Intake | Society exec | P1 | N |
| Study Melbourne Student Centre / City of Melbourne student programs | studymelbourne.vic.gov.au | Official newcomer trust channel | CR (content/referral) | T4 | Static | Study Melbourne | P1 | N |

**Registry size:** 12 sections (A–L), ~140 named sources/channels. This is comprehensive by *type*; the long tail (every suburb FB group, every Carlton building, every agency) is discovered via the methods in §5, not by listing thousands of names that churn monthly.

---

## 4. Facebook connector — status, limits, exact steps for Eb

**Status checked 28 Dec 2026:** `/opt/hatch/bin/facebook-cli me` returned `{}` = **no Facebook account linked**. `connect-url` returned `https://agent.meta.ai/foa_ac_link/facebook` (connection_required: true).

### Exact steps Eb needs to do (2 minutes, phone or laptop)

1. Open **[Meta Accounts Center — connect Facebook](https://agent.meta.ai/foa_ac_link/facebook)** while signed in to the Facebook account Eb wants Muse to use.
2. Follow the prompts to link that Facebook account to Muse / Meta AI and approve the permissions shown. (If a consent screen appears later in chat, tap **Connect Facebook** on that card too.)
3. Tell Muse "Facebook connected" — Muse re-runs `facebook-cli me`; success = it returns Eb's name + Facebook ID instead of `{}`.
4. In the Facebook app, Eb personally joins the priority groups (Muse can request to join, but membership questions/approval are Eb's): Fairy Floss Real Estate, THE RENT NETWORK (MELBOURNE), Melbourne Sharehouses/Housemates, plus Monash/UniMelb housing groups. **Private-group posts are only visible to members** — connecting alone does not unlock groups Eb hasn't joined.
5. To disconnect later: ask Muse for the disconnect link, then remove the linked account in Accounts Center (Muse cannot disconnect it for him).

### What the connector can and cannot do for Roost (per `/opt/hatch/connectors/facebook_cli/CONNECTOR.md` + feature guides)

| Capability | Reality |
|---|---|
| Search groups | Yes — `groups search --keywords` (member groups + public groups), max 25/page |
| Read group details/rules/member count | Yes — `groups details` |
| Read group posts | Yes — `groups posts`, max 20/page, keyword query + date bounds; **only groups the account can access** (public, or private where Eb is a member) |
| Marketplace housing search | **No** — housing category returns `UNSUPPORTED_HOUSING_CATEGORY`; connector points renters to facebook.com/marketplace/category/propertyrentals. Marketplace *item* links Eb pastes can be read individually |
| Read a pasted post/Marketplace link | Yes — `post read --url`, `marketplace listing details --url` |
| Post to groups / comment / react | Yes, each write shows Eb an approval card |
| Join groups | Yes (`groups join`), approval-gated; admins still approve membership |
| Bulk collection | **Out of scope** — connector doc bars bulk-scraping profiles/posts/groups; Roost use must be individual research + consented relay, rate/volume like normal use |
| Republishing | Connector access ≠ republication rights. Poster consent (CR) or private capture (PC) still required; no photo copying |

**Implication:** connecting Facebook unlocks *reading* Fairy Floss etc. post-by-post (20 at a time) and asking posters for consent — it does not create a bulk feed. Budget agent time accordingly; prioritise wanted-post matching and high-value consented relays over volume.

## 5. Ranked next sources (do in this order)

| Rank | Source move | Why / expected yield | Lawful route | Effort |
|---|---|---|---|---|
| 1 | Connect Facebook + join Fairy Floss / Rent Network / uni groups | Largest informal Melbourne pool; sublets/transfers Flatmates misses | Connector read (individual) → CR/PC | Eb 10 min + agent sessions |
| 2 | Flatmate Finders + Sharehouse + Homee/HousemateHive/Flatler sweep | Second share pool, same suburbs, low duplication vs Flatmates | PIR facts+link → CR | 1–2 agent sessions |
| 3 | UniMelb Off-Campus + StudyStays boards (Deakin/VU) + Monash MRS | High-trust student supply, takeover-heavy | PIR public listings → CR | 1 session |
| 4 | SHA + Scape + Iglu + Journal operator cards (partner approach later) | Hundreds of beds per operator, licensed photos if partner | PIR now, PF later | 1 session + Eb-approved outreach |
| 5 | CAV rooming register → licensed operator direct-post invites | Unique rooming supply + trust badge nobody else shows | T4 register → CR/DP | 1 session to shortlist |
| 6 | Gumtree depth (only 4 now) + Craigslist/Xiaohongshu samples | Cheap/private rooms, intl-student sublets | PIR → CR, scam-screen hard | 1 session |
| 7 | Amber/Admistay/IDP gap-fill vs operator-direct dedupe | PBSA breadth fast | PIR → PF later | 1 session |
| 8 | Homestay provider cards (AHN, Study Vision, OZiHOUSE) | Whole segment Roost lacks; package pricing only | CR provider card | Half session |
| 9 | BTR/co-living cards (Local, Indi, Blueground) | Studio comparison + team-up destinations | PIR → PF | Half session |
| 10 | Student-union/club distribution + Roost-native DP push | Supply that posts to Roost first = only defensible inventory | DP/CR, Eb-approved outreach | Ongoing |

**Kill/park:** Locanto/Vivastreet (quality), aggregator-of-aggregators (Jora/Trovit dupes), eligibility-gated social housing as "listings", any source requiring fake accounts, private-group infiltration, or photo reuse. Revisit only with a partner licence.

## 6. Method & limits

- Catalogue audit from `observations.json` (138 listings) 28 Dec 2026; web research same day (operator/aggregator/homestay/register/group sources cited inline by URL).
- Member counts, listing counts and bed counts are as claimed by sources in Dec 2026 search results — treat as directional, re-verify before publishing any figure.
- Terms summaries are operational guidance, not legal advice; check each site's current terms before any partner/feed use, and get advice before launch-scale republication.
- No outreach, sign-ups, joins or posts were made for this registry.

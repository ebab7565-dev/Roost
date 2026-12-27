# Photo importer and map pins

## Photos: rights-cleared supply only

Roost does **not** import photos from source listings. Flatmates,
realestate.com.au, Domain, Gumtree and Facebook listing photos are never
scraped, copied or hotlinked, whatever the staging demonstration would gain
in looks. Cards for public-source observations keep licensed Wikimedia
suburb photography, labelled illustrative, with the source link prominent
so students see the real photos at the original posting.

The importer pipeline is ready for consented supply. Four entry points,
each carrying a rights record (`ListingPhoto` in `packages/core`):

1. **Direct poster upload** — poster attests they took the photos or hold
   the right to supply them. Post form hashes bytes (SHA-256) client-side,
   first photo is cover, order preserved, alt text generated and editable
   in moderation. Image bytes await Eb-approved storage; dev stores the
   rights record and hash only.
2. **Consented relay attestation** — poster cross-posts their own listing
   and attests rights over text and photos.
3. **Partner feed licence** — photos arrive under a signed feed licence;
   `licenceRef` records the feed/licence id.
4. **Manual admin import with rights record** — an admin imports only with
   a recorded rights basis and reference. An explicit public licence
   (e.g. CC) is recorded the same way, with credit.

Rules enforced in code (`validatePhoto`, `importPhotos`):

- Source-portal/Facebook/Instagram photo hosts are rejected whatever basis
  is claimed; the rights-cleared copy must live in Roost/partner storage.
- Attestation required for poster/relay; licence reference required for
  partner/manual/public-licence.
- Alt text required, max 20 photos, one cover, exact-hash duplicates
  dropped and reported.
- Every import enters photo moderation **pending** (Moderate page queue).
  Only approved photos render, cover first then sort order. Approving a
  listing approves its photos; rejecting rejects them.
- Gallery lives in the card's main picture area (arrows, counter, dots,
  keyboard, swipe) on both collapsed and expanded cards. No second
  gallery below.

## Map pins: exact only as listed

- **Exact pin** only when the source/poster publicly lists the exact street
  address, with coordinates from lawful open data (G-NAF/OSM), manual
  entry, or partner feed, and the geocode source recorded. Labelled
  "exact address as listed".
- **Street pin** when only a street is listed: approximate, labelled so.
- **Suburb pin** otherwise: approximate suburb centre, labelled so.
- Exact addresses are never inferred from photos, maps, agent pages or
  neighbouring listings. Suburb-precision records must not carry
  coordinates (`validateAddressPin`, migration 0004 checks).

Audit 2026-12-27: observations originally carried no address fields.
Research-fill from individual public source pages and source URL slugs
(Domain/rent.com.au/Cedar Elm exact addresses) plus operator pages
(UniLodge, Scape, Iglu, Yugo, Spire, RoomingKos, Monash Accommodation)
found publicly listed exact addresses for 25 of 138; those display on the
card, expanded view and exact map pin, source-linked. The remaining 113
(99 Flatmates, Gumtree and REA listings that do not publicly list an exact
address in the captured record) stay suburb-approximate. Refresh imports
record `listedAddress` whenever the source publicly lists one.

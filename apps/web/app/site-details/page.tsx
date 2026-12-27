import { PHOTO_CREDITS } from "../ListingPhoto";

export default function SiteDetails() {
  return (
    <section className="results">
      <h1>Site details</h1>
      <h2 id="about">About Nestegg</h2>
      <p>Nestegg ranks student housing by true weekly cost (rent plus bills) and estimated PT time to campus,
        starting with Monash Clayton rooms, sublets and lease transfers. Working name, not trademark cleared.
        PT times are estimates from a hand-built fixture timetable for the Clayton corridors
        (walk + wait + ride), labelled as estimates — they are not live PTV data. Real PTV GTFS
        enrichment (CC BY 4.0, attribution shown) replaces the fixture before launch.</p>
      <h2>Trust &amp; safety</h2>
      <p>Nestegg never takes payments, bond or rent. Never pay before inspecting the place and verifying the
        poster&apos;s identity and right to rent. Listings are moderated before publishing, expire unless
        reconfirmed (rooms/sublets 7 days, others 14), and carry risk flags for unusual prices, unsure
        sublet consent, possible duplicates and payment-before-inspection language. Flags are warnings,
        not a guarantee of safety — Nestegg does not claim any listing is &quot;verified safe&quot;.
        Contact is relay-only: no public emails or phone numbers. Room-wanted posts are held
        for moderation too, contact details in posts are rejected, contact details in relay
        messages are removed before delivery, and three reports demote a listing or wanted
        post back to the moderation queue.</p>
      <h2 id="privacy">Privacy policy (draft)</h2>
      <p>Draft for Eb/legal approval before any launch — not legal advice. Phase 1 dev stores data locally
        only. Production intent: collect the minimum needed to run listings and relay messages; poster
        contact details are never shown publicly; private captures are never published without
        rights-holder confirmation; shortlists stay on your device until accounts exist; no sale of
        personal data; account deletion/export before launch.</p>
      <h2 id="terms">Terms of use (draft)</h2>
      <p>Draft for Eb/legal approval before any launch — not legal advice. Posters declare they have the
        right to list and that details are accurate. Sublets and lease transfers must state consent
        status. No exact home addresses publicly. Nestegg may moderate, demote or remove listings and
        reports are reviewed by a human. Nestegg is not a party to any tenancy and does not handle money.</p>
      <h2 id="research">Research &amp; data rights</h2>
      <p>Supply comes from direct, consented and licensed sources only. No scraping of REA, Domain,
        Flatmates, Gumtree or Facebook groups, and no unofficial scraper APIs. Private capture is for
        your own comparison and never auto-publishes.</p>
      <h2 id="photography">Photography</h2>
      <p>Hero and card photography is real Melbourne photography from Wikimedia Commons, used as
        illustrative suburb photography — it is not a photo of the property in any listing, and
        cards say so. Credits: {PHOTO_CREDITS.map((p, i) => (
          <span key={p.filePage}>{i > 0 && "; "}
            <a href={p.filePage} target="_blank" rel="noopener noreferrer">{p.credit}</a></span>
        ))}. Licence terms are on each Commons file page.</p>
    </section>
  );
}

import { PHOTO_CREDITS } from "../ListingPhoto";

export default function SiteDetails() {
  return (
    <section className="results">
      <h1>Site details</h1>
      <h2 id="about">About Roost</h2>
      <p>Roost ranks student housing by true weekly cost (rent plus bills) and estimated PT time to campus,
        starting with Monash Clayton rooms, sublets and lease transfers. Working name, not trademark cleared.
        The public demo is hosted on Vercel Hobby for non-commercial demonstration only.
        PT times are estimates from a hand-built fixture timetable for the Clayton corridors
        (walk + wait + ride), labelled as estimates — they are not live PTV data. Real PTV GTFS
        enrichment (CC BY 4.0, attribution shown) replaces the fixture before launch.</p>
      <h2>Trust &amp; safety</h2>
      <p>Roost never takes payments, bond or rent. Never pay before inspecting the place and verifying the
        poster&apos;s identity and right to rent. Listings are moderated before publishing, expire unless
        reconfirmed (rooms/sublets 7 days, others 14), and carry risk flags for unusual prices, unsure
        sublet consent, possible duplicates and payment-before-inspection language. Flags are warnings,
        not a guarantee of safety — Roost does not claim any listing is &quot;verified safe&quot;.
        Contact is relay-only: no public emails or phone numbers. Room-wanted posts are held
        for moderation too, contact details in posts are rejected, contact details in relay
        messages are removed before delivery, and three reports demote a listing or wanted
        post back to the moderation queue.</p>
      <h2 id="demo">Public demo, source attribution &amp; takedown</h2>
      <p>This public demo is a non-commercial product demonstration, not a launched rental
        marketplace. Research cards summarise factual details observed on individual public
        listing pages. Each card names and links to its source, shows the checked date and
        confidence, and expires or is labelled stale as that check ages. Exact addresses appear
        only where the source publicly listed them. Roost does not copy or hotlink listing
        photographs; neighbourhood photography is licensed and labelled illustrative, and
        the maroon “Source” button opens the original source.</p>
      <p>Availability, price and household details may have changed since the checked date.
        Always verify on the source, inspect in person, and never pay bond or rent before
        verifying identity and right to rent. The demo takes no payments and sends no enquiries
        to posters; contact happens only through the original listing.</p>
      <p><strong>Takedown or correction:</strong> if you are the poster or rights holder and want
        a research card corrected or removed, use the source link on the card to identify it and
        email <a href="mailto:roost.rooms@gmail.com?subject=Roost%20takedown%20or%20correction">
        roost.rooms@gmail.com</a> quoting the suburb, source link and checked date. The operator
        removes or corrects the card in the next catalogue refresh and redeploy, and replies to
        confirm. Commercial launch still needs a monitored takedown process with a named owner.</p>
      <h2 id="privacy">Privacy policy (draft)</h2>
      <p>Draft for Eb/legal approval before commercial launch — not legal advice. The public demo
        is read-only, uses an in-memory store, accepts no submissions or enquiries, and shortlists
        stay in your browser. Hosting and source sites may process ordinary technical logs when
        you visit or follow a link. Production intent: collect the minimum needed to run listings and relay messages; poster
        contact details are never shown publicly; private captures are never published without
        rights-holder confirmation; shortlists stay on your device until accounts exist; no sale of
        personal data; account deletion/export before launch.</p>
      <h2 id="terms">Terms of use (draft)</h2>
      <p>Draft for Eb/legal approval before any launch — not legal advice. Posters declare they have the
        right to list and that details are accurate. Sublets and lease transfers must state consent
        status. Direct posters should not publish exact home addresses; research cards may show
        an exact address only where the original source publicly listed it. Roost may moderate, demote or remove listings and
        reports are reviewed by a human. Roost is not a party to any tenancy and does not handle money.</p>
      <h2 id="research">Research &amp; data rights</h2>
      <p>Commercial supply must come from direct, consented and licensed sources. The public demo
        research catalogue is a labelled exception for demonstration: factual observations from
        individual public pages, original summaries, source attribution and links, no copied
        listing photos or copy, and no bulk scraping or unofficial scraper APIs. Private capture
        is for your own comparison and never auto-publishes. The catalogue checked 27–28 Dec 2026
        holds 1585 places: Melbourne 308, Sydney 317, Brisbane 338, Perth 313, Adelaide 309.
        Expired checks are hidden from search and the heatmap (rooms/sublets 7 days, others 14,
        counting how old the source page already was when checked), so the visible count falls
        until listings are rechecked. New-city
        depth is thin and student-accommodation-heavy; cards say source-checked, never
        poster-confirmed, and show checked and recheck-by dates.</p>
      <h2 id="photography">Photography</h2>
      <p>Hero and card photography is real city photography from Wikimedia Commons (Melbourne
        suburb sets; Sydney, Brisbane, Perth and Adelaide city sets until suburb sets are curated),
        used as illustrative photography — it is not a photo of the property in any listing, and
        cards say so. Credits: {PHOTO_CREDITS.map((p, i) => (
          <span key={p.filePage}>{i > 0 && "; "}
            <a href={p.filePage} target="_blank" rel="noopener noreferrer">{p.credit}</a></span>
        ))}. Licence terms are on each Commons file page.</p>
    </section>
  );
}

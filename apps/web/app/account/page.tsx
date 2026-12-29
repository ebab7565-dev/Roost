"use client";
import { useEffect, useState } from "react";
import Link from "next/link";

/** Accounts readiness, honestly labelled: hosted auth/DB/storage/email are
 *  code- and migration-ready but NOT switched on (no accounts/spend approved).
 *  No password is collected here. Profile draft + shortlist/alerts are local. */
export default function AccountPage() {
  const [profile, setProfile] = useState({ displayName: "", city: "Melbourne", lifestyle: "" });
  const [note, setNote] = useState("");
  useEffect(() => { try {
    const v: unknown = JSON.parse(localStorage.getItem("roost-profile-draft") ?? "null");
    if (v && typeof v === "object") { const draft = v as object;
      requestAnimationFrame(() => setProfile(p => ({ ...p, ...draft }))); }
  } catch { /* device only */ } }, []);
  const save = () => {
    try { localStorage.setItem("roost-profile-draft", JSON.stringify(profile));
      setNote("Profile draft saved on this device. It becomes your Roost profile only when hosted accounts are approved and you sign up.");
    } catch { setNote("Could not save in this browser."); }
  };
  return (<section className="results">
    <h1 className="pageTitle">Account</h1>
    <p className="warn"><strong>Accounts are built, not switched on.</strong> This public demo is
      read-only: no sign-up, no password collected, no submissions, no payments. Hosted database,
      auth, photo storage and email need operator approval and spend before real users.</p>
    <h2>What works today, on this device</h2>
    <ul>
      <li><Link className="sourceLink" href="/shortlist">Shortlist</Link> + shareable link + enquiry pack</li>
      <li><Link className="sourceLink" href="/alerts">Alerts</Link> checked against the research snapshot</li>
      <li><Link className="sourceLink" href="/trust">Scam check + bond/lease checklist</Link></li>
      <li><Link className="sourceLink" href="/heatmap">Price heatmap</Link> and <Link className="sourceLink" href="/search">search</Link></li>
    </ul>
    <h2>Real posting flow (ready, demo-guarded)</h2>
    <ol>
      <li>Poster submits a listing with right-to-list declaration and their own photos
        (rights attestation; photo bytes wait for approved storage).</li>
      <li>Listing + photos are held for human moderation; contact stays relay-only,
        no public email/phone, contact details scrubbed.</li>
      <li>Approved listings publish with expiry/reconfirm (rooms/sublets 7 days, others 14);
        three reports demote back to moderation.</li>
      <li>Room Wanted posts and replies follow the same moderation, inside Roost.</li>
    </ol>
    <p><Link className="primaryBtn" href="/post">See the posting form</Link>{" "}
      <Link className="headLink" href="/wanted">Room Wanted</Link></p>
    <h2>Profile draft (this device only)</h2>
    <form className="formGrid" onSubmit={e => e.preventDefault()}>
      <label>Display name<input value={profile.displayName}
        onChange={e => setProfile({ ...profile, displayName: e.target.value })}
        placeholder="First name or nickname" /></label>
      <label>City<select value={profile.city}
        onChange={e => setProfile({ ...profile, city: e.target.value })}>
        {["Melbourne","Sydney","Brisbane","Perth","Adelaide"].map(c => <option key={c}>{c}</option>)}</select></label>
      <label>Lifestyle (optional, no contact details)<input value={profile.lifestyle}
        onChange={e => setProfile({ ...profile, lifestyle: e.target.value })}
        placeholder="Early riser, quiet weeknights" /></label>
    </form>
    <button type="button" className="primaryBtn" onClick={save}>Save profile draft</button>
    {note && <p role="status">{note}</p>}
    <h2>Launch readiness checklist</h2>
    <ul>
      <li>Roles/guards in code: student, poster, operator, moderator, admin.</li>
      <li>Database migrations 0001–0008 with row-level security on every user table.</li>
      <li>Photo rights records + photo moderation queue; storage bucket env names documented.</li>
      <li>Still needed before real accounts: approved hosted Postgres/Auth/Storage/Email,
        moderator identity, privacy/terms review, monitored takedown contact.</li>
    </ul>
  </section>);
}

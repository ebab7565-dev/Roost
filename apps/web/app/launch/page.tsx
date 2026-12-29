import { launchReadiness } from "../../lib/env";
export const dynamic = "force-dynamic";
export default function LaunchPage() {
  const r = launchReadiness();
  const rows: [string, boolean][] = [["Hosted database", r.database], ["Accounts/auth", r.auth],
    ["Photo storage", r.storage], ["Email alerts/relay", r.email], ["Payments", r.payments],
    ["Promoted listings", r.promotions], ["Auto-bid ads", r.ads],
    ["Permission-gated photos", r.photoImport], ["Analytics", r.analytics], ["Daily jobs", r.jobs]];
  return (<section className="results"><h1>Launch readiness</h1>
    <p>Mode: <strong>{r.mode}</strong>. Everything below is built and switch-gated.
    Public demo forces live systems off.</p>
    <ul>{rows.map(([label, on]) => <li key={label}>{label}: {on ? "on" : "off / awaiting approval"}</li>)}</ul>
    <p>Consented supply, legal review, trademark clearance and a payer are launch gates code cannot create.</p>
  </section>);
}

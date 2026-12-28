"use client";
import { useEffect, useState } from "react";

/** Plain read-only notice for submission pages in the public demo, shown
 *  before anyone fills a form — not discovered after a failed submit. */
export default function DemoNotice({ action }: { action: string }) {
  const [demo, setDemo] = useState(false);
  useEffect(() => {
    fetch("/api/monetisation").then(r => r.json())
      .then(d => setDemo(Boolean(d.publicDemo))).catch(() => {});
  }, []);
  if (!demo) return null;
  return (
    <p className="warn" role="note"><strong>Public demo — read-only.</strong>{" "}
      {action} is built but switched off here: nothing you enter is submitted,
      stored on a server, or sent to anyone. Browse the research listings, or
      email <a href="mailto:roost.rooms@gmail.com">roost.rooms@gmail.com</a> about
      listing with Roost at launch.</p>
  );
}

/** Human wording for API error codes, especially the demo 403. */
export function friendlyErrors(errors: unknown): string {
  const list = Array.isArray(errors) ? errors.map(String) : [];
  if (list.includes("public_demo_read_only_submissions_disabled"))
    return "public demo is read-only — nothing was submitted or stored";
  return list.map(e => e.replaceAll("_", " ")).join(", ") || "unknown error";
}

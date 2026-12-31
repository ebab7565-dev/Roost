import "./globals.css";
import Link from "next/link";
import type { ReactNode } from "react";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import CompareTray from "./CompareTray";
import { PHOTO_CREDITS } from "./ListingPhoto";

const plexSans = IBM_Plex_Sans({
  subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-plex-sans",
});
const plexMono = IBM_Plex_Mono({
  subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-plex-mono",
});

export const metadata = {
  metadataBase: new URL("https://roost-au.vercel.app"),
  title: "Roost — A place to land, with people who fit",
  description: "Rooms ranked by true weekly cost, commute estimate and checked-date freshness. Household details shown only where the source states them.",
  openGraph: {
    title: "Roost — A place to land, with people who fit",
    description: "Public demo: source-checked research rooms across Melbourne, Sydney, Brisbane, Perth and Adelaide, checked 27–28 Dec 2026 with recheck dates on every card. Not poster-confirmed, not Roost inventory.",
    type: "website",
    locale: "en_AU",
    siteName: "Roost",
  },
  twitter: {
    card: "summary_large_image",
    title: "Roost — A place to land, with people who fit",
    description: "Rooms ranked by true weekly cost, commute estimate and checked-date freshness. Public research demo — source-checked, not poster-confirmed.",
  },
  // Staging (and anything that is not production mode) stays out of indexes.
  ...(process.env.NESTEGG_PRODUCTION_MODE === "1"
    ? {}
    : { robots: { index: false, follow: false } }),
};
export function Logo() {
  return (
    <span className="logo" aria-label="Roost home">
      <svg width="40" height="32" viewBox="0 0 40 32" aria-hidden="true">
        <rect x="0" y="0" width="40" height="32" rx="3" fill="#faf1e3"/>
        <path d="M6 15 20 5l14 10" fill="none" stroke="#7c1d22" strokeWidth="4" strokeLinecap="square"/>
        <circle cx="24" cy="17" r="3.6" fill="#e86a17"/><path d="M27 16l5 1.6-5 1.8z" fill="#e86a17"/>
        <path d="M13 26c1.6-5.4 7-7.6 12-5.2L22.4 26z" fill="#e86a17"/>
        <rect x="9" y="27" width="22" height="2.6" fill="#7c1d22"/>
      </svg>
      <strong>roost.</strong>
    </span>
  );
}
const SearchIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/></svg>
);
const HeartIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M12 20.5C6 16.5 3 13.3 3 9.6 3 6.8 5.1 4.5 7.8 4.5c1.7 0 3.3.9 4.2 2.3.9-1.4 2.5-2.3 4.2-2.3 2.7 0 4.8 2.3 4.8 5.1 0 3.7-3 6.9-9 10.9Z"/></svg>
);
export default function RootLayout({ children }: { children: ReactNode }) {
  const publicDemo = process.env.NESTEGG_PUBLIC_DEMO === "1";
  return (
    <html lang="en-AU" className={`${plexSans.variable} ${plexMono.variable}`}><body>
      <header className="banner">
        <Link href="/" aria-label="Roost home"><Logo /></Link>
        <nav aria-label="Main">
          <Link href="/search">All places</Link><Link href="/heatmap">Heatmap</Link><Link href="/shortlist">Shortlist</Link>
          <Link href="/compare">Compare</Link><Link href="/post">Post a listing</Link>
        </nav>
        <span className="bannerIcons">
          <Link href="/search" aria-label="Search places"><SearchIcon /></Link>
          <Link href="/shortlist" aria-label="Your shortlist"><HeartIcon /></Link>
        </span>
      </header>
      {publicDemo && (
        <p className="demoBanner" role="note">
          <strong>Public demo — research listings, not poster-confirmed.</strong>{" "}
          <Link href="/site-details#demo">About &amp; takedown</Link>
        </p>)}
      <main>{children}</main>
      <CompareTray />
      <nav className="bottomTabs" aria-label="Mobile">
        <Link href="/search">Search</Link><Link href="/heatmap">Heatmap</Link>
        <Link href="/shortlist">Saved</Link><Link href="/wanted">Room wanted</Link>
        <Link href="/post">Post</Link>
      </nav>
      <footer>
        <Logo /><p>a place to land, with people who fit</p>
        <nav aria-label="Site details">
          <Link href="/site-details#about">About Roost</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><Link href="/launch">Launch readiness</Link>
          <Link href="/site-details#demo">Public demo &amp; takedown</Link>
          <a href="mailto:roost.rooms@gmail.com?subject=Roost%20takedown%20or%20correction">roost.rooms@gmail.com</a>
          <Link href="/site-details#research">Research</Link>
          <Link href="/wanted">Room wanted</Link><Link href="/alerts">Alerts</Link>
          <Link href="/trust">Trust &amp; safety</Link><Link href="/account">Account</Link>
          <Link href="/operator">Operator</Link><Link href="/capture">Relay a listing</Link>
          <Link href="/moderate">Moderation</Link>
        </nav>
        <p className="muted small">Illustrative seed listings are labelled and off by default. No payments
          through Roost. Roost is a working name, not trademark cleared.
          {publicDemo && " This public demo is non-commercial, read-only and not indexed."}</p>
        <p className="muted small">Photography is illustrative suburb/city photography, not the property in any
          listing: {PHOTO_CREDITS.map((p, i) => (
            <span key={p.filePage}>{i > 0 && " · "}
              <a href={p.filePage} target="_blank" rel="noopener noreferrer">{p.credit}</a></span>
          ))}. Licence terms are on each Commons file page.</p>
      </footer>
      <Analytics />
    </body></html>
  );
}

import "./globals.css";
import Link from "next/link";
import type { ReactNode } from "react";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import CompareTray from "./CompareTray";
import { PHOTO_CREDITS } from "./ListingPhoto";

const plexSans = IBM_Plex_Sans({
  subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-plex-sans",
});
const plexMono = IBM_Plex_Mono({
  subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-plex-mono",
});

export const metadata = {
  title: "Nestegg — Find a room and the right household",
  description: "Rooms and roommates ranked by true weekly cost, commute, household fit and freshness.",
  // Staging (and anything that is not production mode) stays out of indexes.
  ...(process.env.NESTEGG_PRODUCTION_MODE === "1"
    ? {}
    : { robots: { index: false, follow: false } }),
};
export function Logo() {
  return (
    <span className="logo" aria-label="Nestegg home">
      <svg width="40" height="31" viewBox="0 0 34 26" aria-hidden="true">
        <circle cx="15" cy="8" r="5" fill="#e8a33d"/><path d="M19 7l6 2-6 2z" fill="#e8a33d"/>
        <path d="M10 13c3 3 8 3 11 0l-2 5H12z" fill="#e8a33d"/>
        <rect x="3" y="20" width="28" height="4" fill="#176b4a"/>
      </svg>
      <strong>nestegg.</strong>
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
  return (
    <html lang="en-AU" className={`${plexSans.variable} ${plexMono.variable}`}><body>
      <header className="banner">
        <Link href="/" aria-label="Nestegg home"><Logo /></Link>
        <nav aria-label="Main">
          <Link href="/search">All places</Link><Link href="/shortlist">Shortlist</Link>
          <Link href="/compare">Compare</Link><Link href="/post">Post a listing</Link>
        </nav>
        <span className="bannerIcons">
          <Link href="/search" aria-label="Search places"><SearchIcon /></Link>
          <Link href="/shortlist" aria-label="Your shortlist"><HeartIcon /></Link>
        </span>
      </header>
      <main>{children}</main>
      <CompareTray />
      <footer>
        <Logo /><p>a place to land, with people who fit</p>
        <nav aria-label="Site details">
          <Link href="/site-details#about">About Nestegg</Link><Link href="/site-details#privacy">Privacy policy</Link>
          <Link href="/site-details#terms">Terms of use</Link><Link href="/site-details#research">Research</Link>
          <Link href="/wanted">Room wanted</Link><Link href="/capture">Relay a listing</Link>
          <Link href="/moderate">Moderation</Link>
        </nav>
        <p className="muted small">Illustrative seed listings are labelled and off by default. No payments
          through Nestegg. Nestegg is a working name, not trademark cleared.</p>
        <p className="muted small">Photography is illustrative suburb photography, not the property in any
          listing: {PHOTO_CREDITS.map((p, i) => (
            <span key={p.filePage}>{i > 0 && " · "}
              <a href={p.filePage} target="_blank" rel="noopener noreferrer">{p.credit}</a></span>
          ))}. Licence terms are on each Commons file page.</p>
      </footer>
    </body></html>
  );
}

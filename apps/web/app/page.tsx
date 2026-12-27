import Image from "next/image";
import Link from "next/link";
import SearchBar from "./SearchBar";
import { HERO_PHOTO } from "./ListingPhoto";

export default function Home() {
  const publicDemo = process.env.NESTEGG_PUBLIC_DEMO === "1";
  return (<>
    <section className="hero">
      <Image className="heroPhoto" src={HERO_PHOTO.src} alt={HERO_PHOTO.alt}
        fill priority unoptimized sizes="100vw" style={{ objectPosition: HERO_PHOTO.position }} />
      <div className="heroPanel">
        <h1>A place to land, with people who fit<span className="amber">.</span></h1>
        <p>Rooms, sharehouses, spare rooms, sublets and lease transfers near campus, work or hospital.</p>
        <SearchBar />
      </div>
      <a className="scrollLink" href="#post">{publicDemo
        ? "Public demo: browse research listings ↓" : "Have a room to fill? Post a listing ↓"}</a>
    </section>
    <section id="post" className="postSection">
      {publicDemo ? (<>
        <h2>Public research demo</h2>
        <p className="postRow"><span>Browse checked public-source observations and open the original
          listing for photos, current availability and contact. Submissions, enquiries and payments
          are disabled in this demo.</span>
          <Link href="/site-details#demo"><strong>Demo details &amp; takedown →</strong></Link></p>
      </>) : (<>
        <h2>Post a listing</h2>
        <p className="postRow"><span>Room, sublet or lease transfer — free, moderated, relay-only contact.</span>
          <Link href="/post"><strong>Post a listing →</strong></Link></p>
        <p className="postRow"><span>Looking instead?</span>
          <Link href="/wanted"><strong>Add a room-wanted post →</strong></Link></p>
      </>)}
    </section>
  </>);
}

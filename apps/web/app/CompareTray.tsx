"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useStoredIds } from "./ListingCard";
export default function CompareTray() {
  const compare = useStoredIds("nestegg-compare");
  const pathname = usePathname();
  if (compare.ids.length === 0 || pathname === "/compare") return null;
  return (
    <div className="compareTray" role="region" aria-label="Compare selection">
      <strong>{compare.ids.length} selected to compare</strong>
      <span>
        <button type="button" onClick={() => compare.clear()}>Clear</button>
        <Link className="primaryBtn" href="/compare">Compare now</Link>
      </span>
    </div>
  );
}

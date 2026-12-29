/**
 * Repository adapter interface + adapters (auth/DB readiness, code only).
 *
 * - JsonFileRepository: labelled DEV-ONLY persistence so the local loop runs
 *   without hosted accounts. No auth, no encryption, single process. Never
 *   use for real users.
 * - MemoryRepository: tests.
 * - PostgresRepository: stub that throws not-configured. The schema/RLS
 *   lives in packages/db/migrations; wiring a real client needs Eb-approved
 *   hosting/accounts/spend, so this deliberately cannot half-work.
 *
 * Selection is explicit (NESTEGG_REPOSITORY) and production mode fails loud
 * via env validation instead of silently using dev storage.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { AdBid, ListingRecord, WantedPost } from "@roost/core";
import { assertProductionEnv, isProductionMode, isResearchCatalogueMode, type EnvMap } from "./env";

export interface AuditEntry {
  id: string; at: string; actor: string; event: string;
  listingId?: string; targetType?: "listing" | "wanted"; targetId?: string; detail?: string;
}
export interface Enquiry {
  id: string; listingId: string; message: string; replyToRelay: string; at: string;
  status: "queued_dev_no_email_sent"; contactDetailsScrubbed?: boolean;
}
export interface Report {
  id: string; targetType: "listing" | "wanted"; targetId: string;
  /** Back-compat alias for listing reports. */
  listingId?: string; reason: string; at: string;
}
export interface TokenRecord { listingId: string; tokenHash: string; expiresAt: string; usedAt?: string; }
export interface WantedReply { id:string; wantedId:string; senderName:string; message:string;
  at:string; status:"pending_moderation"|"delivered"|"rejected"; contactDetailsScrubbed?:boolean; }
export interface Promotion { id:string; listingId:string; weeks:number; totalCents:number;
  status:"draft"|"pending_payment"|"active"|"paused"|"refunded"|"expired"; createdAt:string;
  paymentRef?: string; startsAt?: string; endsAt?: string; }
export interface AlertSubscription { id:string; email:string; criteria:Record<string,unknown>;
  consentedAt:string; unsubscribedAt?:string; unsubscribeTokenHash:string; lastMatchedListingIds:string[]; }
export interface EmailOutboxItem { id:string; kind:"alert"|"enquiry_relay"|"reconfirm_reminder"|"wanted_reply";
  to:string; subject:string; body:string; status:"queued"|"sent"|"failed"|"suppressed";
  attempts:number; createdAt:string; sentAt?:string; lastError?:string; dedupeKey:string; }
export interface RelayThread { id:string; listingId?:string; wantedId?:string;
  participantA:string; participantB:string; status:"open"|"closed"|"blocked"; createdAt:string; }
export interface RelayMessage { id:string; threadId:string; sender:string; body:string;
  status:"pending_moderation"|"delivered"|"rejected"; contactDetailsScrubbed?:boolean; at:string; }
export interface PaymentEventRecord { id:string; providerEventId:string; type:string;
  promotionId?:string; amountCents?:number; currency?:string; processedAt:string; }
export interface AnalyticsEventRecord { id:string; name:string; at:string;
  properties:Record<string,string|number|boolean>; }
export interface DbShape {
  listings: ListingRecord[]; wanted: WantedPost[]; audit: AuditEntry[];
  enquiries: Enquiry[]; reports: Report[]; tokens: TokenRecord[];
  posterContacts: Record<string, string>; rate: Record<string, number[]>;
  wantedReplies: WantedReply[]; adBids: AdBid[]; promotions: Promotion[];
  alertSubscriptions: AlertSubscription[]; emailOutbox: EmailOutboxItem[];
  relayThreads: RelayThread[]; relayMessages: RelayMessage[];
  paymentEvents: PaymentEventRecord[]; analyticsEvents: AnalyticsEventRecord[];
}
export const emptyDb = (): DbShape => ({
  listings: [], wanted: [], audit: [], enquiries: [], reports: [], tokens: [],
  posterContacts: {}, rate: {}, wantedReplies: [], adBids: [], promotions: [],
  alertSubscriptions: [], emailOutbox: [], relayThreads: [], relayMessages: [],
  paymentEvents: [], analyticsEvents: [],
});

/** The adapter contract the store depends on. Async Postgres implementation
 *  will widen this to Promise<DbShape> behind the same method names. */
export interface RoostRepository {
  readonly kind: "dev-json" | "memory" | "postgres";
  load(): DbShape;
  save(db: DbShape): void;
}
/** Back-compat name used by store.ts/tests. */
export type Repository = RoostRepository;

export class MemoryRepository implements RoostRepository {
  readonly kind = "memory" as const;
  private db = emptyDb();
  load(): DbShape { return structuredClone(this.db); }
  save(db: DbShape): void { this.db = structuredClone(db); }
}

export class JsonFileRepository implements RoostRepository {
  readonly kind = "dev-json" as const;
  constructor(
    private path = process.env.NESTEGG_DEV_STORE ?? join(process.cwd(), ".roost-dev", "store.json"),
  ) {}
  load(): DbShape {
    if (!existsSync(this.path)) return emptyDb();
    try {
      const parsed = JSON.parse(readFileSync(this.path, "utf8")) as Partial<DbShape>;
      return { ...emptyDb(), ...parsed };
    } catch { return emptyDb(); }
  }
  save(db: DbShape): void {
    mkdirSync(dirname(this.path), { recursive: true });
    writeFileSync(this.path, JSON.stringify(db, null, 2));
  }
}
/** Back-compat alias. */
export const FileRepository = JsonFileRepository;

export class PostgresRepository implements RoostRepository {
  readonly kind = "postgres" as const;
  constructor(private connectionString?: string) {}
  private notConfigured(): never {
    throw new Error(
      this.connectionString
        ? "postgres_not_configured: Postgres adapter is a stub until Eb approves hosting/accounts; " +
          "schema/RLS is in packages/db/migrations. Refusing to pretend persistence works."
        : "postgres_not_configured: DATABASE_URL is not set (name only; see .env.example).",
    );
  }
  load(): DbShape { return this.notConfigured(); }
  save(_db: DbShape): void { this.notConfigured(); }
}

export function selectRepository(env: EnvMap = process.env): RoostRepository {
  assertProductionEnv(env); // fail loud in production mode, names only
  const choice = env.NESTEGG_REPOSITORY;
  // Staging preview: memory only, whatever the adapter env says — nothing
  // persists, no database or secrets are involved.
  if (isResearchCatalogueMode(env) || choice === "memory") return new MemoryRepository();
  if (choice === "postgres" || isProductionMode(env))
    return new PostgresRepository(env.DATABASE_URL);
  return new JsonFileRepository(env.NESTEGG_DEV_STORE);
}

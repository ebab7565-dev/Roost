# Moderation policy (draft, Eb approval required)
Every direct listing AND every room-wanted post is held for moderation before publishing. Risk flags:
unusually low price, sublet consent unsure/not asked, possible duplicate,
payment-before-inspection language, contact details in text, unusually high
bond. Three reports demote a published listing or wanted post back to the queue.
Contact details in listing/wanted public text are rejected at submission;
contact details inside relay enquiry bodies and report reasons are scrubbed
before storage so the relay cannot be bypassed. Enquiries are rate-limited
per listing+key and per key (keys are spoofable stubs until auth exists). Rooms and
sublets expire after 7 days, other types after 14, unless the poster reconfirms
with a single-use token. No payments through Nestegg. Hard warning: never pay
bond/rent before inspecting and verifying identity/right to rent. Badges never
claim "verified safe". Bans/appeals are human-owned; agents triage only.
Phase 1 moderation UI is dev-only with no auth provider — production needs
moderator/admin sessions (guard helpers in apps/web/lib/auth.ts; the dev flag
is always ignored in production mode).

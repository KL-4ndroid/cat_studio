# CAT-CMS Offline Progress 2026-12-25

Owner direction: avoid Docker/Supabase for now, develop remaining offline items.
Governance: CAT-CMS V1.3 Rev.004 / IDEF Lite Rev.013, scope frozen. Branch feature/cat-cms.
No push, no merge, no deploy, no formal DB, no PAY/key/fee/HOLD changes. Formal ops 0.

## Done offline (evidence: `node tests/cat-cms.test.mjs` PASS)
- A01 core hardened: nested unknown-field rejection, missing-field rejection, payload
  size cap 32KB, HTML/control-char rejection, required non-blank, checksum, diff,
  audit events (actor/requestId/reason), discard draft, restore-by-revision.
- A02 home fields + Instagram URL allowlist; defaults verified vs V5.28
  (completion title 你的貓咪誕生了！, save label 收藏我的作品).
- A03 completion/notice fields + checkout non-transaction labels (配戴方式/訂製規格/製作數量),
  fixed keys only; price/payment labels cannot be added.
- A04 designer defaults; brushRange locked to existing evidence min 8 / max 25 / default 9;
  client applies designer defaults only before drawing starts (no hot-update).
- A05 announcement (text/enabled/expiresAt, expiry enforced in projection + client)
  and fixed presentation entry flags (gallery/collection/share); security capabilities
  (e.g. payEnabled) rejected by validation.
- A06 Studio admin logic candidate (`cat-cms-studio.mjs`): sections, locked price/media
  section, dirty/diff/conflict state, publish/restore second-confirm guard, history list.
  NOT wired into studio.html; real Auth/DB persistence NOT_RUN.
- A07 preview candidate: owner-only previewProjection, draft marker, no-store/noindex
  headers constant. Session enforcement NOT_RUN.
- Client (`cat-cms-client.mjs`): fetch with safe-default fallback on network/invalid
  payload, pure-text textContent binding via data-cms attributes. NOT wired into
  index.html/checkout pages yet.
- api/config candidate: GET/HEAD only, ETag/304, short cache; defaults only, no DB.
- SQL candidate hardened offline (constraints/indexes/RLS deny); NOT executed anywhere.

## Still BLOCKED_ENV / NOT_RUN (Docker/Supabase deferred)
- LOCAL-SETUP L01-L15, real Supabase Local Auth/RLS/REST/Storage.
- A06/A07 real session, cross-account, logout/expiry, browser + iPhone verification.
- Front-end wiring into index/studio/checkout pages and visual acceptance.
- B (commerce), C (palette/media), D (orders) remain HOLD / not started.

## Next step when Owner resumes Docker/Supabase
PC port 54322 was already allocated (2026-12-24). Resolve occupying container or
change local db port, run `npx supabase start`, then apply candidate SQL locally only
and run A06/A07 real acceptance per LOCAL-SETUP-RUNBOOK.md.

# CAT-CMS A Dev Log
2026-12-24 CMS-00 baseline recorded; LOCAL-SETUP BLOCKED_ENV (VM no Docker/Supabase CLI, Owner PC Docker not accessible from VM); A01 core validation/draft/CAS/publish/idempotency/history/restore implemented offline; A02-A05 field contract in defaults/validation; A06/A07 Studio UI/preview NOT_RUN pending real local Auth/DB. No push/merge/deploy/formal DB/PAY/key/fee/HOLD changes. Formal ops 0.
2026-12-24 continue: PC Docker verified present via system.which, no shell channel -> LOCAL-SETUP/A06/A07 BLOCKED_ENV/NOT_RUN; offline tests PASS; runbook added. Formal ops 0.

2026-12-25 Owner: avoid Docker/Supabase, develop remaining offline items. A01 hardened, A02-A05 client consumption candidate, A06 admin logic, A07 preview logic, api/config ETag/405, SQL candidate constraints; tests PASS. Wiring into pages + real Auth/DB/browser = NOT_RUN/BLOCKED_ENV. B/C/D HOLD. Formal ops 0.

2026-12-25 Owner PC: supabase start OK (54321/54323), cms-a-candidate.sql applied LOCAL (CREATE/REVOKE). A06/A07 prep: cms-a-rpc-candidate.sql (owners table, security-definer RPCs, RLS-deny tables), cat-cms-local.mjs (loopback-only guard), A06-A07-ACCEPTANCE.md matrix. Offline tests PASS incl local guard. A06/A07 real = NOT_RUN until Owner applies RPC + enrols local owner. No push/deploy/formal DB/PAY/key/HOLD. Formal ops 0.

2026-12-25 Owner PC: RPC applied LOCAL, owner enrolled INSERT 0 1. A06/A07 acceptance runner scripts/cat-cms-a06-a07-acceptance.mjs prepared (loopback-only, env secrets never printed, mutates local CMS only: baseline/test draft/publish/idempotent/restore + anon/non-owner/invalid-token negatives). Syntax + missing-env exit2 + non-loopback refusal verified offline; node tests/cat-cms.test.mjs PASS. Real A06/A07 = NOT_RUN until Owner runs script on PC. No push/deploy/formal DB/PAY/key/HOLD. Formal ops 0.

2026-12-25 Owner approved wiring (auto-approve local steps). cat-cms-wiring.mjs wired into index/studio/checkout-demo, localhost-only (non-loopback no-op, built-in copy kept), public config applies home CTA + checkout labels, studio panel login/save-draft/publish/preview against local Supabase. Version bump 5.28->5.29 all HTML. Offline tests PASS. Real browser/device visual = NOT_RUN until Owner refresh localhost. No push/deploy/formal DB/PAY/key/HOLD. Formal ops 0.

2026-12-25 Owner: homepage hero text must be CMS-editable. Added home.eyebrow (legacy payloads without it / empty subtitle+priceCaption still validate; withHeroDefaults fills), defaults = live hero copy, studio panel fields 眉標/主標/副標/價格行 (price line display-only, does not change checkout amounts; non-empty guard), public apply to .ch2-en/#catB02Title lines/.ch2-sub/.ch2-meta (default price line keeps styled spans). Version bump 5.29->5.30. Offline tests PASS incl hero apply + legacy. Browser visual NOT_RUN until Owner refresh localhost. No push/deploy/formal DB/PAY/key/HOLD. Formal ops 0.

2026-12-25 Owner: order-notice block must be CMS-customizable. Added notice.pageTitle/title/guide/items (newline list, max 10)/footer/contactLabel, defaults = current 訂購須知 copy, legacy payloads without them still validate (withNoticeDefaults fills), studio panel 訂購須知 fields (non-empty guard), public apply to #clayCraftTitle/#catNoticeTitle/#catOrderGuide/#catNoticeList (li rebuilt via textContent)/#cloud50Status/#catNoticeContact; disable() footer respects CMS value. Version bump 5.30->5.31. Offline tests PASS incl notice apply + legacy + item/HTML rejection. Browser visual NOT_RUN until Owner refresh localhost. No push/deploy/formal DB/PAY/key/HOLD. Formal ops 0.

2026-12-25 Owner: hide order-notice blocks 看看實品與手工製作 + 下載設計備份與製作說明 (hidden + display:none, functions/DOM kept for later restore). Version bump 5.31->5.32. Offline tests PASS. Browser visual NOT_RUN until Owner refresh localhost. No push/deploy/formal DB/PAY/key/HOLD. Formal ops 0.

## 2026-12-25 B/C/D
- B/C/D 本地候選完成，測試 PASS，V5.35。未 push/部署/正式 DB/金流。

2026-12-25 Owner phone via LAN IP: studio CMS panel missing (loopback-only guard) and LOCAL_URL 127.0.0.1 would point at the phone itself. Fix V5.36: isLocalDevHost allows loopback + RFC1918 private LAN (10/8, 172.16/12, 192.168/16) + *.local, strict dotted-quad; formal domain/public IPs still rejected (panel + wiring no-op). localSupabaseUrl derives http://<page-host>:54321 (loopback normalized). Panel moved after general login card before #app for phone discoverability + scoped mobile CSS (no studio CSS was hiding it; view rules target #app>* only). Offline tests PASS incl LAN allow/public reject. Phone visual/login NOT_RUN until Owner retries on same Wi-Fi. No push/deploy/formal DB/PAY/key/HOLD. Formal ops 0.

## 2026-12-25 formal CMS preparation V5.38
- Formal path integrated locally: /api/config formal read, /api/cms owner-only admin reusing studio login, wiring formal mode, studio session bridge.
- Inert until formal DB bundle + CAT_CMS_ENABLED=1 + deploy. Formal DB NOT applied, payment NOT opened, not pushed/deployed.
- Bundle fixes: BCD payload whitelist, owner via studio_members. Doc: FORMAL-ENABLEMENT.md (DB steps + payment precheck).

## 2026-12-26 simulated order flow V5.39
- Owner: payment stays closed; develop order handling in test/simulated mode.
- cat-order-flow.mjs: statuses awaiting_payment/pending_confirm/making/completed/shipped/picked_up/cancelled, linear transitions + early cancel, per-status email templates (editable, enabled toggle, {orderId}{catName}{customerName}{status}{total}), simulated send log (render+log only, never sent), localStorage store, idempotent create by order id, phone masking.
- cat-order-flow-wiring.mjs LOCAL/LAN http only (formal https no-op): checkout 模擬付款成功/待付款 creates simulated order; studio designer desk lists/filters orders, detail + note + advance status, template editor + preview, simulated mail log, seed demo order.
- Version bump 5.38->5.39. Offline tests PASS incl full flow + disabled template + wiring guard. Browser/device visual NOT_RUN until Owner refresh localhost. No push/deploy/formal DB/PAY/key. Formal ops 0.

- 2026-12-26 V5.40 R01 fix: studio session vars declaration restored (strict ReferenceError), regression test added. Formal still V5.38, not deployed.

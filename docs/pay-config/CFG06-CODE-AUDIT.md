# CFG06 code-only readiness audit — 2026-12-17
Baseline 4438cfc124d2b6b257c2873848f49fc61c5dce76. PR39 draft; no merge, deployment, live Supabase, provider mutations, expenses or HOLD changes. The user requested program completeness before Vercel. This is a code audit, not activation approval.

## Verified exact-head evidence
- 50089977495: 5/5, offline 51/51 (job 154433233281); actual disposable Vault/Auth/REST Chromium 154433233226 and WebKit 154433233587 explicit E2/F1/F2 PASS; browser E1/E2B intercepted PASS. 50089977461 4/4 stage fixture; 50089977514 1/1 display. No official stage live callback, actual production transaction or deployment evidence.
- api/checkout.js blob 4dc7e52871211b67fec7140124b6b4a9f4c8d95f dispatches only disabledHostedHandler; capabilities false and all POST denied. vercel.json includes only hosted-boundary and account-auth for this route. This is correct as a safety gate, not a working production integration.
- docs/pay-config/production-ledger-candidate.sql requires cat_pay_local_fixture, only synthetic recipient, received=0, financial events synthetic, manufacturing_released=false. No production migration. F2 proof hashes are syntactic synthetic evidence, not actual readiness verification.
- cat-pay-production-customer-handler.mjs, -handler.mjs, -finance.mjs, -release.mjs require disposable mode; finance and release not exposed by a genuine runtime. checkout-candidate.html uses intercepted calls to hard-off /api/checkout, not working on production. No actual PII, real order, capture, refund or work release implementation.

## Findings fixed in this batch (new CI pending)
P1-01 release_apply emergency stop could lose to concurrent revision update; at revision limit 1000 an arm could leave no slot for pause. Reserve last revision; stale pause may supersede old display CAS, future revision rejected; prepare/arm exact CAS. Persist expected separately for same-event retry. No real gate changes.
P1-02 apply_lifecycle expiry derived from order creation rather than verified ATM issuance. Fail closed until verified issuance/expiration and query evidence available; remove misleading owner expiry action.
P1-03 credit protocol conflated 已取消 and 操作取消, and rejected remaining=0 instead of explicit hold. Distinguish terminal cancelled from close_cancelled; require extra paid info and independent CreditCheckCode/authorization ID to plan credit detail. ECPay AIO official /2885/ /2894/: QueryTrade/V2 requires CreditRefundId (gwsr, NeedExtraPaidInfo=Y), CreditAmount, CreditCheckCode, MerchantID, CheckMacValue; DoAction production only; response acceptance is not bank evidence. No raw or signed request or actual provider call.
P1-04 refund request caused held work but review action could still append futile events. Reject new design review on any refund request.
P2-01 studio response could arrive after owner view/session change; check active after await. Member order list row opens by fresh authorized detail read rather than cached projection.
Coverage: stale stop replay, refund-review denial, full private table RLS and grants, all public/private RPC anonymous/authenticated grants, invoker wrappers, ungranted internal create core; credit detail prerequisites tests.

## Open blockers — no release
| ID | Severity | Evidence / missing implementation | Required completion |
|---|---|---|---|
| G01 | P0 | API hard off; candidate SQL fixture-only; no genuine live data authority | Design and test non-fixture migration + real runtime; no DB installation now. Do not rename synthetic rows/amounts into real ledger. |
| G02 | P0 | No encrypted delivery PII persistence or approved retention, real pricing, invoice/return policy | Define business and privacy policy explicitly; code encrypted private recipient and retention/access paths; no real PII in tests. |
| G03 | P0 | No signed production form reservation handoff, verified live ATM issuance / callback raw-body adapter, durable credit action outbox | Build server-owned per-attempt immutable pin, signing, raw callback and stored verified ATM evidence; reservation not resubmission; no outbound until authorized. |
| G04 | P0 | F1 syntheticReceived is derived from payment notice/query, not bank capture; refund confirm fixture only | Separate authorization/capture/refund/settlement evidence and real append-only amounts; bind historical gwsr / credit detail, reconcile unknown outcomes and prevent duplicate actions. No assumption that DoAction success equals completed refund. |
| G05 | P0 | F2 synthetic readiness digests not real attestation; live activation authority missing | Bind verified evidence to exact code, credential/policy, runtime, owner reauth; independent release approval and emergency closure with old callback/query retained. |
| G06 | P1 | Customer and owner UI candidate-only; finance/refund and release UI not integrated | Connect genuine authorized read/mutation UI; actual design/material inspection prior to work authorization, no one-click blind approval. |
| G07 | P0 external HOLD | No actual official stage end-to-end, backup/recovery restore, merchant eligibility/fees, production read-only verification or independently authorized canary | Leave HOLD; owner approval and evidence needed before any live operation. |
| G08 | P1 | Query response ordering by persistence ordinal, finite evidence limit; no durable dispatch timestamp/unknown result journal | Bind query reservation/response; preserve conflicting evidence with safe overflow handling rather than drop late callbacks. |

## Recommended completion order, bounded to original CFG05–06
1. G01/G02/G03/G04 real program authority and migration draft with offline/isolated integration tests; do not mount actual dispatch or install schema. If policy unresolved, explicit safe defaults/blocked states, no invented commercial terms.
2. G05/G06/G08 integrate and verify full runtime and UI (one consolidated batch); prove emergency stop, authorization and recovery; exact head CI, independent review.
3. G07 owner-approved external phase later only. Until then PR39 draft, no merge or deployment. No new optional features.
Decision: **PASS isolated rehearsal; NO-GO production code completeness / activation**. Do not treat 10/10 CI as live readiness. This audit fixes the listed P1/P2 issues only; no false closure of G01–G08.


### CFG06 批次 A｜正式交易核心第一批實作（2026-12-18）
8baa3de exact 50093252331 5/5、50093252352 4/4、50093252321 1/1 PASS。新增獨立非 fixture 的 production-authority-migration.sql 草案（無正式安裝、空 approval/gate、無 activation RPC）、正式訂單／加密 recipient／attempt／query reservation／evidence／money events／refund request／credit action/outcome 表、service-only RPC、live owner/member session recheck、server price/palette pin、historical Vault envelope、HMAC input digest、單次付款表單 reservation。新增 cat-pay-live-private/provider/core/repository.mjs：AES-GCM order/purpose/key AAD，正式 AIO signed fields/ATM/NeedExtraPaidInfo，簽章 callback 保存後 ACK，固定 TLS query transport、信用卡明細 query/gwsr、C/N/E/R 簽章與不確定 outcome 保存；authorization 不等於 capture，capture 不等於 bank payout，退款請求不等於退款確認；未掛正式 route、不發送 mutation。加入離線與 real disposable Auth/REST exact migration tests，合成資料、DBA fixture approval 僅 local。剩餘 A：獨立審查 SQL/evidence/credit action transitions（目前每單僅允許一次 action，後續 capture→refund、E→N 須核准 fresh query 才可繼續）、實際服務 HTTP identity adapter、PII retention purge/ATM readback、退款確認/late evidence/unknown recovery 測試、商業/個資政策實際核准與 bank payout/ATM manual refund 權威。不得宣告 G01–G04 完成；B 的 activation/UI/runtime 整合尚未開始。Vercel、正式 DB、真實金鑰、費用、G07 與其他 HOLD 不變。

# GAL-07c → GAL-08 release candidate / operator packet
Date: 2026-12-09. This is a checklist, not authorization or evidence of a deployment.
Current confirmed main: f58f353e82d232414d7b8a2c37ebe27df589e606. Recovery #48189447983 PASS; product #48189448027 24/24; 5/5 live disabled API probes #48187840895. New candidate gates pending CI. Do not reuse these old CI numbers as proof for a new runtime commit.
## 1. Single consolidated cloud gate (GAL-07c)
- Restore access to existing isolated preview (old project access denied); OR explicitly approve cost / a separate synthetic-only preview. Never copy production data, never point preview at production. Verify actual provider project identity and project membership, actual deployment target/commit, metadata and migration history. The offline preview target guard is a consistency check, NOT provider identity verification. No paid environment created.
- Apply reviewed additive Gallery migration only to verified preview; confirm current studio schema dependencies, migration ledger, read-only catalog audit (supabase/gallery_release_preflight.sql), real REST/RLS role probes and Storage browser denial. No schema reset or role widening. Catalog audit is not a substitute for policy behavior tests. Archive the schema hash and exact migration ledger.
- Back up database (including Auth dependencies and owner memberships) and actual Storage bytes separately. Securely preserve management HMAC secret and keys outside artifacts; verify restore into another isolated target and reconcile withdrawals/revocations made after snapshot. Runbook never reopens withdrawn works; require explicit re-approval for any inconsistency. Isolated single synthetic work recovery is already PASS, not full hosted disaster recovery.
- Use a separately isolated render host: immutable reviewed image/checkout/lockfile, verified image digest and renderer SHA, nonroot browser sandbox; isolate credential-bearing coordinator from render process at OS/container boundary (no shared UID, secrets/files, /proc or Docker socket in renderer), no renderer network, cgroup CPU/memory/PID limits; confirm network deny, hard process timeout, clean process shutdown, replica fingerprint equality. CLI currently a candidate: do not use live service role keys or start production poll until host controls verified. Initial concurrency one; queue lease/retry unchanged. No automatic publish.
- Bind preview-only env vars to exact preview branch/host, flags off initially; compare provider metadata and validate target, then test synthetic accounts/works only. Enable management/moderation first, intake, then public/publish, remix last inside preview; large upload only after hosted payload boundary. Check missing/foreign origin, staff/inactive/anon denial, stale revisions, private media, exact render and readback, owner explicit approval, feed order, consent revoke and withdrawal, interruption/retry. Verify provider trusted IP header behavior (untrusted client header cannot choose rate bucket), body/response/large-stage limits. All evidence tied to exact candidate SHA and renderer pin, no credentials/customer payload in logs.
## 2. GAL-07d one consolidated device packet
Use verified preview with synthetic data; real iOS Safari and Android Chrome (portrait/landscape) plus desktop Chromium/WebKit. Record OS/browser/device/viewport/build SHA and pass/fail with screenshots only of synthetic data. Automated emulation is not a physical device result.
| ID | Journey | Acceptance |
| --- | --- | --- |
| D01 | Customer entry/320–430px/landscape | Cozy only; no overflow/blocked controls; fixed substrate #E9D9C8 |
| D02 | Linked/unlinked ears, brush/bucket/erase/undo/redo | exact stroke/geometry; 48 strokes; pinch/cancel/keyboard/reorientation safe |
| D03 | Natural/flat & pearls | display-only toggle, correct gold nose, no color or stroke mutation, fine marks remain flat |
| D04 | Finish/save/PNG/JSON/reload | exact design, preview parity, no metadata leak, collection & existing draft retained |
| D05 | Anonymous submission & consent | opt-in only, optional story, no purchase/member requirement, management code recovery/rotation |
| D06 | Studio owner vs staff/inactive/anon | owner explicit review, real independent render, no self-publish or private leak |
| D07 | Gallery list & detail | 12/page, <=60 mounted, filter/cursor/back/retry, no public physical photo |
| D08 | Remix | consent gate, source/version, cancel/withdraw/revoke, prior draft backup, no accidental re-share |
| D09 | Network failure & large boundary | no duplicate/overwrite/lost receipt, safe timeout/retry, large flag off until proven |
| D10 | Withdraw/hide/restore | immediate public denial, management preserved, no resurrected withdrawn work |
## 3. GAL-08 release sequence (owner approval required)
Exact SHA + CI, confirmed preview, device evidence, image pin, complete backup/restore, owner policy and approval are all mandatory. Evidence completeness validator is offline and does not authenticate evidence. No release eligible claim from fixture tests.
1. Record verified current production alias/SHA, existing Studio backup and migration ledger, consent/retention/capacity/cost decisions, named operator and rollback baseline; keep all Gallery flags OFF. Do not install unless explicit owner approval.
2. Additive migration in production only after approval and backup. Verify catalog, grants, RLS, role probes without real customer writes; no DROP/TRUNCATE or destructive rollback. Pin worker image, verify secure host and readiness; confirm management/moderation only when approved. Keep public/intake/large/remix off.
3. Limited synthetic/owner pilot; turn on intake and management, then publish/public only after owner check, remix last. Large upload remains OFF until hosted boundary verified. No commerce, 3D, public physical photos or AI recognition.
4. Monitor error codes, queue retry/age, storage bytes, consent/withdrawal and API no-store; stop flags if anomalies. Emergency order: disable remix/public/publish/intake/large, pause worker; preserve management withdrawal; no destructive schema rollback. Confirm external deployment aliases and rollback behavior; verify disabled/pre-launch probes again. If data is restored, reconcile latest withdrawals/revocations before any re-enable.
5. After explicit release approval, update disabled-only smoke expectation in a reviewed release-specific change. Do not disable existing preflight simply to get green CI.
## Evidence matrix
- ci: exact commit all required CI green incl. product24/24 and integrated database
- production-disabled: production public API five GETs PASS before rollout
- preview-identity: actual provider identity, distinct test project, preview deployment and synthetic data only
- preview-catalog: preview migration ledger, exact schema/RLS/grants, role and storage tests
- preview-recovery: complete DB/Auth and Storage backup/restore into separate preview target; withdrawal reconciliation
- worker-host: immutable worker image, nonroot and sandbox, separate credential boundary, OS egress deny, cgroup/time limits, replica pin parity
- hosted-e2e: actual preview submit → verify → approve → publish → remix/revoke/withdraw, large boundary, trusted IP/rate tests
- physical-devices: consolidated actual iOS Safari / Android Chrome / desktop packet
- operations-policy: owner approval of retention, consent copy, quota/cost, moderation, backup and emergency stop
- production-approval: explicit owner approval for additive production migration and staged flag rollout

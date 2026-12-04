# CAT LAB Physical Reference V2.1 — release readiness

Date: 2026-12-04, Asia/Taipei. Production remains opt-in for the new renderer. This is a release decision record, not a claim of absolute physical color calibration.

## Decisions

- Keep current public default renderer cat-preview-3d.js (blob 4126d8f6dd966696738d459338840c46feae05ae).
- Candidate URL: https://catstudio-ivory.vercel.app/?preview=physical-v19 . Candidate uses enamel B, original nose A, pure head in editor and base comparison, original accessories in finished-product view. Candidate renderer blob 51e1fe95e100b411d00df33a77debb0f9cb67b69.
- No new pigment HEX recipes, no automatic naturalization of user drawings, no experimental pearls or nose material B/C in customer preview. Keep all QA tools and evidence until release; do not delete or merge older experiment files now.
- No database, migration, order submission or saved-design schema changes needed for renderer release. V2.0 saves public color/geometry snapshots and title in local draft storage; historical drafts without identifiable colors may need raw JSON recovery. A valid snapshot is not proof of original physical pigment mapping.

## Verified evidence

| Stage | Run | Result / scope |
| --- | --- | --- |
| V1.3/V1.4 | 47242282934 | 50/50 whole-model A/B technical gate |
| V1.5 | 47248313917 | 50/50 enamel-only mask, head-only, original renderer fidelity |
| V1.6 | 47250283397 | 50/50 nose-only isolation, not adoption |
| V1.7 | 47254161547 | 50/50 three-mode pearl isolation, not physical depth validation |
| V1.8 | 47254893158 | 50/50 same-source SVG/texture and nose C isolation |
| V1.9 initial | 47255806540 | 0/5, initialization harness failure; subsequent cases dependent on missing fixture |
| V2.0 fixed | 47257673388 | 6/6: V4 fixture, desktop, mobile emulation, rollback, 2D fallback, historical draft restoration |

V2.0 verified main: d5adbd3f27202c4f4707baa095afc0b0f66108c9. Job 144788989897 completed success; log report passed=6 failed=0, releaseEligible=false. Artifact 15804322280. See https://github.com/KL-4ndroid/cat_studio/actions/runs/47257673388 .

V2.1 test commit: 67965612aec7b0213af5405a19013d7e1f86dc9c. Run 47263739740 adds desktop/mobile repeated preview open, actual WebGL draw, keyboard rotation, backing-size check, context release, and unchanged design assertions. Each engine/device runs three cycles (12 cycles total). Result not yet established when this document was written. Timings are measured in headless Chromium with software GPU; use them as comparative diagnostics, not native iOS FPS claims. Test hooks exist only in CI-local responses, not shipped HTML.

## Remaining release gates

1. Eight customer CI cases must pass on the intended release commit. Record comparative first/warm preview readiness and rotation latency, verify no repeated context leak. Investigate regressions, not just aggregate pass status.
2. On physical iOS Safari and at least one Android Chrome device, compare old and trial URLs with the same local test artwork. Check light/dark/yellow colors, gloss in five angles, nose brightness, head-only editor, finished accessory mode, portrait/landscape and touch rotation/pinch. Check no horizontal overflow, responsive controls, reopen at least three times and return to design. Do not submit a real order. Record device/browser, actual screenshots, visual decision, issues. Desktop CI and mobile emulation do not substitute for this.
3. Physical appearance: compare representative finished reference samples to the trial on a common display and viewing condition; accept or reject B based on finish/brightness, not solely statistical gates. Exact pigment mapping and calibrated physical color difference remain C07 open.
4. Review actual deployment commit and keep original renderer intact. After explicit release acceptance, switch default to candidate while supporting a legacy override, update automated tests for both default and rollback URLs, verify CI and production. If any critical issue, restore legacy default using a narrow revert; avoid reverting independent draft protection commits. No automatic release from CI.
5. After release, document final version, retained experiments, screenshots and remaining C04–C07 scope. Retain experiment references; clean up only after auditing dependencies.

## Manual record template

Device / OS / browser:
Commit / URL:
Artwork (fixture or local dummy):
Light/dark/saturated material and gloss verdict:
Touch rotation/pinch and layout:
Three open-close cycles / fallback:
Artwork unchanged:
Screenshots:
Decision: ACCEPT / REJECT / BLOCKED
Reviewer / date:

## Open limitations

- No physical phone or live order validation.
- Photo observations not calibrated pigment measurements. C07 cannot be marked complete.
- Pearl depth/attachment provisional; nose B and C not selected.
- CI fixture is synthetic V4-compatible, not a real customer's private design.

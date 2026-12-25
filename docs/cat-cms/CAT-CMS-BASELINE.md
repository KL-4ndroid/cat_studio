# CAT-CMS BASELINE 2026-12-24
- Governance: CAT-CMS V1.3 Rev.004, IDEF Lite Rev.013, scope frozen.
- Local HEAD before branch: cef6e55 V5.28, branch feature/designer-atelier; candidate branch feature/cat-cms.
- Untracked preserved: 本地啟動說明.txt (not committed).
- Formal: V5.28 main 3580bbe, PR #60, Production dpl_3jfSyL4jZBjSzc8SGFUxuNkAscVr (prior verified record; not re-queried this batch).
- PAY: formal payment NO-GO, PAY-05/06 HOLD, B3-C2 master not configured; CMS must not affect PAY flags/keys.
- Docker: Owner states PC has Docker; VM has no docker/supabase CLI, so real Supabase Local L01-L15 = BLOCKED_ENV in this environment, mock not substituted.
- FIELD-SPEC locked to A-scope keys in cat-cms-core.mjs; commerce/palette/media = B/C HOLD not implemented.
- TRACEABILITY: offline core tests cover T01,T02,T04,T06,T07,T08,T09(partial),T12(partial),T45; real Auth/RLS/REST/Storage/browser/iPhone = BLOCKED_ENV/NOT_RUN.

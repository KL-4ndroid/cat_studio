# CAT-CMS LOCAL-SETUP Runbook (Owner PC)
Status 2026-12-24: BLOCKED_ENV from VM. Owner PC Docker verified present
(C:\Users\chean\AppData\Local\Programs\DockerDesktop\resources\bin\docker.exe)
but Muse device channel has no shell/terminal command, so Docker/Supabase
Local cannot be started or driven remotely. A06 Studio UI and A07 authorized
preview real acceptance remain NOT_RUN until steps below run on PC.

## PC steps (PowerShell, D:\cat-studio-local)
1. docker --version ; docker ps
2. Install Supabase CLI if absent, then: supabase init (if no supabase/config.toml), supabase start
3. Apply docs/cat-cms/cms-a-candidate.sql to LOCAL db only (supabase db reset / psql local). Never formal project.
4. Create local Owner test user in Supabase Studio (local), set local-only env, start site server.
5. Run A06/A07 checks: login, edit draft, preview desktop/mobile, publish, history restore, anon cannot write, draft not public.
6. Report results back; Muse records evidence, no PASS without actual run.

## Offline done
node tests/cat-cms.test.mjs PASS (validation/XSS/CAS/idempotency/history).
Formal ops 0: no push/merge/deploy/formal DB/PAY/key/fee/HOLD change.

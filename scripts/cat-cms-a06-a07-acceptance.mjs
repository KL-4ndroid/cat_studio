// CAT-CMS A06/A07 REAL local acceptance runner.
// LOCAL Supabase ONLY: refuses any non-loopback URL. Never point this at the
// formal project. Secrets come from environment variables only and are never
// printed. This script MUTATES the local CMS state on purpose: it may publish
// a baseline, publish a test draft, then restore the previous release.
// Revision/history will grow; the final public CTA returns to its start value.
//
// Required env:
//   CAT_CMS_PUBLISHABLE_KEY   local publishable key (npx supabase status)
//   CAT_CMS_OWNER_EMAIL       local owner account email
//   CAT_CMS_OWNER_PASSWORD    local owner account password
// Optional env:
//   CAT_CMS_LOCAL_URL         default http://127.0.0.1:54321 (loopback only)
//   CAT_CMS_NONOWNER_EMAIL / CAT_CMS_NONOWNER_PASSWORD  negative tests
import { validateCms, checksum, CMS_DEFAULTS } from '../cat-cms-core.mjs';
import { assertLocalUrl } from '../cat-cms-local.mjs';

const results = [];
function record(id, status, detail = '') {
  results.push({ id, status, detail });
  console.log(`${status.padEnd(7)} ${id}${detail ? ' — ' + detail : ''}`);
}
const pass = (id, d) => record(id, 'PASS', d);
const fail = (id, d) => record(id, 'FAIL', d);
const notRun = (id, d) => record(id, 'NOT_RUN', d);

const origin = assertLocalUrl(process.env.CAT_CMS_LOCAL_URL || 'http://127.0.0.1:54321');
const publishableKey = process.env.CAT_CMS_PUBLISHABLE_KEY;
const ownerEmail = process.env.CAT_CMS_OWNER_EMAIL;
const ownerPassword = process.env.CAT_CMS_OWNER_PASSWORD;
const missing = [
  ['CAT_CMS_PUBLISHABLE_KEY', publishableKey],
  ['CAT_CMS_OWNER_EMAIL', ownerEmail],
  ['CAT_CMS_OWNER_PASSWORD', ownerPassword],
].filter(([, v]) => !v).map(([k]) => k);
if (missing.length) {
  console.error('Missing env: ' + missing.join(', '));
  console.error('Set them in PowerShell first (see docs/cat-cms/A06-A07-ACCEPTANCE.md). No network call was made.');
  process.exit(2);
}

async function signIn(email, password) {
  const res = await fetch(origin + '/auth/v1/token?grant_type=password', {
    method: 'POST',
    headers: { apikey: publishableKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const body = await res.json().catch(() => null);
  if (!res.ok || !body?.access_token)
    throw Error('sign_in_failed:' + res.status + ':' + (body?.msg || body?.error_description || ''));
  return body.access_token;
}

// Raw RPC so negative tests can assert on HTTP status instead of exceptions.
async function rpc(name, args = {}, token = null) {
  const headers = { apikey: publishableKey, 'Content-Type': 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  const res = await fetch(origin + '/rest/v1/rpc/' + name, {
    method: 'POST', headers, body: JSON.stringify(args),
  });
  const body = await res.json().catch(() => null);
  return { status: res.status, ok: res.ok, body, headers: res.headers };
}
const msg = r => String(r.body?.message || r.body?.hint || '').slice(0, 120);

async function main() {
  console.log('Target (loopback only): ' + origin);
  const owner = await signIn(ownerEmail, ownerPassword);
  console.log('Owner sign-in OK (token not printed).');

  // A06-1 admin state
  let state = await rpc('cms_admin_state', {}, owner);
  if (!state.ok) { fail('A06-1', 'cms_admin_state ' + state.status + ' ' + msg(state)); return finish(); }
  pass('A06-1', 'revision=' + state.body.revision + ' history=' + (state.body.history?.length ?? 0));

  // Baseline: publish defaults first if nothing is active yet, so restore
  // has a target and public config is a real payload, not null.
  let baseline = state.body.active;
  if (!baseline || !validateCms(baseline).ok) {
    baseline = structuredClone(CMS_DEFAULTS);
    const save = await rpc('cms_save_draft', { p_payload: baseline, p_base_revision: state.body.revision }, owner);
    if (!save.ok) { fail('A06-1b', 'baseline save_draft ' + save.status + ' ' + msg(save)); return finish(); }
    const pub = await rpc('cms_publish', {
      p_request_id: 'a06-baseline-' + Date.now(), p_checksum: checksum(baseline), p_reason: 'A06 baseline',
    }, owner);
    if (!pub.ok) { fail('A06-1b', 'baseline publish ' + pub.status + ' ' + msg(pub)); return finish(); }
    pass('A06-1b', 'baseline published revision=' + pub.body.revision);
    state = await rpc('cms_admin_state', {}, owner);
  }
  const baseRevision = state.body.revision;
  const baselineRelease = (state.body.history || []).find(h => h.releaseVersion === baseRevision);
  const startCta = baseline.home.cta;
  const testPayload = structuredClone(baseline);
  testPayload.home.cta = startCta === '開始畫貓咪·驗收' ? '開始畫貓咪' : '開始畫貓咪·驗收';
  const v = validateCms(testPayload);
  if (!v.ok) { fail('A06-2', 'test payload invalid: ' + v.error); return finish(); }

  // A06-2 draft does not leak to public
  const save = await rpc('cms_save_draft', { p_payload: testPayload, p_base_revision: baseRevision }, owner);
  const pubAfterDraft = await rpc('cms_public_config');
  if (save.ok && pubAfterDraft.body?.config?.home?.cta === startCta
      && pubAfterDraft.body?.revision === baseRevision)
    pass('A06-2', 'draft saved, public still "' + startCta + '" rev=' + baseRevision);
  else fail('A06-2', 'save=' + save.status + ' public=' + JSON.stringify(pubAfterDraft.body?.config?.home?.cta));

  // A07-1 owner preview sees draft, public unchanged
  const preview = await rpc('cms_preview', {}, owner);
  if (preview.ok && preview.body?.draft === true
      && preview.body?.config?.home?.cta === testPayload.home.cta)
    pass('A07-1', 'preview draft=true cta="' + testPayload.home.cta + '"');
  else fail('A07-1', 'preview ' + preview.status + ' ' + msg(preview));

  // A06-5 CAS: wrong base revision rejected
  const cas = await rpc('cms_save_draft', { p_payload: testPayload, p_base_revision: baseRevision + 999 }, owner);
  if (!cas.ok && /cas/.test(msg(cas))) pass('A06-5', 'stale baseRevision rejected (' + cas.status + ')');
  else fail('A06-5', 'expected cas rejection, got ' + cas.status + ' ' + msg(cas));

  // A06-3 publish
  const requestId = 'a06-accept-' + Date.now();
  const publishArgs = { p_request_id: requestId, p_checksum: checksum(testPayload), p_reason: 'A06 acceptance' };
  const pub = await rpc('cms_publish', publishArgs, owner);
  const pubAfter = await rpc('cms_public_config');
  if (pub.ok && pub.body.revision === baseRevision + 1
      && pubAfter.body?.config?.home?.cta === testPayload.home.cta)
    pass('A06-3', 'published revision=' + pub.body.revision + ' public cta updated');
  else fail('A06-3', 'publish=' + pub.status + ' ' + msg(pub));

  // A06-4 idempotent resend, same requestId
  const again = await rpc('cms_publish', publishArgs, owner);
  if (again.ok && again.body?.idempotent === true && again.body.revision === baseRevision + 1)
    pass('A06-4', 'same requestId idempotent, revision unchanged');
  else fail('A06-4', 'resend=' + again.status + ' ' + JSON.stringify(again.body));

  // A06-6 restore previous release -> new revision, old content
  if (baselineRelease) {
    const restore = await rpc('cms_restore', { p_release_id: baselineRelease.id, p_reason: 'A06 restore' }, owner);
    const pubRestored = await rpc('cms_public_config');
    if (restore.ok && restore.body.revision === baseRevision + 2
        && pubRestored.body?.config?.home?.cta === startCta)
      pass('A06-6', 'restored release ' + baselineRelease.id + ' as revision=' + restore.body.revision);
    else fail('A06-6', 'restore=' + restore.status + ' ' + msg(restore));
  } else notRun('A06-6', 'no baseline release found in history');

  // A06-7 / A07-2 anon negative tests
  const anonPreview = await rpc('cms_preview');
  const anonSave = await rpc('cms_save_draft', { p_payload: testPayload, p_base_revision: 0 });
  const anonAdmin = await rpc('cms_admin_state');
  if (!anonPreview.ok && !anonSave.ok && !anonAdmin.ok)
    pass('A06-7a/A07-2a', 'anon admin/preview/save rejected (' +
      [anonAdmin.status, anonPreview.status, anonSave.status].join('/') + ')');
  else fail('A06-7a/A07-2a', 'anon not fully rejected: ' +
    [anonAdmin.status, anonPreview.status, anonSave.status].join('/'));

  // Non-owner negative tests (optional account)
  const nonEmail = process.env.CAT_CMS_NONOWNER_EMAIL;
  const nonPassword = process.env.CAT_CMS_NONOWNER_PASSWORD;
  if (nonEmail && nonPassword) {
    try {
      const nonOwner = await signIn(nonEmail, nonPassword);
      const nAdmin = await rpc('cms_admin_state', {}, nonOwner);
      const nPreview = await rpc('cms_preview', {}, nonOwner);
      const nSave = await rpc('cms_save_draft', { p_payload: testPayload, p_base_revision: 0 }, nonOwner);
      if (!nAdmin.ok && !nPreview.ok && !nSave.ok)
        pass('A06-7b/A07-2b', 'non-owner rejected (' + [nAdmin.status, nPreview.status, nSave.status].join('/') + ')');
      else fail('A06-7b/A07-2b', 'non-owner not fully rejected');
    } catch (e) { fail('A06-7b/A07-2b', String(e.message || e)); }
  } else notRun('A06-7b/A07-2b', 'set CAT_CMS_NONOWNER_EMAIL/PASSWORD to run');

  // A06-8 invalid token rejected; real expiry/logout needs browser session.
  const bad = await rpc('cms_admin_state', {}, 'invalid-token');
  if (!bad.ok) pass('A06-8a', 'invalid token rejected (' + bad.status + ')');
  else fail('A06-8a', 'invalid token accepted');
  notRun('A06-8b', 'logout/token-expiry in browser session');
  notRun('A07-3', 'preview no-store/noindex headers need page wiring');
  notRun('A07-4', 'desktop/mobile preview layout needs page wiring + device');

  // Cleanup: leave no draft behind.
  await rpc('cms_discard_draft', {}, owner).catch(() => {});
  finish();
}

function finish() {
  const counts = { PASS: 0, FAIL: 0, NOT_RUN: 0 };
  for (const r of results) counts[r.status]++;
  console.log('---');
  console.log(`PASS=${counts.PASS} FAIL=${counts.FAIL} NOT_RUN=${counts.NOT_RUN}`);
  console.log(counts.FAIL ? 'RESULT: FAIL — paste this output back (no passwords/keys).'
                           : 'RESULT: no FAIL. NOT_RUN items remain NOT_RUN, not PASS.');
  process.exit(counts.FAIL ? 1 : 0);
}

main().catch(e => { console.error('ERROR: ' + String(e.message || e)); process.exit(1); });

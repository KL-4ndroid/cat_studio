// CAT-CMS formal (production) server path. Prepared 2026-12-25, NOT yet
// enabled: everything stays on safe defaults until Owner applies the formal
// DB bundle AND sets CAT_CMS_ENABLED=1 AND deploys. No payment interaction.
//
// Security model (mirrors api/studio.js):
// - Browser never sees Supabase URL/keys; all calls go through this server
//   layer using existing SUPABASE_URL / SUPABASE_ANON_KEY env.
// - Public config: anon RPC cms_public_config (active release only).
// - Admin actions: Bearer token from the existing formal studio login,
//   verified via /auth/v1/user + studio_members (owner only, staff denied),
//   then RPCs run with the user's own token so auth.uid() and the DB-side
//   assert_owner() remain a second gate. Service-role key is never used here.
import { CMS_DEFAULTS, validateCms, checksum } from './cat-cms-core.mjs';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const fail = (status, error) => { throw Object.assign(new Error(error), { status }); };

export function cmsEnv(env = process.env) {
  const url = String(env.SUPABASE_URL || '').replace(/\/$/, '');
  const anon = env.SUPABASE_ANON_KEY || '';
  const service = env.SUPABASE_SERVICE_ROLE_KEY || '';
  const enabled = env.CAT_CMS_ENABLED === '1'
    && /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url) && anon.length >= 20;
  return { enabled, url, anon, service };
}

async function rpc(c, name, args, { token, fetchFn }) {
  const r = await fetchFn(c.url + '/rest/v1/rpc/' + name, {
    method: 'POST',
    headers: {
      apikey: c.anon, 'Content-Type': 'application/json',
      Authorization: 'Bearer ' + (token || c.anon),
    },
    body: JSON.stringify(args || {}),
    signal: AbortSignal.timeout(8000),
  });
  const body = await r.json().catch(() => null);
  if (!r.ok) fail(r.status === 401 || r.status === 403 ? 403 : 502,
    'cms_rpc_' + name + ':' + (body?.message || r.status));
  return body;
}

// GET /api/config — public, cacheable, never breaks the homepage:
// disabled / DB not applied / invalid payload all fall back to defaults.
export function makeConfigHandler({ env = process.env, fetchFn = fetch } = {}) {
  return async function handler(req, res) {
    if (req.method && req.method !== 'GET' && req.method !== 'HEAD') {
      res.setHeader('Allow', 'GET, HEAD');
      return res.status(405).json({ error: 'method_not_allowed' });
    }
    const c = cmsEnv(env);
    let revision = 0, config = CMS_DEFAULTS, source = 'fallback';
    if (c.enabled) {
      try {
        const body = await rpc(c, 'cms_public_config', {}, { fetchFn });
        if (body?.config && validateCms(body.config).ok) {
          revision = Number(body.revision) || 0; config = body.config; source = 'formal';
        }
      } catch { /* DB not applied yet etc: keep built-in copy */ }
    }
    const etag = '"' + checksum(config) + '-r' + revision + '"';
    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('ETag', etag);
    if (req.headers?.['if-none-match'] === etag) return res.status(304).end();
    return res.status(200).json({ revision, config, source, cmsEnabled: c.enabled });
  };
}

const ACTIONS = {
  'admin-state': (c, b, t, f) => rpc(c, 'cms_admin_state', {}, { token: t, fetchFn: f }),
  'preview': (c, b, t, f) => rpc(c, 'cms_preview', {}, { token: t, fetchFn: f }),
  'discard-draft': (c, b, t, f) => rpc(c, 'cms_discard_draft', {}, { token: t, fetchFn: f }),
  'save-draft': (c, b, t, f) => {
    const v = validateCms(b?.payload); if (!v.ok) fail(400, v.error);
    if (!Number.isInteger(b.baseRevision) || b.baseRevision < 0) fail(400, 'base_revision');
    return rpc(c, 'cms_save_draft',
      { p_payload: b.payload, p_base_revision: b.baseRevision }, { token: t, fetchFn: f });
  },
  'publish': (c, b, t, f) => {
    const v = validateCms(b?.payload); if (!v.ok) fail(400, v.error);
    if (typeof b.requestId !== 'string' || !b.requestId || b.requestId.length > 128)
      fail(400, 'request_id');
    const reason = b.reason == null ? null : String(b.reason).slice(0, 200);
    return rpc(c, 'cms_publish',
      { p_request_id: b.requestId, p_checksum: checksum(b.payload), p_reason: reason },
      { token: t, fetchFn: f });
  },
  'restore': (c, b, t, f) => {
    if (!Number.isInteger(b?.releaseId) || b.releaseId < 1) fail(400, 'release_id');
    const reason = b.reason == null ? null : String(b.reason).slice(0, 200);
    return rpc(c, 'cms_restore', { p_release_id: b.releaseId, p_reason: reason },
      { token: t, fetchFn: f });
  },
};

// POST /api/cms?action=... — owner-only, reuses formal studio login token.
export function makeCmsHandler({ env = process.env, fetchFn = fetch } = {}) {
  return async function handler(req, res) {
    try {
      const c = cmsEnv(env);
      if (!c.enabled) fail(503, 'cms_not_enabled');
      if (req.method !== 'POST') fail(405, 'method_not_allowed');
      const action = req.query?.action;
      if (!ACTIONS[action]) fail(404, 'unknown_action');
      const token = String(req.headers?.authorization || '').match(/^Bearer ([A-Za-z0-9._-]+)$/)?.[1];
      if (!token) fail(401, 'not_signed_in');
      const uRes = await fetchFn(c.url + '/auth/v1/user', {
        headers: { apikey: c.anon, Authorization: 'Bearer ' + token },
        signal: AbortSignal.timeout(8000),
      });
      const user = await uRes.json().catch(() => null);
      if (!uRes.ok || !UUID.test(user?.id || '')) fail(401, 'session_invalid');
      if (!c.service || c.service === c.anon) fail(503, 'cms_not_configured');
      const mRes = await fetchFn(
        c.url + '/rest/v1/studio_members?user_id=eq.' + user.id + '&select=role,active',
        { headers: { apikey: c.service, Authorization: 'Bearer ' + c.service },
          signal: AbortSignal.timeout(8000) });
      const members = await mRes.json().catch(() => null);
      if (!members?.[0]?.active || members[0].role !== 'owner') fail(403, 'owner_only');
      let body = req.body;
      if (typeof body === 'string') { try { body = JSON.parse(body); } catch { fail(400, 'bad_json'); } }
      const result = await ACTIONS[action](c, body || {}, token, fetchFn);
      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).json(result);
    } catch (e) {
      return res.status(e.status || 500).json({ error: e.message || 'cms_failed' });
    }
  };
}

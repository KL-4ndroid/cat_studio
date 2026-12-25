// CAT-CMS A06/A07 local wiring candidate.
// LOCAL Supabase only: refuses any non-loopback / non-private-LAN URL so
// this can never be pointed at the formal project by accident (formal
// domains and public IPs are rejected). Private LAN (RFC1918) is allowed
// so a phone on the same Wi-Fi can reach the PC's local stack for device
// acceptance. No keys are stored here; caller supplies the local
// publishable key + user access token at runtime.
import { validateCms, checksum, CMS_DEFAULTS } from './cat-cms-core.mjs?v=5.37';

// Loopback + RFC1918 private LAN + mDNS *.local only. Strict dotted-quad
// parsing (no leading zeros) so lookalike hosts cannot slip through.
export function isLocalDevHost(hostname) {
  const h = String(hostname ?? '').toLowerCase().replace(/\.$/, '');
  if (h === 'localhost' || h === '::1' || h === '[::1]') return true;
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)*\.local$/.test(h)) return true;
  const m = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return false;
  const o = m.slice(1).map(Number);
  if (o.some((n, i) => n > 255 || String(n) !== m[i + 1])) return false;
  if (o[0] === 127 || o[0] === 10) return true;              // loopback /8, private /8
  if (o[0] === 172 && o[1] >= 16 && o[1] <= 31) return true; // private /12
  if (o[0] === 192 && o[1] === 168) return true;             // private /16
  return false;
}

// Supabase local stack lives on the same machine serving the page: on the
// PC that is 127.0.0.1, on a phone it is the PC's LAN IP (127.0.0.1 on the
// phone would be the phone itself). Derive it from the page hostname.
export function localSupabaseUrl(hostname) {
  const h = String(hostname ?? '').toLowerCase();
  if (!isLocalDevHost(h)) throw Error('not_local');
  const host = (h === 'localhost' || h === '::1' || h === '[::1]' || h.startsWith('127.'))
    ? '127.0.0.1' : h;
  return 'http://' + host + ':54321';
}

export function assertLocalUrl(url) {
  let u;
  try { u = new URL(url); } catch { throw Error('invalid_url'); }
  if (!isLocalDevHost(u.hostname)) throw Error('not_local');
  if (u.protocol !== 'http:') throw Error('not_local_http');
  return u.origin;
}

export function createLocalCmsClient({ url, publishableKey, fetchFn = fetch, getAccessToken = () => null }) {
  const origin = assertLocalUrl(url);
  if (!publishableKey || typeof publishableKey !== 'string') throw Error('publishable_key_required');
  async function rpc(name, args = {}, { auth = false } = {}) {
    const headers = { apikey: publishableKey, 'Content-Type': 'application/json' };
    if (auth) {
      const token = await getAccessToken();
      if (!token) throw Error('not_signed_in');
      headers.Authorization = 'Bearer ' + token;
    }
    // Timeout: on a phone the LAN Supabase port may be firewalled and a
    // dropped SYN would otherwise hang fetch for minutes, which used to
    // block CMS panel creation (panel was built after this await).
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctl ? setTimeout(() => ctl.abort(), 4000) : null;
    let res;
    try {
      res = await fetchFn(origin + '/rest/v1/rpc/' + name, {
        method: 'POST', headers, body: JSON.stringify(args),
        ...(ctl ? { signal: ctl.signal } : {}),
      });
    } finally { if (timer) clearTimeout(timer); }
    const body = await res.json().catch(() => null);
    if (!res.ok) throw Error('rpc_' + name + ':' + res.status + ':' + (body?.message ?? ''));
    return body;
  }
  return {
    // Public: active config or safe defaults (draft never leaks here).
    async publicConfig() {
      const body = await rpc('cms_public_config');
      if (!body?.config || !validateCms(body.config).ok)
        return { revision: 0, config: structuredClone(CMS_DEFAULTS), source: 'fallback' };
      return { revision: body.revision, config: body.config, source: 'local' };
    },
    adminState: () => rpc('cms_admin_state', {}, { auth: true }),
    preview: () => rpc('cms_preview', {}, { auth: true }), // A07 owner-only
    async saveDraft(payload, baseRevision) {
      const v = validateCms(payload); if (!v.ok) throw Error(v.error);
      return rpc('cms_save_draft', { p_payload: payload, p_base_revision: baseRevision }, { auth: true });
    },
    discardDraft: () => rpc('cms_discard_draft', {}, { auth: true }),
    async publishDraft(payload, requestId, reason = null) {
      const v = validateCms(payload); if (!v.ok) throw Error(v.error);
      return rpc('cms_publish',
        { p_request_id: requestId, p_checksum: checksum(payload), p_reason: reason }, { auth: true });
    },
    restore: (releaseId, reason = null) =>
      rpc('cms_restore', { p_release_id: releaseId, p_reason: reason }, { auth: true }),
  };
}

import { CMS_DEFAULTS, checksum } from '../cat-cms-core.mjs';
// A-scope candidate: safe defaults only until local DB wiring is verified.
// No formal DB access, no writes, no PAY interaction.
export default function handler(req, res) {
  if (req.method && req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    return res.status(405).json({ error: 'method_not_allowed' });
  }
  const etag = '"' + checksum(CMS_DEFAULTS) + '-r0"';
  res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('ETag', etag);
  if (req.headers?.['if-none-match'] === etag) return res.status(304).end();
  return res.status(200).json({ revision: 0, config: CMS_DEFAULTS });
}

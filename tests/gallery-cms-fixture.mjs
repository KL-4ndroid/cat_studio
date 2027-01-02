import assert from 'node:assert/strict';
import { CMS_DEFAULTS } from '../cat-cms-core.mjs';

// The static CI server has no local CMS. Only emulate its public, anonymous read.
export async function mockGalleryCms(page) {
  await page.route('http://127.0.0.1:54321/rest/v1/rpc/cms_public_config', async route => {
    const request = route.request();
    const headers = {
      'access-control-allow-origin': 'http://127.0.0.1:8765',
      'access-control-allow-methods': 'POST',
      'access-control-allow-headers': 'apikey, content-type',
    };
    if (request.method() === 'OPTIONS') return route.fulfill({status:204, headers});
    assert.equal(request.method(), 'POST');
    assert.equal(await request.headerValue('authorization'), null);
    assert.deepEqual(request.postDataJSON(), {});
    return route.fulfill({headers, json:{config:CMS_DEFAULTS, revision:1}});
  });
}

// Read-only production checks. Never submit or log in; no keys, credentials or customer data.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
const origin='https://catstudio-ivory.vercel.app',hash=b=>createHash('sha256').update(b).digest('hex');
const get=path=>fetch(origin+path,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(12000)});
const expected=hash(await fs.readFile('studio.html'));let verified=false;
for(let i=0;i<15;i++){try{const r=await get('/studio.html?physical=mvp');if(r.ok&&hash(Buffer.from(await r.arrayBuffer()))===expected){verified=true;break}}catch{}if(i<14)await new Promise(r=>setTimeout(r,6000))}
assert(verified,'deployed studio source does not match checkout');
const plain=await get('/studio.html');assert.equal(plain.status,200);const plainText=await plain.text();assert.equal(hash(Buffer.from(plainText)),expected);assert.match(plainText,/id="studioCalibrationEntry"/);assert.match(plainText,/href="\/studio.html\?physical=mvp"/);for(const name of ['cat-studio-physical-v1.js','cat-studio-physical-editor-v1.js']){const js=await get('/'+name+'?v=cal-1.3.0');assert.equal(js.status,200);assert.equal(hash(Buffer.from(await js.arrayBuffer())),hash(await fs.readFile(name)));}console.log('PASS deployed normal STUDIO calibration entry and versioned controller/editor match checkout');
const manifest=JSON.parse(await fs.readFile('inspiration-assets/manifest.json','utf8'));assert.equal(manifest.photos.length,19);
await Promise.all(manifest.photos.map(async p=>{assert.match(p.file,/^cat-\d{2}\.png$/);const r=await get('/inspiration-assets/'+p.file);assert.equal(r.status,200);const b=Buffer.from(await r.arrayBuffer());assert.equal(b.length,p.bytes);assert.equal(hash(b),p.sha256)}));
console.log('PASS all 19 actual deployed photo assets match immutable manifest');
const runtime=await get('/api/studio?action=calibration-runtime');assert.equal(runtime.status,200,'deployed calibration import must actually execute');assert.deepEqual(await runtime.json(),{ready:true});console.log('PASS actual Vercel calibration module and manifest load');
const denied=await get('/api/studio?action=physical-list');assert([401,403].includes(denied.status),'unauthenticated cloud catalog must be denied');const body=await denied.json();assert(!('works' in body));console.log('PASS unauthenticated calibration catalog rejected');
const palette=await get('/api/studio?action=palette');assert.equal(palette.status,200);const p=await palette.json();assert(p.version&&Array.isArray(p.palette)&&p.palette.length>0);console.log('PASS published customer palette remains available');
const publicFeed=await get('/api/studio?action=calibrated-inspiration');assert.equal(publicFeed.status,200);const feed=await publicFeed.json();assert(Array.isArray(feed.items)&&feed.items.length<=19);assert.equal(feed.paletteVersion,p.version,'production publication flag and live RPC must be active');for(const item of feed.items){assert.deepEqual(Object.keys(item).sort(),['displayHex','id','revision','state']);assert(/^(0[1-9]|1[0-9])$/.test(item.id));}const adminDenied=await get('/api/studio?action=physical-publication-status');assert([401,403].includes(adminDenied.status));console.log('PASS publication public projection and anonymous admin denial; public items='+feed.items.length);

assert.match(plainText,/id="paletteAdjust"/);for(const name of ['cat-studio-palette-adjust-v1.js','cat-palette-reference-v1.mjs']){const res=await get('/'+name);assert.equal(res.status,200);assert.equal(hash(Buffer.from(await res.arrayBuffer())),hash(await fs.readFile(name)));}const palDenied=await get('/api/studio?action=palette-adjust-config');assert([401,403].includes(palDenied.status));console.log('PASS manual color adjustment deployed assets and unauthenticated denial');

const manageDenied=await get('/api/studio?action=palette-manage-publish');assert([401,403].includes(manageDenied.status));assert.match(plainText,/id="paletteAdjustAdd"/);assert.match(plainText,/id="paletteAdjustToggle"/);assert.match(plainText,/id="paletteAdjustRemove"/);console.log('PASS deployed palette management controls and owner gate');

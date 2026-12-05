import test from 'node:test';import assert from 'node:assert/strict';import {appendRevision,FORMAT,VERSION} from '../cat-physical-catalog.mjs';import {original,regions} from '../cat-calibration-core.mjs';import {normalizeGeometry} from '../cat-calibration-renderer.mjs';import {rebuildSnapshot,initialDraft,buildDraft,assertDraftSize,APPEND_REQUEST_BYTES,CALIBRATION_JSONB_BYTES} from '../cat-studio-physical-snapshot.mjs';import {newPattern} from '../cat-calibration-core.mjs';
const work={id:'00000000-0000-0000-0000-000000000020',display_no:20,legacy_id:null,name:'fixture',normalized_sha:'a'.repeat(64)},item={id:'20',name:work.name,recipe:[]},palette=[{id:'cream',name:'奶油白',hex:'#F3E9DA',enabled:true}],rows=regions(item,original(item,palette),palette);rows[0].displayHex='#123456';
const version='00000000-0000-0000-0000-000000000010',r=appendRevision({format:FORMAT,version:VERSION,works:[{...item,originalName:item.name,photo:{sha256:work.normalized_sha},revisions:[]}]},'20',{photoSha:work.normalized_sha,paletteVersion:version,palette,geometry:normalizeGeometry({}),rows},new Date().toISOString()).works[0].revisions[0];
const rev={work_id:work.id,revision:1,palette_version:version,photo_sha:work.normalized_sha,calibration:{schema:1,rows:r.rows,palette:r.palette,geometry:r.geometry,originalDesign:r.originalDesign,productionDesign:r.productionDesign}};
test('immutable historical snapshot renders distinct display and physical pigment, with no mutation',()=>{const before=structuredClone(rev),v=rebuildSnapshot(work,rev);assert(v.displaySvg.includes('#123456'));assert(v.productionSvg.includes('#F3E9DA'));assert(!v.productionSvg.includes('#123456'));assert.deepEqual(rev,before)});
test('snapshot rejects changed photo, invalid pigment, geometry drift and forged production design',()=>{for(const change of [d=>delete d.work_id,d=>d.work_id='00000000-0000-0000-0000-000000000021',d=>d.photo_sha='b'.repeat(64),d=>d.calibration.rows[0].pigmentId='fake',d=>d.calibration.geometry.top.x=999,d=>d.calibration.productionDesign.cols=['fake','fake','fake']]){const d=structuredClone(rev);change(d);assert.throws(()=>rebuildSnapshot(work,d))}});
test('append request UTF-8 boundary is inclusive, multibyte names counted in bytes',()=>{
 const make=n=>({data:'x'.repeat(n)}), overhead=Buffer.byteLength(JSON.stringify(make(0)));
 assert.doesNotThrow(()=>assertDraftSize(make(APPEND_REQUEST_BYTES-overhead),{}));
 assert.throws(()=>assertDraftSize(make(APPEND_REQUEST_BYTES-overhead+1),{}),/950 KB/);
 const multibyte={data:'貓'.repeat(Math.ceil(APPEND_REQUEST_BYTES/3))};assert(multibyte.data.length<APPEND_REQUEST_BYTES);assert.throws(()=>assertDraftSize(multibyte,{}),/950 KB/);
});
test('calibration jsonb estimate boundary and numeric exponent guard',()=>{
 const make=n=>({data:'x'.repeat(n)}), overhead=Buffer.byteLength(JSON.stringify(make(0)))+1;
 assert.doesNotThrow(()=>assertDraftSize({},make(CALIBRATION_JSONB_BYTES-overhead)));
 assert.throws(()=>assertDraftSize({},make(CALIBRATION_JSONB_BYTES-overhead+1)),/資料庫容量/);
 assert.throws(()=>assertDraftSize({}, {data:'x'.repeat(CALIBRATION_JSONB_BYTES-100),n:1e-300}),/資料庫容量/);
});
test('valid large drafts rejected at appropriate save boundary, rows remain immutable',()=>{
 const base=initialDraft(work,{version,palette,geometry:normalizeGeometry({})}),points=Array.from({length:8192},()=>[123.45,123.45]);
 for(const [n,reason] of [[6,/資料庫容量/],[8,/950 KB/]]){
  const rows=[...base.rows,...Array.from({length:n},(_,i)=>newPattern('brush',points,6,palette[0],'容量測試 '+i))];
  const v=buildDraft(work,{...base,rows}),body={workId:work.id,requestId:version,expected:0,parent:null,paletteVersion:version,photoSha:work.normalized_sha,rows:v.rows},calibration={schema:1,rows:v.rows,palette:v.palette,geometry:v.geometry,originalDesign:v.originalDesign,productionDesign:v.productionDesign};
  const before=JSON.stringify(v.rows);assert.throws(()=>assertDraftSize(body,calibration),reason);assert.equal(JSON.stringify(v.rows),before);
 }
});

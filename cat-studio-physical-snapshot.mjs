// Rebuild only validated, immutable historical snapshots using the existing calibration model.
import {appendRevision,FORMAT,VERSION} from './cat-physical-catalog.mjs';
import {inspirationCatalog} from './cat-inspiration-v1.mjs';
import {preview,original,regions} from './cat-calibration-core.mjs';
import {renderCalibration} from './cat-calibration-renderer.mjs';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const canonical=v=>JSON.stringify(v,(_,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x);
export function rebuildSnapshot(work,revision){
 const c=revision?.calibration;
 if(!work||!UUID.test(work.id)||revision?.work_id!==work.id||!UUID.test(revision?.palette_version||'')||revision.photo_sha!==work.normalized_sha||!Number.isInteger(revision.revision)||revision.revision<1||revision.revision>50||c?.schema!==1||!c.geometry||!Array.isArray(c.rows)||c.rows.length>121||!Array.isArray(c.palette)||c.palette.length>100)throw Error('校正版本識別或結構不符');
 const legacy=work.legacy_id?inspirationCatalog.find(x=>x.id===work.legacy_id):null;
 if(work.legacy_id&&!legacy||!legacy&&(!Number.isInteger(work.display_no)||work.display_no<20))throw Error('作品編號不符');
 const id=legacy?.id??String(work.display_no),name=legacy?.name??work.name;
 const model={format:FORMAT,version:VERSION,works:[{id,name,originalName:name,recipe:legacy?.recipe??[],photo:{sha256:work.normalized_sha},revisions:[]}]};
 const rebuilt=appendRevision(model,id,{photoSha:work.normalized_sha,paletteVersion:revision.palette_version,palette:c.palette,geometry:c.geometry,rows:c.rows,sourceApproved:false},new Date().toISOString()).works[0].revisions[0];
 for(const key of ['rows','palette','geometry','originalDesign','productionDesign'])if(canonical(rebuilt[key])!==canonical(c[key]))throw Error('歷史版本內容與重建結果不符');
 const display=preview(rebuilt.originalDesign,rebuilt.palette,rebuilt.rows,true);
 return {rows:rebuilt.rows,palette:rebuilt.palette,geometry:rebuilt.geometry,originalDesign:rebuilt.originalDesign,paletteVersion:revision.palette_version,displaySvg:renderCalibration(display.state,display.palette,rebuilt.geometry,false),productionSvg:renderCalibration(rebuilt.productionDesign,rebuilt.palette,rebuilt.geometry,false)};
}

// Create a draft from a verified historical snapshot or an explicitly selected published palette.
export function initialDraft(work,config){
 if(!UUID.test(config?.version||'')||!Array.isArray(config.palette)||!config.geometry)throw Error('尚無有效的發布色票與版型');
 const legacy=work.legacy_id?inspirationCatalog.find(x=>x.id===work.legacy_id):null;
 if(work.legacy_id&&!legacy)throw Error('原始作品識別不符');
 const item={id:legacy?.id??String(work.display_no),name:legacy?.name??work.name,recipe:legacy?.recipe??[]};
 const palette=config.palette,st=original(item,palette);
 return buildDraft(work,{paletteVersion:config.version,palette,geometry:config.geometry,rows:regions(item,st,palette)});
}
export function buildDraft(work,input){
 if(!UUID.test(input.paletteVersion||''))throw Error('色票版本不符');
 const legacy=work.legacy_id?inspirationCatalog.find(x=>x.id===work.legacy_id):null;
 if(work.legacy_id&&!legacy)throw Error('原始作品識別不符');
 const id=legacy?.id??String(work.display_no),name=legacy?.name??work.name;
 const model={format:FORMAT,version:VERSION,works:[{id,name,originalName:name,recipe:legacy?.recipe??[],photo:{sha256:work.normalized_sha},revisions:[]}]};
 const r=appendRevision(model,id,{photoSha:work.normalized_sha,paletteVersion:input.paletteVersion,palette:input.palette,geometry:input.geometry,rows:input.rows,sourceApproved:false},new Date().toISOString()).works[0].revisions[0];
 const d=preview(r.originalDesign,r.palette,r.rows,true);
 return {rows:r.rows,palette:r.palette,geometry:r.geometry,originalDesign:r.originalDesign,productionDesign:r.productionDesign,paletteVersion:input.paletteVersion,displaySvg:renderCalibration(d.state,d.palette,r.geometry,false),productionSvg:renderCalibration(r.productionDesign,r.palette,r.geometry,false)};
}

// Client preflight: check UTF-8 request bytes and a conservative estimate of
// PostgreSQL jsonb text bytes. Server limits remain authoritative.
export const APPEND_REQUEST_BYTES=950000, CALIBRATION_JSONB_BYTES=1500000;
export function assertDraftSize(body,calibration){
 const bytes=v=>new TextEncoder().encode(v).length;
 if(bytes(JSON.stringify(body))>APPEND_REQUEST_BYTES)throw Error('草稿超過送出容量上限（950 KB），請減少花紋或控制點；草稿已保留。');
 const json=JSON.stringify(calibration);
 // jsonb text normally inserts spaces after separators; exponent notation can expand.
 // Count separator characters conservatively (including those inside strings).
 const extra=(json.match(/[:,]/g)||[]).length;
 const exponentExtra=(json.match(/-?\d+(?:\.\d+)?e[+-]\d+/gi)||[]).reduce((n,s)=>n+Math.max(0,Math.abs(Number(s.split(/e/i)[1]))+s.length+2),0);
 if(bytes(json)+extra+exponentExtra>CALIBRATION_JSONB_BYTES)throw Error('重建版本可能超過資料庫容量上限，請減少花紋；草稿已保留。');
}

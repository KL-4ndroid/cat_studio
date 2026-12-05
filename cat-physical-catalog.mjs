// V1.3a: isolated physical-work catalog model, no I/O or publishing side effects.
import {inspirationCatalog} from './cat-inspiration-v1.mjs';
import {original,regions,validRows,preview,HEX} from './cat-calibration-core.mjs';
import {normalizeGeometry} from './cat-calibration-renderer.mjs';
export const FORMAT='CAT-LAB-PHYSICAL-CATALOG',VERSION=1,MAX_WORKS=500,MAX_REVISIONS=50;
const copy=structuredClone, fail=m=>{throw Error(m)}, plain=o=>!!o&&typeof o==='object'&&!Array.isArray(o)&&[Object.prototype,null].includes(Object.getPrototypeOf(o));
const idOK=id=>typeof id==='string'&&/^(0[1-9]|[1-9][0-9]{1,5})$/.test(id);
const shaOK=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const nameOK=s=>typeof s==='string'&&s.trim().length>0&&s.length<=60;
const stamp=t=>{if(typeof t!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(t)||!Number.isFinite(Date.parse(t))||new Date(t).toISOString()!==t)fail('invalid timestamp');return t};
const versionOK=v=>(typeof v==='string'&&v.length>0&&v.length<=200)||(typeof v==='number'&&Number.isSafeInteger(v)&&v>0);
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function photoFor(id,p){if(!idOK(id)||!plain(p)||p.id!==id||p.file!=='cat-'+id+'.png'||!shaOK(p.sha256)||!Number.isSafeInteger(p.bytes)||p.bytes<1||p.bytes>2000000||p.width!==256||p.height!==280)fail('invalid photo metadata: '+id);return {id,file:p.file,sha256:p.sha256,bytes:p.bytes,width:p.width,height:p.height}}
function paletteFor(input){if(!Array.isArray(input)||!input.length||input.length>100)fail('invalid palette');const ids=new Set();return input.map(p=>{if(!plain(p)||typeof p.id!=='string'||!/^[A-Za-z0-9_-]{1,48}$/.test(p.id)||ids.has(p.id)||!nameOK(p.name)||typeof p.hex!=='string'||!HEX.test(p.hex)||p.enabled===false||(p.enabled!==undefined&&p.enabled!==true))fail('invalid enabled pigment');ids.add(p.id);return {id:p.id,name:p.name,hex:p.hex.toUpperCase(),enabled:true}})}
function work(id,name,photo,recipe,legacy){return {id,name,originalName:name,photo:photoFor(id,photo),recipe:copy(recipe),visibility:legacy?'legacy-approximate':'internal',revisions:[],publishedRevision:null}}
export function seedCatalog(manifest){if(!plain(manifest)||manifest.version!==1||!Array.isArray(manifest.photos)||manifest.photos.length!==inspirationCatalog.length)fail('invalid legacy manifest');const works=inspirationCatalog.map((c,i)=>work(c.id,c.name,manifest.photos[i],c.recipe,true));if(new Set(works.map(w=>w.photo.sha256)).size!==works.length)fail('duplicate photo hash');return {format:FORMAT,version:VERSION,works}}
function locate(c,id){if(c?.format!==FORMAT||c.version!==VERSION||!Array.isArray(c.works))fail('invalid catalog');const w=c.works.find(w=>w.id===id);if(!w)fail('unknown work '+id);return w}
export function registerWork(c,{id,name,photo}){if(!idOK(id)||Number(id)<20||!nameOK(name)||c.works.length>=MAX_WORKS||c.works.some(w=>w.id===id||w.photo.sha256===photo?.sha256))fail('invalid or duplicate work');const next=copy(c);next.works.push(work(id,name.trim(),photo,[],false));return next}
export function renameWork(c,id,name){if(!nameOK(name))fail('invalid name');locate(c,id);const next=copy(c);locate(next,id).name=name.trim();return next}
function cleanRows(rows,base,palette){
 if(!validRows(rows,base,palette))fail('invalid calibration rows');
 // Explicit field projection: no unknown fields or temporary rendering IDs in production pigment data.
 return rows.map(r=>{if(typeof r.originalId!=='string'||!palette.some(p=>p.id===r.originalId)||typeof r.displayHex!=='string'||r.sampleHex!==null&&typeof r.sampleHex!=='string')fail('invalid row identity');const out={label:r.label,originalId:r.originalId,pigmentId:r.pigmentId,displayHex:r.displayHex.toUpperCase(),sampleHex:r.sampleHex===null?null:r.sampleHex.toUpperCase()};for(const k of ['deleted','tool','points','width'])if(r[k]!==undefined)out[k]=copy(r[k]);return out});
}
function revisionData(w,input){
 if(!plain(input)||input.photoSha!==w.photo.sha256||!versionOK(input.paletteVersion))fail('photo or palette version mismatch');
 const palette=paletteFor(input.palette),item={id:w.id,name:w.originalName,recipe:w.recipe},st=original(item,palette),base=regions(item,st,palette),rows=cleanRows(input.rows,base,palette);
 // Old V1/V2 backups do not contain geometry. Preserve that uncertainty rather than invent a snapshot.
 const geometry=input.geometry==null?null:normalizeGeometry(input.geometry);
 // Never silently clamp or fill missing geometry in a historical snapshot.
 if(geometry){const complete=(actual,expected)=>plain(expected)?plain(actual)&&Object.keys(actual).length===Object.keys(expected).length&&Object.keys(expected).every(k=>complete(actual[k],expected[k])):typeof actual==='number'&&Number.isFinite(actual)&&actual===expected;if(!complete(input.geometry,geometry))fail('incomplete or invalid geometry snapshot')}
 return {photoSha:w.photo.sha256,paletteVersion:input.paletteVersion,palette,geometry,rows,originalDesign:st,productionDesign:preview(st,palette,rows,false).state,sourceApproved:input.sourceApproved===true};
}
export function appendRevision(c,id,input,at,{fromRevision=null}={}){
 stamp(at);const w=locate(c,id);if(w.revisions.length>=MAX_REVISIONS)fail('revision limit');if(fromRevision!==null&&!w.revisions.some(r=>r.number===fromRevision))fail('unknown parent revision');const data=revisionData(w,input);const next=copy(c),target=locate(next,id);target.revisions.push({number:target.revisions.length+1,parent:fromRevision??target.revisions.at(-1)?.number??null,createdAt:at,review:null,...data});return next
}
export function importCalibration(c,backup,at){
 stamp(at);if(!plain(backup)||backup.format!=='CAT-LAB-INSPIRATION-CALIBRATION'||![1,2].includes(backup.version)||!versionOK(backup.paletteVersion)||!Array.isArray(backup.records)||backup.records.length<1||backup.records.length>MAX_WORKS)fail('invalid calibration backup');
 const palette=paletteFor(backup.palette),seen=new Set();let next=c;
 for(const record of backup.records){if(!plain(record)||!idOK(record.id)||seen.has(record.id)||typeof record.approved!=='boolean')fail('duplicate or invalid record');seen.add(record.id);const w=locate(next,record.id);if(record.name!==w.originalName)fail('original name mismatch');next=appendRevision(next,w.id,{photoSha:record.photoSha,paletteVersion:backup.paletteVersion,palette,rows:record.rows,geometry:null,sourceApproved:record.approved},at)}
 return next
}
// Local review only. Not authenticated and NOT a public release authorization.
export function reviewRevision(c,id,number,at){stamp(at);const w=locate(c,id),r=w.revisions.at(-1);if(!r||r.number!==number||r.review||!r.geometry||Date.parse(at)<Date.parse(r.createdAt))fail('latest complete draft required');const next=copy(c);locate(next,id).revisions.at(-1).review={kind:'local-confirmed',at};return next}
export function restoreRevision(c,id,number,at){const w=locate(c,id),r=w.revisions.find(r=>r.number===number);if(!r)fail('unknown revision');return appendRevision(c,id,{...r,sourceApproved:false},at,{fromRevision:number})}
export function revisionStatus(w){const r=w.revisions.at(-1);return !r?'uncalibrated':r.review?'locally-confirmed':'draft'}
export function publicReference(w){return {id:w.id,visibility:w.visibility,publishedRevision:w.publishedRevision}}
// Not a storage engine. No publish/export-to-customer method exists in V1.3a.

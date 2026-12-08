// GAL-05b-3b: local-only draft/collection transaction; never touches the public source.
// No production codes, credentials, or extra original-work metadata.
import {parseRemixEnvelope,remixTarget} from './cat-gallery-remix-client.mjs';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const bad=/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u;
const plain=o=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&[Object.prototype,null].includes(Object.getPrototypeOf(o));
const exact=(o,ks)=>plain(o)&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
const text=(v,max)=>typeof v==='string'&&v.trim()===v&&v.length>0&&[...v].length<=max&&!bad.test(v);
const fail=code=>{throw Object.assign(Error(code),{code});};
export const PAIR_KEY='mb-cat-v4-pair',SAVED_KEY='mb-cat-v4-saved',PRIOR_KEY='mb-cat-v43-previous-draft';
export function localRemixMeta(v){
 if(!exact(v,['id','source','render'])||typeof v.id!=='string'||!UUID.test(v.id))return null;
 const s=v.source,r=v.render;
 if(!exact(s,['publicId','revision','title','displayName'])||!text(s.title,40)||!text(s.displayName,24))return null;
 try{remixTarget(s.publicId,s.revision);}catch{return null;}
 if(!exact(r,['renderer','pigment','pearls'])||r.renderer!=='catlab-2d-v1'||!['flat','natural'].includes(r.pigment)||typeof r.pearls!=='boolean')return null;
 return structuredClone(v);
}
export function localCopyId(v){return typeof v==='string'&&UUID.test(v)?v:null;}
export function sameCollectionIdentity(a,b){
 const ai=localRemixMeta(a?.remixMeta)?.id||localCopyId(a?.localCopyId),bi=localRemixMeta(b?.remixMeta)?.id||localCopyId(b?.localCopyId);
 return ai||bi?!!ai&&ai===bi:typeof a?.code==='string'&&a.code.length>0&&a.code===b?.code;
}
export function prepareRemixDraft(envelope,target,id=crypto.randomUUID()){
 const v=parseRemixEnvelope(envelope,target),meta=localRemixMeta({id,source:v.source,render:v.render});
 if(!meta)fail('invalid_local_identity');
 return {...v.design,title:'',remixMeta:meta};
}
// Snapshot the exact strings before the user confirms and before any network operation.
// The previous-draft slot is deliberately never written by this transaction.
export function readRemixStorage(storage){
 try{return {pair:storage.getItem(PAIR_KEY),saved:storage.getItem(SAVED_KEY),prior:storage.getItem(PRIOR_KEY)};}catch{fail('storage_unavailable');}
}
const unchanged=(a,b)=>a.pair===b.pair&&a.saved===b.saved&&a.prior===b.prior;
export function planRemixStorage({snapshot,current,design,validDesign,newId=()=>crypto.randomUUID()}){
 if(!snapshot||typeof validDesign!=='function'||!validDesign(design)||!localRemixMeta(design.remixMeta))fail('invalid_draft');
 let saved;try{saved=snapshot.saved===null?[]:JSON.parse(snapshot.saved);}catch{fail('storage_unavailable');}
 if(!Array.isArray(saved)||saved.length>30||saved.some(d=>!validDesign(d)))fail('storage_unavailable');
 const matches=existing=>existing.code===current.code&&JSON.stringify(existing.left)===JSON.stringify(current.left)&&JSON.stringify(existing.right)===JSON.stringify(current.right)&&JSON.stringify(existing.geometry)===JSON.stringify(current.geometry)&&JSON.stringify(existing.palette)===JSON.stringify(current.palette)&&(existing.title||'')===(current.title||'')&&existing.same===current.same&&JSON.stringify(localRemixMeta(existing.remixMeta)?.source||null)===JSON.stringify(localRemixMeta(current.remixMeta)?.source||null)&&JSON.stringify(localRemixMeta(existing.remixMeta)?.render||null)===JSON.stringify(localRemixMeta(current.remixMeta)?.render||null);
 if(saved.some(x=>localRemixMeta(x.remixMeta)?.id===design.remixMeta.id||localCopyId(x.localCopyId)===design.remixMeta.id)||localRemixMeta(current?.remixMeta)?.id===design.remixMeta.id||localCopyId(current?.localCopyId)===design.remixMeta.id)fail('invalid_local_identity');
 let backupAdded=false;
 if(current!==null){
  if(!validDesign(current))fail('invalid_current_draft');
  if(!saved.some(matches)){
   if(saved.length>=30)fail('collection_full');
   const backup=structuredClone(current);
   // A backup never updates an existing collection even if production code matches.
   const id=newId();if(!localCopyId(id)||saved.some(d=>localCopyId(d.localCopyId)===id||localRemixMeta(d.remixMeta)?.id===id)||id===design.remixMeta.id)fail('invalid_local_identity');
   if(backup.remixMeta){const meta=localRemixMeta(backup.remixMeta);if(!meta)fail('invalid_current_draft');backup.remixMeta={...meta,id};delete backup.localCopyId;}
   else backup.localCopyId=id;
   saved.unshift(backup);backupAdded=true;
  }
 }
 const nextPair={same:design.same,left:structuredClone(design.left),right:structuredClone(design.same?design.left:design.right),active:'left',designGeom:structuredClone(design.geometry),designPalette:design.palette.map(p=>({id:p.id,name:p.name,hex:p.hex.toUpperCase(),code:'',enabled:p.enabled!==false})),draftTitle:design.title||'',remixMeta:localRemixMeta(design.remixMeta)};
 return {snapshot:{...snapshot},saved,nextPair,backupAdded};
}
export function commitRemixStorage(storage,plan){
 if(!unchanged(readRemixStorage(storage),plan.snapshot))fail('draft_changed');
 // Backup first. If the second write fails the old active canvas and its new
 // collection backup remain intact; do not try to rollback by overwriting storage.
 try{
  if(plan.backupAdded)storage.setItem(SAVED_KEY,JSON.stringify(plan.saved));
  if(storage.getItem(PAIR_KEY)!==plan.snapshot.pair||storage.getItem(PRIOR_KEY)!==plan.snapshot.prior||storage.getItem(SAVED_KEY)!==(plan.backupAdded?JSON.stringify(plan.saved):plan.snapshot.saved))fail('draft_changed');
  storage.setItem(PAIR_KEY,JSON.stringify(plan.nextPair));
 }catch(e){if(e?.code==='draft_changed')throw e;fail('storage_unavailable');}
 return {saved:structuredClone(plan.saved),pair:structuredClone(plan.nextPair)};
}

// GAL-01 pure server-side contract. No network, database or production route.
import {createHash,createHmac,timingSafeEqual} from 'node:crypto';
export const LIMITS=Object.freeze({palette:100,opsPerEar:120,pointsPerOp:8192,designBytes:64000000,inlineBytes:950000,title:40,author:24,story:500});
export const CONSENT_VERSION='gallery-consent-v1';
const ID=/^[A-Za-z0-9_-]{1,48}$/;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const HEX=/^#[0-9a-fA-F]{6}$/;
const HASH=/^[0-9a-f]{64}$/;
const ZONES=['leftEar','rightEar','leftForehead','rightForehead','centerForehead','leftCheek','rightCheek','muzzle'];
// Same numeric limits as api/studio.js GEOMETRY_RANGES and index.html geomControls.
const GEOM=Object.freeze({"top.x":[51,89],"top.y":[19,36],"mid.x":[52,89],"mid.y":[36,56],"bottom.x":[52,90],"bottom.y":[52,77],"seamWave":[0,13],"gapWidth":[0,23],"bridgeWidth":[3,24],"leftInner.x":[38,65],"leftInner.y":[49,83],"leftOuter.x":[18,39],"leftOuter.y":[50,86],"rightInner.x":[80,108],"rightInner.y":[49,83],"rightOuter.x":[106,124],"rightOuter.y":[50,86],"leftEarDepth":[30,67],"rightEarDepth":[30,67],"leftCheek.x":[25,54],"leftCheek.y":[73,105],"leftCheek.rx":[0,26],"leftCheek.ry":[0,26],"rightCheek.x":[87,116],"rightCheek.y":[73,105],"rightCheek.rx":[0,26],"rightCheek.ry":[0,26],"muzzle.x":[52,88],"muzzle.y":[64,95],"muzzle.rx":[8,47],"muzzle.ry":[8,38],"softness":[1,9],"stripeY":[26,42],"stripeLength":[4,18],"stripeSpread":[5,16],"stripeWidth":[1,5]});
const fail=(code)=>{throw Object.assign(new Error(code),{code});};
const own=(o,k)=>Object.hasOwn(o,k);
const plain=o=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&[Object.prototype,null].includes(Object.getPrototypeOf(o));
function keys(o,required,optional=[]){if(!plain(o)||required.some(k=>!own(o,k))||Object.keys(o).some(k=>!required.includes(k)&&!optional.includes(k)))fail('invalid_fields');}
const num=(v,a,b)=>typeof v==='number'&&Number.isFinite(v)&&v>=a&&v<=b;
const rawText=(v,max)=>typeof v==='string'&&v.length<=max;
const one=(v,vs)=>vs.includes(v);
function text(v,max,required=false){if(typeof v!=='string'||[...v].length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(v)||required&&!v.trim())fail('invalid_text');return v.trim();}
function geometry(g){const schema={};for(const path of Object.keys(GEOM)){const [a,b]=path.split('.');if(b)(schema[a]??=[]).push(b);else schema[a]=null;}keys(g,Object.keys(schema));for(const [k,fields] of Object.entries(schema))if(fields)keys(g[k],fields);for(const [path,[min,max]] of Object.entries(GEOM)){const v=path.split('.').reduce((o,k)=>o[k],g);if(!num(v,min,max))fail('invalid_geometry');}}
function state(s,ids){keys(s,['mode','cols','zones','join','finish','muzzle','stripe'],['name','unpaintedBase','drawing']);if(!one(s.mode,[1,2,3])||!Array.isArray(s.cols)||s.cols.length!==3||!s.cols.every(v=>ids.has(v))||!one(s.join,['meet','bridge','gap'])||!one(s.finish,['solid','soft'])||!one(s.muzzle,[0,1,2])||!one(s.stripe,[0,1,2])||own(s,'name')&&!rawText(s.name,80)||own(s,'unpaintedBase')&&typeof s.unpaintedBase!=='boolean')fail('invalid_ear');keys(s.zones,ZONES);if(!ZONES.every(k=>one(s.zones[k],[0,1,2])))fail('invalid_zones');const ops=own(s,'drawing')?s.drawing:[];if(!Array.isArray(ops)||ops.length>LIMITS.opsPerEar)fail('invalid_ops');for(const o of ops){keys(o,['tool','color','width','points']);if(!one(o.tool,['brush','shape','erase'])||!ids.has(o.color)||!num(o.width,2,24)||!Array.isArray(o.points)||o.points.length<1||o.points.length>LIMITS.pointsPerOp||!o.points.every(p=>Array.isArray(p)&&p.length===2&&p.every(n=>num(n,-100,240))))fail('invalid_points');}}
export function canonical(v){if(Array.isArray(v))return '['+v.map(canonical).join(',')+']';if(plain(v))return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}';if(v===null||typeof v==='string'||typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v))return JSON.stringify(v);fail('invalid_json');}
export const sha256=v=>createHash('sha256').update(v).digest('hex');
export function validateDesign(d){keys(d,['format','version','revision','same','left','right','geometry','palette']);if(d.format!=='MILUBANBAN-CAT-DESIGN-V4'||d.version!==4||!rawText(d.revision,20)||!d.revision||typeof d.same!=='boolean'||!Array.isArray(d.palette)||d.palette.length<1||d.palette.length>LIMITS.palette)fail('invalid_design');const ids=new Set();for(const p of d.palette){keys(p,['id','name','hex'],['code','enabled']);if(typeof p.id!=='string'||!ID.test(p.id)||ids.has(p.id)||!rawText(p.name,30)||!p.name.trim()||typeof p.hex!=='string'||!HEX.test(p.hex)||own(p,'code')&&!rawText(p.code,40)||own(p,'enabled')&&typeof p.enabled!=='boolean')fail('invalid_palette');ids.add(p.id);}if(!d.palette.some(p=>p.enabled!==false))fail('invalid_palette');geometry(d.geometry);state(d.left,ids);state(d.right,ids);if(d.same&&canonical(d.left)!==canonical(d.right))fail('different_linked_ears');const json=canonical(d);if(Buffer.byteLength(json)>LIMITS.designBytes)fail('design_too_large');return {snapshot:JSON.parse(json),hash:sha256(json),bytes:Buffer.byteLength(json)};}
export function validateSubmission(input){keys(input,['requestId','design','title','consent','render'],['author','story']);if(typeof input.requestId!=='string'||!UUID.test(input.requestId))fail('invalid_request_id');const title=text(input.title,LIMITS.title,true),author=text(own(input,'author')?input.author:'',LIMITS.author),story=text(own(input,'story')?input.story:'',LIMITS.story);keys(input.consent,['version','public'],['remix']);const c=input.consent;if(c.version!==CONSENT_VERSION||c.public!==true||['remix'].some(k=>own(c,k)&&typeof c[k]!=='boolean'))fail('consent_required');keys(input.render,['renderer','pigment','pearls']);if(input.render.renderer!=='catlab-2d-v1'||!one(input.render.pigment,['natural','flat'])||typeof input.render.pearls!=='boolean')fail('invalid_render');const d=validateDesign(input.design);const content={design:d.snapshot,designHash:d.hash,title,author,story,consent:{version:c.version,public:true,remix:c.remix===true},render:{...input.render}};return {requestId:input.requestId,content,contentHash:sha256(canonical(content)),designBytes:d.bytes};}
function validToken(token){return typeof token==='string'&&/^[A-Za-z0-9_-]{43}$/.test(token)&&Buffer.from(token,'base64url').length===32&&Buffer.from(token,'base64url').toString('base64url')===token;}
export function credentialHash(publicId,token,secret){if(typeof publicId!=='string'||!UUID.test(publicId)||!validToken(token)||!Buffer.isBuffer(secret)||secret.length<32)fail('invalid_credential');return createHmac('sha256',secret).update('cat-gallery-management-v1\0'+publicId+'\0'+token).digest('hex');}
export function verifyCredential(publicId,token,secret,stored){try{return typeof stored==='string'&&HASH.test(stored)&&timingSafeEqual(Buffer.from(stored,'hex'),Buffer.from(credentialHash(publicId,token,secret),'hex'));}catch{return false;}}
export function replayDecision(stored,submission,token,secret){if(!stored||stored.requestId!==submission.requestId||!verifyCredential(stored.publicId,token,secret,stored.managementHash))fail('not_found');if(stored.contentHash!==submission.contentHash)fail('request_conflict');return stored.publicId;}
// In-memory transition oracle for later transactional RPC. Roles/actor and time
// must come from verified server context, never from request JSON.
function timestamp(t){if(typeof t!=='string'||!Number.isFinite(Date.parse(t))||new Date(t).toISOString()!==t)fail('invalid_time');return t;}
export function createWork(publicId,submission,now){if(typeof publicId!=='string'||!UUID.test(publicId))fail('invalid_public_id');timestamp(now);return {publicId,seq:1,latest:1,published:null,visibility:'private',blockedThrough:0,featured:false,revisions:[{number:1,content:structuredClone(submission.content),contentHash:submission.contentHash,review:'submitted',createdAt:now}],revoked:{remix:false},publishedAt:null};}
export function transition(work,action,ctx){if(!Number.isSafeInteger(action.expected)||action.expected!==work.seq)fail('stale_revision');const role=ctx.role;if(!one(role,['guest','owner']))fail('forbidden');const next=structuredClone(work),latest=next.revisions.find(r=>r.number===next.latest),now=timestamp(ctx.now);const need=r=>{if(role!==r)fail('forbidden');};const target=()=>{if(action.revision!==next.latest)fail('stale_revision');};switch(action.type){
 case 'revise':need('guest');if(!action.submission?.content||!HASH.test(action.submission.contentHash||''))fail('invalid_submission');next.latest++;next.revisions.push({number:next.latest,content:structuredClone(action.submission.content),contentHash:action.submission.contentHash,review:'submitted',createdAt:now});break;
 case 'approve':case 'reject':need('owner');target();if(latest.review!=='submitted'||next.latest<=next.blockedThrough)fail('invalid_transition');latest.review=action.type==='approve'?'approved':'rejected';break;
 case 'publish':need('owner');target();if(latest.review!=='approved'||next.latest<=next.blockedThrough||!latest.content.consent.public||next.published===latest.number)fail('invalid_transition');if(action.verifiedDesignHash!==latest.content.designHash||action.verifiedContentHash!==latest.contentHash)fail('unverified_design');next.published=latest.number;next.visibility='published';next.publishedAt=now;next.featured=false;next.revoked={remix:false};break;
 case 'withdraw':need('guest');next.visibility='withdrawn';next.published=null;next.blockedThrough=next.latest;next.featured=false;next.publishedAt=null;next.revoked={remix:true};break;
 case 'hide':need('owner');next.visibility='hidden';next.published=null;next.blockedThrough=next.latest;next.featured=false;next.publishedAt=null;break;
 case 'revoke_remix':need('guest');next.revoked[action.type.slice(7)]=true;/* block any pending older consent from restoring rights */next.blockedThrough=Math.max(next.blockedThrough,next.latest);break;
 case 'feature':need('owner');if(next.visibility!=='published'||typeof action.enabled!=='boolean')fail('invalid_transition');next.featured=action.enabled;break;
 default:fail('invalid_action');
}next.seq++;return next;}
export function publishedRevision(w){if(w.visibility!=='published'||!Number.isSafeInteger(w.published))return null;const r=w.revisions.find(v=>v.number===w.published);return r?.review==='approved'&&r.content.consent.public===true?r:null;}
export function publicProjection(w){const r=publishedRevision(w);if(!r)return null;return {publicId:w.publicId,title:r.content.title,displayName:r.content.author||'匿名創作者',story:r.content.story,designImage:'/api/gallery?action=design-image&id='+w.publicId+'&revision='+r.number,featured:w.featured===true,publishedAt:w.publishedAt,remixAllowed:r.content.consent.remix===true&&!w.revoked.remix};}

// Stable visual identity excludes story, title and author; use only within one work.
export const renderIdentity=content=>sha256(canonical({designHash:content.designHash,render:content.render}));

// GAL-05b-1: drawing-only, revision-bound remix projection. No HTTP or DB access.
// Only call with a trusted work snapshot; production must separately enforce current publication,
// proof and consent in the database. Never expose this as a generic raw-design endpoint.
export function remixProjection(work,expectedRevision){
 const rev=publishedRevision(work);
 if(!rev||!Number.isSafeInteger(expectedRevision)||expectedRevision!==work.published||rev.content.consent.remix!==true||work.revoked?.remix!==false||!UUID.test(work.publicId||''))fail('not_found');
 const original=validateDesign(rev.content.design);
 if(original.hash!==rev.content.designHash||sha256(canonical(rev.content))!==rev.contentHash)fail('unverified_design');
 const d=original.snapshot,ids=new Map(d.palette.map((p,i)=>[p.id,'remix-color-'+String(i+1).padStart(3,'0')]));
 // Preserve palette ordering, display RGB and enabled state; stripe nearest-color depends on
 // the available palette. No original identifiers, names, or production codes leave the server.
 const palette=d.palette.map((p,i)=>({id:ids.get(p.id),name:'色票 '+(i+1),hex:p.hex,enabled:p.enabled!==false}));
 const ear=s=>({mode:s.mode,cols:s.cols.map(id=>ids.get(id)),zones:structuredClone(s.zones),join:s.join,finish:s.finish,muzzle:s.muzzle,stripe:s.stripe,...(own(s,'unpaintedBase')?{unpaintedBase:s.unpaintedBase}:{}),...(own(s,'drawing')?{drawing:s.drawing.map(o=>({tool:o.tool,color:ids.get(o.color),width:o.width,points:structuredClone(o.points)}))}:{})});
 const design=validateDesign({format:'MILUBANBAN-CAT-DESIGN-V4',version:4,revision:'5.0.1',same:d.same,left:ear(d.left),right:ear(d.right),geometry:structuredClone(d.geometry),palette}).snapshot;
 const render=rev.content.render;
 if(render.renderer!=='catlab-2d-v1'||!one(render.pigment,['natural','flat'])||typeof render.pearls!=='boolean')fail('invalid_render');
 return {format:'CAT-GALLERY-REMIX-V1',source:{publicId:work.publicId,revision:rev.number,title:text(rev.content.title,LIMITS.title,true),displayName:text(rev.content.author||'匿名創作者',LIMITS.author)},design,render:{renderer:render.renderer,pigment:render.pigment,pearls:render.pearls}};
}

// Tab-local, non-authoritative simulation. Never put actual customer information here.
import {newMockOrder,transitionMock} from './cat-pay-mock.mjs';
const KEY='cat-pay-keyless-v1';
export function readMock(){const raw=sessionStorage.getItem(KEY);if(!raw)return [];if(raw.length>3800000)throw Error('storage_limit');const rows=JSON.parse(raw);if(!Array.isArray(rows)||rows.length>30||rows.some(r=>r?.order?.mode!=='mock'||r.order.manufacturingReleased!==false||!r.snapshot))throw Error('invalid_storage');return rows;}
function write(rows){const raw=JSON.stringify(rows);if(raw.length>3800000)throw Error('storage_limit');sessionStorage.setItem(KEY,raw);}
export function addMock(snapshot,values){
 const d=snapshot?.design,render=snapshot?.render;
 if(!d||d.format!=='MILUBANBAN-CAT-DESIGN-V4'||d.version!==4||!render||render.renderer!=='catlab-2d-v1'||!['natural','flat'].includes(render.pigment)||typeof render.pearls!=='boolean'||render.pearls!==snapshot.pearls||!Array.isArray(snapshot.images)||snapshot.images.length!==2||!snapshot.images.every(s=>typeof s==='string'&&s.startsWith('<svg')&&s.length<1000000))throw Error('design_required');
 const design=Object.fromEntries(['format','version','revision','same','left','right','geometry','palette'].map(k=>[k,d[k]]));
 const order=newMockOrder({...values,id:'SIM-'+crypto.randomUUID().toUpperCase(),pearls:render.pearls,at:new Date().toISOString()});
 // Drop names, email, address, tokens and other client metadata. No real money.
 const row={order,snapshot:{design,render:{renderer:render.renderer,pigment:render.pigment,pearls:render.pearls},images:[...snapshot.images]}};
 const rows=readMock();if(rows.length>=30)throw Error('storage_limit');write([...rows,row]);return order;
}
export function applyMock(id,event,role){const rows=readMock(),i=rows.findIndex(r=>r.order.id===id);if(i<0)throw Error('not_found');const order=transitionMock(rows[i].order,event,role);
 if(order.providerReference&&rows.some((r,j)=>i!==j&&r.order.providerReference===order.providerReference))throw Error('provider_reference_conflict');
 rows[i]={...rows[i],order};write(rows);return order;
}

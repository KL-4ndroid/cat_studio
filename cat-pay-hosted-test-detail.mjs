// Read-only rendering of the validated, immutable test-order snapshot. No HTML injection.
import {renderPayPreview} from './cat-pay-npr-preview.mjs';
export const el=(tag,value)=>{const n=document.createElement(tag);if(value!==undefined)n.textContent=String(value);return n};
export const money=n=>'NT$ '+n.toLocaleString('zh-TW');
export function orderLabel(o){if(o?.testOnly!==true||o.state?.paymentState!=='pending'||o.state.manufacturingReleased!==false||!Number.isSafeInteger(o.total))throw Error('invalid_receipt');return '測試訂單 · 不需實際付款 · '+money(o.total)}
export async function showOrder(host,o,active,{owner=false}={}){
 const label=orderLabel(o),d=o.design,r=o.render;
 if(!d||d.format!=='MILUBANBAN-CAT-DESIGN-V4'||d.version!==4||!Array.isArray(d.palette)||!d.left||!d.right||!d.geometry||r?.renderer!=='catlab-2d-v1'||!['natural','flat'].includes(r.pigment)||typeof r.pearls!=='boolean')throw Error('invalid_receipt');
 if(!active())return;
 host.replaceChildren(el('h2','測試訂製詳細資料'),el('p',o.id),el('p',label),el('p','配戴方式：'+(o.hardware==='clip'?'斑斑耳夾':'耳針')+' · '+o.quantity+' 副'),el('p',(r.pearls?'保留珍珠':'無珍珠')+' · '+(r.pigment==='natural'?'自然顏料':'純色')),el('p','配送：'+(o.delivery==='home'?'合成宅配':'工作室取件')+' · '+(o.payment==='Credit'?'信用卡（合成）':'ATM（合成）')),el('p','沒有真實付款、退款或製作放行。'));
 const pair=el('div');pair.className='pay-hosted-pair';host.append(pair);
 if(owner){
  const m=o.materials,w=o.workPreview;
  if(!m||m.manufacturingReleased!==false||!w?.packet||w.packet.manufacturingReleased!==false||w.packet.sourceOrderId!==o.id||w.packet.manifestHash!==o.manifestHash||w.packet.designHash!==o.designHash||!Array.isArray(m.left)||!Array.isArray(m.right))throw Error('invalid_receipt');
  host.append(el('h3','製作資料核對（唯讀）'),el('p','權威色票版本：'+m.paletteVersion),el('p','設計摘要：'+o.designHash),el('p','材料摘要：'+o.manifestHash),el('p','珍珠：'+m.accessories.pearlsPerEar+' 顆／耳'));
  for(const ear of ['left','right']){host.append(el('h4',ear==='left'?'左耳候選顏料':'右耳候選顏料'));const list=el('ul');for(const p of m[ear])list.append(el('li',p.name+' · '+p.code+' · '+p.hex));host.append(list);}
  host.append(el('p','可能包含被覆蓋筆畫與衍生花色，僅供人工核對。未建立製作單。'));
 }
 host.hidden=false;
 try{for(const [ear,state] of [['左耳',d.left],['右耳',d.same?d.left:d.right]]){
  const preview=await renderPayPreview(state,d.palette,d.geometry,r);if(!active()||!pair.isConnected)return;
  const figure=el('figure'),img=el('img');img.alt=ear+'設計';img.width=140;img.height=140;img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(preview.svg);figure.append(img,el('figcaption',ear+(preview.mode==='fallback'?'（純色備用預覽）':'')));pair.append(figure);
 }}catch{if(active()&&pair.isConnected)pair.replaceChildren(el('p','設計預覽暫時無法顯示；保留原始鎖定資料，不替換作品。'));}
}

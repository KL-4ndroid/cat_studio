import {delta} from './cat-calibration-core.mjs';
const HEX=/^#[0-9a-f]{6}$/i;
function checked(palette){if(!Array.isArray(palette)||palette.length>100||palette.some(p=>!p||typeof p.id!=='string'||typeof p.name!=='string'||!HEX.test(p.hex))||new Set(palette.map(p=>p.id)).size!==palette.length)throw Error('色票資料不符');return new Map(palette.map(p=>[p.id,p]));}
export function productionColorAudit(design,earColors,current=null){
 const original=checked(design.palette),live=current===null?null:checked(current),rows=[];
 const ids=new Set([...earColors.left,...earColors.right]);
 for(const id of ids){const p=original.get(id);if(!p)throw Error('設計顏料識別不符');const c=live?.get(id),code=typeof p.code==='string'?p.code.trim():'',currentCode=typeof c?.code==='string'?c.code.trim():'';
  const difference=c?delta(p.hex,c.hex):null;
  // Codes are private historical production data. Never guess a code from a name or nearest color.
  const flags=[];if(!code)flags.push('原始顏料待確認');if(live&&!c)flags.push('目前色票已移除');if(c?.enabled===false)flags.push('目前已停用');if(c&&(!currentCode||!code||currentCode!==code))flags.push('顏料編號待核對');if(c&&p.hex.toUpperCase()!==c.hex.toUpperCase())flags.push('模擬色已變更');
  rows.push({id,name:p.name,hex:p.hex.toUpperCase(),code,ears:['left','right'].filter(e=>earColors[e].includes(id)),current:c?{hex:c.hex.toUpperCase(),code:currentCode,enabled:c.enabled!==false}:null,difference,flags});
 }
 return {compared:live!==null,rows,needsReview:rows.filter(r=>r.flags.length).length};
}
export function mountProductionColorAudit({host,status,button,getOrder,getRole,getCurrent,earColors}){
 let generation=0,busy=false;
 const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
 function reset(){generation++;busy=false;host.replaceChildren();status.textContent='';button.disabled=true;button.hidden=true;}
 function render(order,palette=null){const result=productionColorAudit(order.design,earColors(order.design),palette);host.replaceChildren();
  for(const row of result.rows){const box=el('div'),chip=el('i');box.className='physical-row';chip.className='chip';chip.style.background=row.hex;const body=el('div');body.append(el('b',row.name+' · '+row.ears.map(e=>e==='left'?'左耳':'右耳').join('／')),el('div','原始色 '+row.hex+' · 顏料 '+(row.code||'待確認')));if(result.compared)body.append(el('div',row.current?'目前色 '+row.current.hex+' · 顏料 '+(row.current.code||'待確認')+' · ΔE00 '+row.difference.toFixed(2):'目前色票無相同識別'));if(row.flags.length)body.append(el('div',row.flags.join('；')+'。請人工核對，勿直接替換。'));box.append(chip,body);host.append(box);}
  if(!result.rows.length)host.append(el('p','此作品未列出需上色的候選顏料。'));
  status.textContent=(result.compared?'已與目前正式色票比對。':'顯示製作單原始色票快照。')+' 共 '+result.rows.length+' 色；'+result.needsReview+' 色需人工核對。原始設計未修改。';
 }
 function open(){reset();const order=getOrder();if(!order)return;try{render(order);button.hidden=getRole()!=='owner';button.disabled=button.hidden;}catch{status.textContent='無法核對原始色票，請人工檢查製作單。'}}
 button.onclick=async()=>{const order=getOrder();if(!order||busy||getRole()!=='owner')return;const seq=++generation;busy=true;button.disabled=true;status.textContent='讀取目前正式色票…';try{const config=await getCurrent();if(seq!==generation||getOrder()!==order||getRole()!=='owner')return;if(!config?.version)throw Error('色票版本缺失');render(order,config.palette)}catch{if(seq===generation&&getOrder()===order){render(order);status.textContent='目前正式色票無法核對；仍顯示原始快照，請人工確認。'}}finally{if(seq===generation){busy=false;button.disabled=getRole()!=='owner'}}};
 return {open,reset};
}

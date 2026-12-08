// Isolated, opt-in gallery. Photo filenames must be verified before they enter this manifest.
const colors={cream:'#F3E9DA',yellow:'#E4B52D',rust:'#A36348',beige:'#C5B3A1',blue:'#839BB1',pink:'#D7A2AD',dark:'#323A48',gray:'#AAA09B',stripe:'#73503E'};
const recipes=[
 ['蜜糖三花','yellow',null,null,'rust'],['焦糖奶茶','rust','beige'],['霧藍','blue',null],['奶茶粉杏','beige','pink'],['粉杏雙耳','pink','pink'],['黑蜜糖','dark','yellow'],['奶茶小斑','beige',null,null,'beige'],['蜜糖焦糖',null,'yellow','rust'],['霧藍奶茶','blue',null,null,'beige'],['雙色奶茶','beige','gray'],['藍灰虎斑','blue','blue',null,null,'dark'],['深色八字','dark','dark'],['蜜糖奶茶','beige','yellow','yellow'],['奶茶虎斑','beige','beige',null,null,'stripe'],['霧藍雙耳','blue','blue'],['霧藍小斑','blue',null,null,'blue'],['焦糖小斑','beige',null,null,'rust'],['淺奶茶雙耳','beige','gray'],['蜜糖虎斑','yellow','yellow',null,null,'stripe']
];
export const inspirationCatalog=Object.freeze(recipes.map((r,i)=>Object.freeze({id:String(i+1).padStart(2,'0'),name:r[0],recipe:Object.freeze(r.slice(1)),photo:null})));
// Only exact, same-origin filenames from the complete readiness manifest are allowed.
// Immutable original photos are used by calibration tools; never consult public display settings.
export async function loadOriginalInspirationCatalog(fetcher=fetch){
 try{
  const response=await fetcher('./inspiration-assets/manifest.json',{cache:'no-store',signal:AbortSignal.timeout(8000)});
  if(!response.ok)return inspirationCatalog;
  const data=await response.json();
  if(data.version!==1||!Array.isArray(data.photos)||data.photos.length!==19||!inspirationCatalog.every((c,i)=>{const p=data.photos[i];return p?.id===c.id&&p.file==='cat-'+c.id+'.png'&&p.width===256&&p.height===280&&/^[0-9a-f]{64}$/.test(p.sha256)&&Number.isInteger(p.bytes)&&p.bytes>0}))return inspirationCatalog;
  return inspirationCatalog.map(c=>({...c,photo:'./inspiration-assets/cat-'+c.id+'.png'}));
 }catch(_){return inspirationCatalog}
}
// Customer-facing display only: a missing or inconsistent public feed fails closed to 2D.
export async function loadInspirationCatalog(fetcher=fetch){
 try{
  const original=await loadOriginalInspirationCatalog(fetcher);
  if(original.some(c=>!c.photo))return inspirationCatalog;
  const res=await fetcher('/api/studio?action=display-photo-catalog',{cache:'no-store',signal:AbortSignal.timeout(2500)});
  if(!res.ok)return inspirationCatalog;
  const body=await res.json(),items=body?.items,hidden=body?.hiddenIds;
  const validId=id=>typeof id==='string'&&/^(0[1-9]|1[0-9])$/.test(id);
  if(!Array.isArray(items)||items.length>19||!Array.isArray(hidden)||hidden.length>19||new Set(hidden).size!==hidden.length||!hidden.every(validId)||new Set(items.map(x=>x?.id)).size!==items.length||!items.every(x=>x&&validId(x.id)&&!hidden.includes(x.id)&&Number.isInteger(x.revision)&&x.revision>=1&&x.revision<=20&&/^[a-f0-9]{64}$/.test(x.sha256)))return inspirationCatalog;
  return original.map(c=>{if(hidden.includes(c.id))return {...c,photo:null};const p=items.find(x=>x.id===c.id);return p?{...c,photo:'/api/studio?action=display-photo&id='+c.id+'&revision='+p.revision}:c});
 }catch(_){return inspirationCatalog}
}
const cap=[[15,0],[71,0],[71,34],[65,42],[60,49],[52,57],[44,62],[33,65],[15,65]];
const mirror=points=>points.map(([x,y])=>[143-x,y]);
const oval=(x,y,rx,ry)=>Array.from({length:24},(_,i)=>[+(x+rx*Math.cos(i*Math.PI/12)).toFixed(1),+(y+ry*Math.sin(i*Math.PI/12)).toFixed(1)]);
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
// Reference targets are visual approximations, NOT measured pigments. Output uses only current enabled public IDs.
export function makeInspirationState(item,palette,base){
 const enabled=palette.filter(c=>c.enabled!==false&&/^#[0-9a-f]{6}$/i.test(c.hex));
 if(!enabled.length)throw Error('No available palette');
 const match=name=>{const target=rgb(colors[name]);return enabled.reduce((best,p)=>{const d=rgb(p.hex).reduce((n,v,i)=>n+(v-target[i])**2,0);return !best||d<best.d?{id:p.id,d}:best},null).id};
 const baseId=match('cream'),[left,right,leftSpot,rightSpot,stripe]=item.recipe;
 const drawing=[],shape=(color,points)=>{if(color)drawing.push({tool:'shape',color:match(color),width:2,points:points.map(p=>p.slice())})};
 shape(left,cap);shape(right,mirror(cap));
 shape(leftSpot,oval(32,79,14,19));shape(rightSpot,oval(110,79,14,19));
 if(stripe)for(const x of [60,71.5,83])drawing.push({tool:'brush',color:match(stripe),width:4,points:[[x,29],[x,36],[x,42]]});
 return {...structuredClone(base),name:item.name,mode:1,cols:[baseId,baseId,baseId],zones:Object.fromEntries(Object.keys(base.zones).map(k=>[k,0])),unpaintedBase:false,join:'meet',finish:'solid',muzzle:0,stripe:0,drawing};
}
export function mountInspiration(host,{makeDesign,render,load,catalog=inspirationCatalog}){
 if(host.dataset.mounted)return;host.dataset.mounted='true';
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
 const btn=(label,cls)=>{const b=el('button',cls,label);b.type='button';return b};
 const title=el('h3','cat14-title','從畫布到耳環'),intro=el('p','cat14-intro','每一隻貓咪，都可以有自己的花色。'),note=el('p','cat14-note',catalog.some(c=>c.photo)?'實體與 2D 花色對照。2D 為近似設計，實際手工製作的顏色與花紋會有些微差異。':'候選預覽：照片尚未接入；目前只展示依實品參考重建的近似 2D 花色。');
 const cozy=()=>host.dataset.theme==='cozy';function syncTheme(){title.textContent=cozy()?'貓咪花色靈感簿':'從畫布到耳環';intro.textContent=cozy()?'挑一款喜歡的花色，當作你的創作起點。也可以從空白畫布自由上色。':'每一隻貓咪，都可以有自己的花色。';for(const b of host.querySelectorAll('.cat14-use'))b.textContent=cozy()?'用這款開始畫':'以此花色開始';}syncTheme();host.addEventListener('cat-theme-change',syncTheme);
 const grid=el('div','cat14-grid'),controls=el('div','cat14-controls'),more=btn('探索更多花色','cat14-more'),pause=btn('暫停翻牌','cat14-pause');pause.setAttribute('aria-pressed','false');pause.hidden=true;
 if(catalog.some(c=>c.calibrated))note.textContent='已校正款展示工作室確認的實品近似色；套用時使用對應的實際顏料色，仍可自由修改。其餘為原參考花色。';controls.append(more,pause);host.append(title,intro,note,grid,controls);
 const mobile=matchMedia('(max-width:760px)'),reduced=matchMedia('(prefers-reduced-motion:reduce)');
 let expanded=false,paused=false,timer=null,visible=false,disposed=false;const cards=[];
 const flip=(card,design)=>{card.designFace=design;card.art.classList.toggle('cat14-design-face',design);card.label.textContent=design?'2D 設計':'實體成品';card.toggle.setAttribute('aria-pressed',String(design));card.toggle.setAttribute('aria-label',card.item.name+'：切換為'+(design?'實體成品':'2D 設計'));};
 const eligible=c=>c.loaded&&!c.node.hidden&&c.inView&&!c.manual&&!c.node.matches(':focus-within,:hover');
 function stop(){if(timer!==null){clearTimeout(timer);timer=null}}
 function schedule(){stop();if(disposed||paused||reduced.matches||document.hidden||!visible)return;const now=performance.now();const active=cards.filter(eligible);if(!active.length)return;const next=Math.min(...active.map(c=>c.due));timer=setTimeout(()=>{timer=null;const ready=cards.filter(c=>eligible(c)&&c.due<=performance.now()+10).sort((a,b)=>a.due-b.due);if(ready.length){const c=ready[0];flip(c,!c.designFace);c.due=performance.now()+(c.designFace?4200:7200);for(const other of ready.slice(1))other.due=Math.max(other.due,performance.now()+900)}schedule()},Math.max(80,next-now))}
 const observer=new IntersectionObserver(entries=>{for(const entry of entries){const c=cards.find(c=>c.node===entry.target);if(c){c.inView=entry.isIntersecting;if(c.inView)c.due=performance.now()+6000+c.index*900}else visible=entry.isIntersecting}schedule()},{threshold:.15});
 observer.observe(host);
 function addCard(item,index){
  const node=el('article','cat14-card'),toggle=btn('','cat14-toggle'),art=el('span','cat14-art'),front=el('span','cat14-photo'),back=el('span','cat14-svg'),label=el('span','cat14-label','2D 設計'),name=el('h4','cat14-name',item.name),use=btn(cozy()?'用這款開始畫':'以此花色開始','cat14-use');
  const d=makeDesign(item);back.innerHTML=render(d,'cat14-'+item.id,item);
  if(item.calibrated){node.dataset.calibrated=String(item.calibrated.revision);name.textContent=item.name+' · 已校正';}
  front.setAttribute('aria-hidden','true');back.setAttribute('aria-hidden','true');art.append(front,back);toggle.append(art,label);node.append(toggle,name,use);
  const c={item,index,node,toggle,art,label,designFace:true,loaded:false,manual:false,inView:false,due:Infinity};cards.push(c);grid.append(node);observer.observe(node);
  toggle.disabled=true;flip(c,true);label.textContent='2D 花色草稿';
  if(item.photo){const img=el('img');img.alt='';img.decoding='async';img.loading='lazy';img.addEventListener('load',()=>{if(img.naturalWidth!==256||img.naturalHeight!==280){c.loaded=false;label.textContent='2D 花色草稿';return;}c.loaded=true;toggle.disabled=false;flip(c,false);c.due=performance.now()+6000+index*900;pause.hidden=false;schedule()},{once:true});img.addEventListener('error',()=>{c.loaded=false;toggle.disabled=true;flip(c,true);label.textContent='2D 花色草稿';pause.hidden=!cards.some(card=>card.loaded);schedule()},{once:true});front.append(img);img.src=item.photo;}
  toggle.addEventListener('click',()=>{if(!c.loaded)return;c.manual=true;flip(c,!c.designFace);schedule()});
  use.addEventListener('click',async()=>{if(use.disabled)return;use.disabled=true;try{await load(d)}finally{use.disabled=false}});
  for(const event of ['pointerenter','pointerleave','focusin','focusout'])node.addEventListener(event,()=>{if(c.loaded){c.due=performance.now()+6500;requestAnimationFrame(schedule)}});
 }
 function layout(){const limit=mobile.matches?4:6;const count=expanded?catalog.length:limit;while(cards.length<count)addCard(catalog[cards.length],cards.length);for(const c of cards)c.node.hidden=c.index>=count;more.textContent=expanded?'收起花色':'探索更多花色';more.setAttribute('aria-expanded',String(expanded));schedule()}
 more.addEventListener('click',()=>{expanded=!expanded;layout();if(!expanded)more.scrollIntoView({block:'nearest'})});
 pause.addEventListener('click',()=>{paused=!paused;pause.setAttribute('aria-pressed',String(paused));pause.textContent=paused?'繼續翻牌':'暫停翻牌';if(!paused)for(const c of cards){c.manual=false;c.due=performance.now()+6000+c.index*900}schedule()});
 mobile.addEventListener('change',layout);reduced.addEventListener('change',schedule);document.addEventListener('visibilitychange',schedule);
 if(!catalog.length)note.textContent='目前沒有上架的實體花色，仍可自由繪製。';layout();
 return ()=>{host.removeEventListener('cat-theme-change',syncTheme);disposed=true;stop();observer.disconnect();mobile.removeEventListener('change',layout);reduced.removeEventListener('change',schedule);document.removeEventListener('visibilitychange',schedule)};
}

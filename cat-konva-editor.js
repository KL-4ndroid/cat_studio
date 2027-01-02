// Konva interaction layer for CAT-STUDIO designer.
// Keeps the existing vector design model (E.state.drawing ops) and SVG art/export;
// Konva only owns pointer capture, live ink, and pinch zoom/pan (MOB-01/02 fix).
(function(){
 if(!window.__catEditor)return;const E=window.__catEditor;
 const svg=document.getElementById('drawSvg');if(!svg)return;
 const stageBox=svg.parentElement;stageBox.style.position='relative';
 // The existing button owns confirmation and undo. Keep it away from zoom
 // and available on touch screens even if the Konva CDN is unavailable.
 const clear=document.getElementById('v42Blank');
 if(clear&&(window.Konva||document.documentElement.classList.contains('cat-clay'))){
  clear.textContent='清除花紋';clear.type='button';
  clear.style.cssText='position:absolute;left:16px;top:16px;z-index:6;min-height:44px;padding:8px 12px;font-size:14px';
  clear.addEventListener('pointerdown',e=>e.stopPropagation());
  stageBox.appendChild(clear);
 }
 if(!window.Konva)return;
 const mount=document.createElement('div');
 mount.id='konvaMount';
 mount.style.cssText='position:absolute;inset:0;touch-action:none;z-index:4;cursor:crosshair';
 stageBox.appendChild(mount);
 let stage,layer,line=null,view=null,pointers=new Map(),pinch=null,drawing=false,pan=null,spaceDown=false;
 function size(){const r=stageBox.getBoundingClientRect();return{w:Math.max(50,r.width),h:Math.max(50,r.height)};}
 function build(){const{w,h}=size();if(matchMedia('(max-width:899px)').matches)Konva.pixelRatio=Math.min(2,window.devicePixelRatio||1);stage=new Konva.Stage({container:mount,width:w,height:h});layer=new Konva.Layer();stage.add(layer);bind();}
 function defaultView(){const{w,h}=size();const mobile=matchMedia('(max-width:899px)').matches;return{s:mobile?Math.min(.82,Math.max(.55,(h/Math.max(w,1))*.72)):1.13,x:0,y:mobile?-6:0};}
 function applyView(){svg.style.transform=`translate(${view.x}px,${view.y}px) scale(${view.s})`;svg.style.transformOrigin='center center';}
 function resetView(){view=defaultView();applyView();}
 const hideSt=document.createElement('style');
 hideSt.textContent='#v42Random{display:none!important}@media(max-width:760px){#canvasZoom{display:none!important}}';
 document.head.appendChild(hideSt);
 const leftBar=document.createElement('div');
 leftBar.style.cssText='position:absolute;left:8px;bottom:8px;z-index:6;display:flex;gap:6px;align-items:center';
 const pill='min-height:44px;padding:8px 12px;font-size:14px;border-radius:999px;background:rgba(255,255,255,.94);color:#4f4038;box-shadow:0 1px 6px rgba(0,0,0,.18);border:0;cursor:pointer';
 const resetBtn=document.createElement('button');
 resetBtn.type='button';resetBtn.textContent='原尺寸';resetBtn.className='quiet-btn';
 resetBtn.style.cssText=pill+';min-width:64px';
 resetBtn.addEventListener('click',resetView);leftBar.appendChild(resetBtn);
 // Web-only zoom +/- beside reset (hidden on mobile via media query above).
 const zoom=document.createElement('div');zoom.id='canvasZoom';
 zoom.style.cssText='display:flex;gap:6px';
 for(const[label,f]of[['放大畫面',1.25],['縮小畫面',0.8]]){
  const zb=document.createElement('button');zb.type='button';
  zb.textContent=f>1?'+':'−';zb.setAttribute('aria-label',label);zb.title=label;
  zb.style.cssText=pill+';min-width:44px;font-size:18px;line-height:1';
  zb.addEventListener('click',()=>{view.s=Math.min(4,Math.max(.3,view.s*f));applyView();});
  zoom.appendChild(zb);
 }
 leftBar.appendChild(zoom);
 leftBar.addEventListener('pointerdown',e=>e.stopPropagation());
 stageBox.appendChild(leftBar);
 // Undo/redo arrows pinned to canvas top-right. Above Konva mount (z4).
 const hist=document.createElement('div');
 hist.id='canvasHistory';
 hist.style.cssText='position:absolute;right:8px;top:8px;z-index:6;display:flex;gap:6px';
 const arrow=d=>'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+d+'"/></svg>';
 for(const[id,label,d]of[['drawUndo','復原','M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3'],['drawRedo','重做','m15 14 5-5-5-5M20 9H10a6 6 0 0 0 0 12h3']]){
  const b=document.getElementById(id);if(!b)continue;
  b.innerHTML=arrow(d);b.setAttribute('aria-label',label);b.title=label;
  b.style.cssText='flex:none;width:44px;height:44px;min-height:44px;min-width:44px;padding:8px;font-size:14px;border-radius:10px;background:rgba(255,255,255,.94);box-shadow:0 1px 6px rgba(0,0,0,.18);display:inline-flex;align-items:center;justify-content:center';
  b.addEventListener('pointerdown',e=>e.stopPropagation());
  hist.appendChild(b);
 }
 stageBox.appendChild(hist);
 // Texture/pearl switches pinned to canvas bottom-right, two-char labels, unified style.
 const bar=document.getElementById('v42AppearanceBar');
 if(bar){
  bar.style.cssText='position:absolute;right:8px;bottom:8px;z-index:6;display:flex;gap:6px';
  const st=document.createElement('style');
  st.textContent='#v42AppearanceBar :is(#nprEditorSwitch,#b02EditorPearl){min-height:44px!important;min-width:64px!important;padding:8px 12px!important;font-size:14px!important;border-radius:999px!important;background:rgba(255,255,255,.94)!important;color:#4f4038!important;border:0!important;box-shadow:0 1px 6px rgba(0,0,0,.18)!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;gap:0!important}#v42AppearanceBar .npr-switch-track{display:none!important}#v42AppearanceBar #b02EditorPearl::before{display:none!important;content:none!important}#v42AppearanceBar :is(#nprEditorSwitch,#b02EditorPearl)[aria-checked="true"]{background:#4f4038!important;color:#fff!important}#v42AppearanceBar :is(#nprEditorSwitch,#b02EditorPearl)[aria-checked="false"]{background:rgba(255,255,255,.94)!important;color:#4f4038!important}#canvasHistory svg{position:static!important;width:20px!important;height:20px!important;flex:none!important;inset:auto!important}@media(max-width:760px){#drawTool{position:fixed!important;left:8px;right:8px;bottom:calc(8px + env(safe-area-inset-bottom));z-index:40;background:rgba(255,253,250,.98);border-radius:14px;padding:4px;box-shadow:0 -2px 14px rgba(0,0,0,.16)}body{padding-bottom:76px}}';
  document.head.appendChild(st);
  const fix=()=>{
   const t=document.getElementById('nprEditorSwitch'),pl=document.getElementById('b02EditorPearl');
   if(t){const l=t.querySelector('.npr-switch-label');if(l&&l.textContent!=='紋理')l.textContent='紋理';}
   if(pl&&pl.textContent!=='珍珠')pl.textContent='珍珠';
  };
  fix();new MutationObserver(fix).observe(bar,{childList:true,subtree:true,characterData:true});
  bar.addEventListener('pointerdown',e=>e.stopPropagation());
  stageBox.appendChild(bar);
 }
 function pos(e){const r=mount.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top};}
 function bind(){
  const el=stage.content;el.style.touchAction='none';
  el.title='空白鍵＋拖曳或滑鼠中鍵拖曳移動畫布；滾輪縮放';
  // Web pan/zoom: Space+drag or middle-button drag pans; wheel zooms at cursor.
  const editable=t=>t&&(t.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName||''));
  const editorVisible=()=>{const r=stageBox.getBoundingClientRect();return r.bottom>0&&r.top<innerHeight;};
  addEventListener('keydown',e=>{
   if(e.code!=='Space'||editable(e.target)||e.target.closest?.('button,a,summary,[role="button"]')||!editorVisible())return;
   e.preventDefault();spaceDown=true;if(!pan)mount.style.cursor='grab';
  },{passive:false});
  addEventListener('keyup',e=>{
   if(e.code!=='Space')return;spaceDown=false;if(!pan)mount.style.cursor='crosshair';
  });
  addEventListener('blur',()=>{spaceDown=false;pan=null;mount.style.cursor='crosshair';});
  el.addEventListener('wheel',e=>{
   e.preventDefault();
   const p=pos(e),{w,h}=size(),cx=w/2,cy=h/2;
   const ns=Math.min(4,Math.max(.3,view.s*Math.exp(-e.deltaY*.0015)));
   if(ns===view.s)return;
   view.x=(p.x-cx)-ns*((p.x-cx)-view.x)/view.s;
   view.y=(p.y-cy)-ns*((p.y-cy)-view.y)/view.s;
   view.s=ns;applyView();
  },{passive:false});
  el.addEventListener('auxclick',e=>{if(e.button===1)e.preventDefault();});
  el.addEventListener('pointerdown',e=>{
   el.setPointerCapture(e.pointerId);pointers.set(e.pointerId,pos(e));
   if(pointers.size===2){const[a,b]=[...pointers.values()];pinch={d:Math.hypot(a.x-b.x,a.y-b.y),s:view.s,cx:(a.x+b.x)/2,cy:(a.y+b.y)/2,vx:view.x,vy:view.y};if(drawing){E.finishDraw({pointerId:E.drawPointer},false);drawing=false;if(line){line.destroy();line=null;layer.draw();}}return;}
   if(e.pointerType==='mouse'&&(e.button===1||(e.button===0&&spaceDown))){
    const p=pos(e);pan={id:e.pointerId,sx:p.x,sy:p.y,vx:view.x,vy:view.y};
    mount.style.cursor='grabbing';e.preventDefault();return;
   }
   if(e.button!==0&&e.pointerType==='mouse')return;
   // delegate state creation to existing model
   if(E.drawTool==='bucket'){
    svg.dispatchEvent(new PointerEvent('pointerdown',{pointerId:e.pointerId,clientX:e.clientX,clientY:e.clientY,button:0,bubbles:true}));
    // The SVG handler captures accepted fills. Keep move/up on this layer so each
    // touch leaves the pointer map before the next finger can start a pinch.
    drawing=E.drawPointer===e.pointerId&&E.drawPending?.tool==='bucket';
    if(drawing)el.setPointerCapture(e.pointerId);
    return;
   }
   if((E.state.drawing||[]).length+(document.getElementById('v42Sym').checked?2:1)>E.MAX_OPS){E.toast('手繪筆數已達上限');return;}
   E.drawPointer=e.pointerId;
   E.drawPending={tool:E.drawTool,color:E.drawColor,width:Number(document.getElementById('drawSize').value),points:[E.drawPoint(e)]};
   drawing=true;
   const p=pos(e);
   // Match committed SVG: drawingMarkup sits inside paintCatDisplay's
   // translate(0 55) scale(1.38) group, so committed screen px =
   // width * 1.38 * CTM scale (CTM incl. pinch view transform).
   const ctm=svg.getScreenCTM(),unitPx=(ctm?Math.hypot(ctm.a,ctm.b):1.4)*1.38;
   line=new Konva.Line({points:[p.x,p.y],stroke:E.drawTool==='erase'?'rgba(255,255,255,.85)':E.colorData(E.drawColor).hex,strokeWidth:E.drawPending.width*unitPx,lineCap:'round',lineJoin:'round'});
   layer.add(line);layer.draw();
   e.preventDefault();
  },{passive:false});
  el.addEventListener('pointermove',e=>{
   if(pointers.has(e.pointerId))pointers.set(e.pointerId,pos(e));
   if(pinch&&pointers.size===2){const[a,b]=[...pointers.values()];const d=Math.hypot(a.x-b.x,a.y-b.y);view.s=Math.min(4,Math.max(.6,pinch.s*d/pinch.d));view.x=pinch.vx+((a.x+b.x)/2-pinch.cx);view.y=pinch.vy+((a.y+b.y)/2-pinch.cy);applyView();e.preventDefault();return;}
   if(pan&&e.pointerId===pan.id){const p=pos(e);view.x=pan.vx+(p.x-pan.sx);view.y=pan.vy+(p.y-pan.sy);applyView();e.preventDefault();return;}
   if(!drawing||e.pointerId!==E.drawPointer||!E.drawPending)return;
   e.preventDefault();
   if(E.drawPending.tool==='bucket'){if(Math.hypot(e.clientX-E.drawPending.client[0],e.clientY-E.drawPending.client[1])>8)E.drawPending.moved=true;return;}
   const samples=e.getCoalescedEvents?.()||[],inverse=svg.getScreenCTM().inverse();
   for(const s of samples.length?samples:[e]){if(!E.appendDrawPoint(s,false,inverse))return;}
   if(line){const p=pos(e);line.points(line.points().concat([p.x,p.y]));layer.batchDraw();}
  },{passive:false});
  const up=e=>{
   pointers.delete(e.pointerId);if(pointers.size<2)pinch=null;
   if(pan&&e.pointerId===pan.id){pan=null;mount.style.cursor=spaceDown?'grab':'crosshair';return;}
   if(!drawing||e.pointerId!==E.drawPointer)return;
   drawing=false;
   if(line){line.destroy();line=null;}
   if(E.drawPending?.tool!=='bucket')E.appendDrawPoint(e,true);
   E.finishDraw(e,e.type==='pointerup');
   layer.draw();
  };
  el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);
 }
 view=defaultView();applyView();build();
 let roRaf=0;new ResizeObserver(()=>{if(roRaf)return;roRaf=requestAnimationFrame(()=>{roRaf=0;const{w,h}=size();if(Math.abs(stage.width()-w)<2&&Math.abs(stage.height()-h)<2)return;stage.width(w);stage.height(h);});}).observe(stageBox);
  // Disable double-tap zoom on the drawing page (rapid undo taps); pinch canvas zoom stays.
 const editor=document.getElementById('v42Editor')||document.body;
 editor.style.touchAction='manipulation';
 editor.querySelectorAll('button').forEach(b=>b.style.touchAction='manipulation');
 editor.addEventListener('dblclick',e=>e.preventDefault(),{passive:false});
 document.addEventListener('gesturestart',e=>e.preventDefault(),{passive:false});
 window.__konvaEditor={resetView,get view(){return{...view}}};
})();

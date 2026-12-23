// Konva interaction layer for CAT-STUDIO designer.
// Keeps the existing vector design model (E.state.drawing ops) and SVG art/export;
// Konva only owns pointer capture, live ink, and pinch zoom/pan (MOB-01/02 fix).
(function(){
 if(!window.Konva||!window.__catEditor)return;const E=window.__catEditor;
 const svg=document.getElementById('drawSvg');if(!svg)return;
 const stageBox=svg.parentElement;stageBox.style.position='relative';
 const mount=document.createElement('div');
 mount.id='konvaMount';
 mount.style.cssText='position:absolute;inset:0;touch-action:none;z-index:4;cursor:crosshair';
 stageBox.appendChild(mount);
 let stage,layer,line=null,view=null,pointers=new Map(),pinch=null,drawing=false;
 function size(){const r=stageBox.getBoundingClientRect();return{w:Math.max(50,r.width),h:Math.max(50,r.height)};}
 function build(){const{w,h}=size();stage=new Konva.Stage({container:mount,width:w,height:h});layer=new Konva.Layer();stage.add(layer);bind();}
 function defaultView(){const{h}=size();return{s:.8,x:0,y:-h*.04};}
 function applyView(){svg.style.transform=`translate(${view.x}px,${view.y}px) scale(${view.s})`;svg.style.transformOrigin='center center';}
 function resetView(){view=defaultView();applyView();}
 function resetAll(){resetView();if(E.resetDesign)E.resetDesign();}
 const resetBtn=document.createElement('button');
 resetBtn.type='button';resetBtn.textContent='重置';resetBtn.className='quiet-btn';
 resetBtn.style.cssText='position:absolute;left:8px;bottom:8px;z-index:6;min-height:38px;padding:6px 10px;font-size:12px';
 resetBtn.addEventListener('click',resetAll);stageBox.appendChild(resetBtn);
 // Undo/redo cluster pinned to canvas bottom-right for thumb reach,
 // moved out of the 工具與外觀 sheet. Above Konva mount (z4).
 const hist=document.createElement('div');
 hist.id='canvasHistory';
 hist.style.cssText='position:absolute;right:8px;bottom:8px;z-index:6;display:flex;gap:6px';
 for(const id of['drawUndo','drawRedo']){
  const b=document.getElementById(id);if(!b)continue;
  b.style.cssText='min-height:44px;min-width:64px;padding:8px 12px;font-size:14px;border-radius:10px;background:rgba(255,255,255,.94);box-shadow:0 1px 6px rgba(0,0,0,.18)';
  b.addEventListener('pointerdown',e=>e.stopPropagation());
  hist.appendChild(b);
 }
 stageBox.appendChild(hist);
 function pos(e){const r=mount.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top};}
 function bind(){
  const el=stage.content;el.style.touchAction='none';
  el.addEventListener('pointerdown',e=>{
   el.setPointerCapture(e.pointerId);pointers.set(e.pointerId,pos(e));
   if(pointers.size===2){const[a,b]=[...pointers.values()];pinch={d:Math.hypot(a.x-b.x,a.y-b.y),s:view.s,cx:(a.x+b.x)/2,cy:(a.y+b.y)/2,vx:view.x,vy:view.y};if(drawing){E.finishDraw(e,false);drawing=false;if(line){line.destroy();line=null;layer.draw();}}return;}
   if(e.button!==0&&e.pointerType==='mouse')return;
   // delegate state creation to existing model
   if(E.drawTool==='bucket'){svg.dispatchEvent(new PointerEvent('pointerdown',{pointerId:e.pointerId,clientX:e.clientX,clientY:e.clientY,button:0,bubbles:true}));drawing=true;return;}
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
   if(!drawing||e.pointerId!==E.drawPointer||!E.drawPending)return;
   e.preventDefault();
   if(E.drawPending.tool==='bucket'){if(Math.hypot(e.clientX-E.drawPending.client[0],e.clientY-E.drawPending.client[1])>8)E.drawPending.moved=true;return;}
   const samples=e.getCoalescedEvents?.()||[],inverse=svg.getScreenCTM().inverse();
   for(const s of samples.length?samples:[e]){if(!E.appendDrawPoint(s,false,inverse))return;}
   if(line){const p=pos(e);line.points(line.points().concat([p.x,p.y]));layer.batchDraw();}
  },{passive:false});
  const up=e=>{
   pointers.delete(e.pointerId);if(pointers.size<2)pinch=null;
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
 new ResizeObserver(()=>{const{w,h}=size();stage.width(w);stage.height(h);}).observe(stageBox);
 window.__konvaEditor={resetView,get view(){return{...view}}};
})();

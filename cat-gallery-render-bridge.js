// Injected ONLY into a pinned local editor document by the isolated render runner.
 // No shipped editor hook, no network calls, no persistent storage writes from rendering.
 window.__galleryRenderFixture={
  snapshot:()=>clone(designPayload()),
  svg(d,render){
   if(!mvpRelease||!customer2DOnly||adminMode||drawPointer!==null||!validDesign(d)||render.renderer!=='catlab-2d-v1'||!['natural','flat'].includes(render.pigment)||typeof render.pearls!=='boolean')throw Error('gallery_render_invalid');
   const saved={state,pair,designPalette,designGeom,nprDisplayOverride,showPearls2D};
   try{
    designPalette=clone(d.palette);designGeom=clone(d.geometry);
    pair={same:d.same,left:clone(d.left),right:clone(d.same?d.left:d.right),active:'left'};state=clone(pair.left);
    nprDisplayOverride=render.pigment;showPearls2D=render.pearls;
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('xmlns','http://www.w3.org/2000/svg');svg.setAttribute('viewBox','0 0 364 182');svg.setAttribute('width','1024');svg.setAttribute('height','512');
    svg.innerHTML='<rect width="364" height="182" fill="#F5F1E8"/>'+['L','R'].map((ear,i)=>{
     const head=designArtwork(ear,true);
     head.querySelector('#softMark feGaussianBlur')?.setAttribute('stdDeviation',String(d.geometry.softness));
     head.setAttribute('x',i===0?'37':'199');head.setAttribute('y','22');head.setAttribute('width','128');head.setAttribute('height','138');
     return svgCopy42(head,'gallery-render-'+ear);
    }).join('');
    return svg.outerHTML;
   }finally{state=saved.state;pair=saved.pair;designPalette=saved.designPalette;designGeom=saved.designGeom;nprDisplayOverride=saved.nprDisplayOverride;showPearls2D=saved.showPearls2D;}
  }
 };

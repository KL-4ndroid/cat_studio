// V2.2 visual quality candidate D. Stronger neutral lighting and clearer coat; unverified physical match. No palette or mesh edits.
// Physical Reference V1.9 release candidate: enamel B, nose A, optional head-only.
// V23-03/04: selected linen background and opt-in three-pearl product preview; no artwork edits.
// CAT6 calibration A. The second UV set is registered to the 2D editor artwork.
// The original CAT6 UV remains in the asset for other uses.
const vertexShader = `#version 300 es
precision highp float;layout(location=0)in vec3 pos;layout(location=1)in vec3 norm;layout(location=2)in vec2 uv;uniform vec2 angle,aspect;uniform float zoom;out vec3 N,P,orig;out vec2 U;vec3 rot(vec3 a){float c=cos(angle.x),s=sin(angle.x);a=vec3(c*a.x+s*a.z,a.y,-s*a.x+c*a.z);c=cos(angle.y);s=sin(angle.y);return vec3(a.x,c*a.y-s*a.z,s*a.y+c*a.z);}void main(){P=rot(pos);N=rot(norm);U=uv;orig=pos;gl_Position=vec4(P.xy*aspect*zoom/8.0,-P.z/22.0,1.0);}`;
const fragmentShader = `#version 300 es
precision highp float;in vec3 N,P,orig;in vec2 U;uniform vec3 base;uniform bool hardware;uniform sampler2D artwork;out vec4 outColor;
vec3 srgb(vec3 c){return pow(max(c,vec3(0.)),vec3(2.2));}
float softbox(vec3 r,vec3 dir,float power){return pow(max(dot(r,normalize(dir)),0.),power);}
const int noseEdgeCount=40;
const vec3 nosePlanes[noseEdgeCount]=vec3[](
vec3(0.97159293,0.23665835,0.90486469),
vec3(0.90091610,0.43399330,1.16982816),
vec3(0.82422199,0.56626682,1.34349439),
vec3(0.75242944,0.65867286,1.46551648),
vec3(0.68566595,0.72791634,1.55961376),
vec3(0.62028252,0.78437848,1.63984862),
vec3(0.55046785,0.83485636,1.71552235),
vec3(0.54899787,0.83582375,1.71708864),
vec3(0.45705062,0.88944069,1.80458527),
vec3(0.32291290,0.94642869,1.89451010),
vec3(0.14575086,0.98932133,1.95410757),
vec3(-0.05621321,0.99841879,1.94834109),
vec3(-0.24903368,0.96849482,1.87121796),
vec3(-0.40571990,0.91399746,1.75310042),
vec3(-0.52002880,0.85414873,1.63086377),
vec3(-0.54833293,0.83626012,1.59557160),
vec3(-0.58974109,0.80759238,1.54357161),
vec3(-0.63283128,0.77428972,1.48812757),
vec3(-0.68191990,0.73142686,1.42238832),
vec3(-0.74133013,0.67114055,1.33623723),
vec3(-0.81547471,0.57879271,1.21066010),
vec3(-0.90490503,0.42561353,1.00618769),
vec3(-0.98691735,0.16122702,0.64622762),
vec3(-0.97081377,-0.23983456,0.06791916),
vec3(-0.79412295,-0.60775713,-0.50976436),
vec3(-0.55872847,-0.82935065,-0.89351443),
vec3(-0.36505407,-0.93098632,-1.08872785),
vec3(-0.22670755,-0.97396288,-1.17953169),
vec3(-0.12903053,-0.99164062,-1.21944083),
vec3(-0.05826300,-0.99830127,-1.23410773),
vec3(-0.00527581,-0.99998608,-1.23561591),
vec3(0.02405348,-0.99971067,-1.23175626),
vec3(0.07675374,-0.99705008,-1.21829113),
vec3(0.14153724,-0.98993293,-1.19210837),
vec3(0.22613818,-0.97409523,-1.14344934),
vec3(0.34218183,-0.93963375,-1.05229350),
vec3(0.50521724,-0.86299220,-0.87692347),
vec3(0.72155215,-0.69236009,-0.53974094),
vec3(0.93191329,-0.36268116,0.02343695),
vec3(0.99882081,-0.04854880,0.50135954));
float noseCoverage(vec3 p){
 // Scale the projected plating outline around its existing center on the CAT6 face.
 const vec2 center=vec2(-.076,-1.60);
 vec2 nosePoint=(p.xy-center)/vec2(2.23,1.86)+center;
 if(p.z<4.65||nosePoint.x<-.62||nosePoint.x>.44||nosePoint.y<-1.98||nosePoint.y>-1.22)return 0.;
 float margin=1.;
 for(int i=0;i<noseEdgeCount;i++)margin=min(margin,dot(nosePlanes[i],vec3(nosePoint,1.)));
 return smoothstep(-.008,.008,margin);
}
// Area-light reflections in reflection space make the clear coat read as a
// polished surface. The soft edge is the light's penumbra, not an albedo map.
float studioPanel(vec3 ray,vec3 direction,vec2 halfSize,float feather){
 vec3 axis=normalize(direction);
 vec3 right=normalize(cross(vec3(0.,1.,0.),axis));
 vec3 up=cross(axis,right);
 float depth=dot(ray,axis);
 if(depth<=0.)return 0.;
 vec2 uv=vec2(dot(ray,right),dot(ray,up))/depth;
 vec2 edge=abs(uv)-halfSize+vec2(.05);
 float distance=length(max(edge,0.))+min(max(edge.x,edge.y),0.)-.05;
 return 1.-smoothstep(-feather,feather,distance);
}

vec3 glazedEnamel(vec3 albedo,vec3 normal,vec3 ray){
 float key=max(dot(normal,normalize(vec3(-.5,.8,1.))),0.);
 float fill=max(dot(normal,normalize(vec3(.9,-.1,.4))),0.);
 // Calibrate enamel to the editor swatch under neutral light. The larger
 // ambient term keeps the painted face close to the selected color.
 // V23-02: modestly redistribute diffuse light toward the key for depth.
 // Never raise diffuse above locked D at any key angle: preserve white highlight headroom.
 // D's coat panels, Fresnel, shoulder, tint and metal remain unchanged.
 float diffuse=.89+.26*key+.12*fill;
 // Clear dielectric coat over the pigmented layer. Keep the colored body opaque.
 float grazing=pow(1.-clamp(normal.z,0.,1.),5.);
 float reflection=.04+.96*grazing;
 float mainPanel=studioPanel(ray,vec3(-.59,.72,1.),vec2(.235,.46),.060);
 float fillPanel=studioPanel(ray,vec3(.90,.22,.76),vec2(.11,.35),.055);
 float bounce=softbox(ray,vec3(-.3,.95,1.),4.);
 float coatLight=.37*mainPanel+.12*fillPanel+.035*bounce;
 vec3 body=albedo*diffuse*(1.-.15*reflection);
 // Compress the shoulder without whitening dark pigment. Preserve hue by scaling RGB together.
 float peak=max(body.r,max(body.g,body.b));
 float shoulder=peak>.78?.78+.20*(1.-exp(-(peak-.78)/.20)):peak;
 body*=shoulder/max(peak,.0001);
 float coat=clamp(coatLight*(1.+.22*grazing)+.045*grazing,0.,.55);
 return mix(body,vec3(1.),coat);
}

// Bright 16K champagne plating. Reflect a neutral studio environment,
// including the rear and the floor, rather than an almost black room.
// Color is a visual target, not a measured alloy spectrum.
vec3 plated16kReflection(vec3 ray, bool nose){
 vec3 tint=srgb(vec3(.93,.82,.62));
 float key=studioPanel(ray,vec3(-.71,.62,1.),vec2(.23,.48),.085);
 float fill=studioPanel(ray,vec3(.90,.22,.76),vec2(.17,.40),.09);
 float rear=studioPanel(ray,vec3(.15,.40,-1.),vec2(.38,.48),.14);
 float sky=softbox(ray,vec3(-.35,.85,.5),2.);
 float floorBounce=softbox(ray,vec3(.25,-.8,.25),2.);
 // Bright neutral bounce prevents the tiny nose and rear clip turning brown.
 float env=(nose?.76:.68)+.18*sky+.10*floorBounce;
 float panel=.38*key+.26*fill+.20*rear;
 float glint=(nose?.14:.075)*softbox(ray,vec3(-.45,.65,1.),24.);
 vec3 reflected=tint*(env+panel);
 // Near-white softbox accents, while the broad reflection remains gold.
 return reflected+vec3(.12,.115,.10)*panel+vec3(glint);
}

void main(){
 vec3 n=normalize(N),v=vec3(0.,0.,1.);
 if(!gl_FrontFacing)n=-n;
 vec3 r=reflect(-v,n);
 float m=hardware?1.:noseCoverage(orig);
 if(hardware||m>=1.){
  outColor=vec4(pow(clamp(plated16kReflection(r,!hardware),0.,1.),vec3(1./2.2)),1.);
  return;
 }
 vec3 paint=mix(base,texture(artwork,U).rgb,smoothstep(.62,1.18,orig.z));
 vec3 rgb=glazedEnamel(srgb(paint),n,r);
 if(m>0.)rgb=mix(rgb,plated16kReflection(r,true),m);
 outColor=vec4(pow(clamp(rgb,0.,1.),vec3(1./2.2)),1.);
}`;

let modelRequest;
function loadModel() {
  if (!modelRequest) {
    modelRequest = fetch(new URL('./assets/cat6-preview.glb', import.meta.url))
      .then(response => {
        if (!response.ok) throw Error('CAT6 model unavailable');
        return response.arrayBuffer();
      })
      .then(bytes => {
        const header = new DataView(bytes);
        if (header.getUint32(0, true) !== 0x46546c67 || header.getUint32(4, true) !== 2)
          throw Error('Invalid CAT6 GLB');
        const jsonSize = header.getUint32(12, true);
        const model = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, jsonSize)));
        const dataStart = 28 + jsonSize;
        function read(index, Type, width) {
          const field = model.accessors[index];
          const view = model.bufferViews[field.bufferView];
          return new Type(bytes, dataStart + (view.byteOffset || 0) + (field.byteOffset || 0), field.count * width);
        }
        return model.meshes.map(({primitives: [primitive]}) => {
          const fields = primitive.attributes;
          return {
            position: read(fields.POSITION, Float32Array, 3).map(metres => metres * 1000),
            normal: read(fields.NORMAL, Float32Array, 3),
            uv: read(fields.TEXCOORD_1 ?? fields.TEXCOORD_0, Float32Array, 2),
            indices: read(primitive.indices, Uint16Array, 1),
          };
        });
      })
      .catch(error => {
        modelRequest = null;
        throw error;
      });
  }
  return modelRequest;
}

// V23-01 QA-only shader variant: same GPU program for A and D, plus exact metal mask.
// Preserve the user-approved D exactly as a QA reference; not a new release candidate.
const referenceDShader=fragmentShader.replace('float diffuse=.89+.26*key+.12*fill;','float diffuse=.92+.23*key+.12*fill;');
// V23-02 coat-only study: horizontal overhead strip, not a new customer renderer.
// The default, original D reference, diffuse light, metal and artwork stay intact.
const coatStudyShader=fragmentShader
  .replace('vec3(-.59,.72,1.),vec2(.235,.46),.060','vec3(-.18,.82,1.),vec2(.39,.105),.037')
  .replace('float coatLight=.37*mainPanel+.12*fillPanel+.035*bounce;','float coatLight=.39*mainPanel+.12*fillPanel+.035*bounce;');
const diagnosticShader=fragmentShader
  .replace('uniform bool hardware;', 'uniform bool hardware;uniform int qaMode;')
  .replace('vec3 glazedEnamel(vec3 albedo,vec3 normal,vec3 ray){', `vec3 originalEnamel(vec3 albedo,vec3 normal,vec3 ray){
 float key=max(dot(normal,normalize(vec3(-.5,.8,1.))),0.);
 float fill=max(dot(normal,normalize(vec3(.9,-.1,.4))),0.);
 float diffuse=.78+.18*key+.12*fill;
 float grazing=pow(1.-clamp(normal.z,0.,1.),5.);
 float reflection=.04+.96*grazing;
 float mainPanel=studioPanel(ray,vec3(-.71,.62,1.),vec2(.165,.40),.085);
 float fillPanel=studioPanel(ray,vec3(.90,.22,.76),vec2(.095,.34),.052);
 float bounce=softbox(ray,vec3(-.3,.95,1.),4.);
 float coatLight=.35*mainPanel+.15*fillPanel+.035*bounce;
 return albedo*diffuse*(1.-.22*reflection)+vec3(coatLight*(1.+.35*grazing)+.065*grazing);
}
vec3 glazedEnamel(vec3 albedo,vec3 normal,vec3 ray){`)
  .replace('if(hardware||m>=1.){','if(qaMode==2){outColor=hardware?vec4(0.,0.,1.,1.):(m>=1.?vec4(1.,0.,0.,1.):(m<=0.?vec4(0.,1.,0.,1.):vec4(1.,0.,1.,1.)));return;}\n if(hardware||m>=1.){')
  .replace('vec3 rgb=glazedEnamel(srgb(paint),n,r);','vec3 rgb=qaMode==1?originalEnamel(srgb(paint),n,r):glazedEnamel(srgb(paint),n,r);');

// V24-04: user-calibrated pearl height, centered row on CAT6 X=0.
// Retain V1.7 scale, spacing and V23-04b depth; preview coordinates, not measured attachments.
export const productPresentation=Object.freeze({background:'#E7E2DB',radius:.628,spacing:1.284,offsetX:0,y:-4.57,z:2.60});
// V23-04b: bottom-view feedback places the row about one model mm rearward.
 // The old depth is only available for fixed-size QA comparison, never customer rendering.
// V24 preview concept only: straight bare post, no clutch, no claim of alloy or measured size.
export const studSpec=Object.freeze({x:0,y:1.6,diameter:.8,length:9,embed:.15});
export const placementLimits=Object.freeze({studX:[-1.5,1.5],studY:[-.5,2.5],pearlX:[-1.5,1.5],pearlY:[-5.8,-3.5],pearlZ:[1.4,3.8]});
export function defaultPlacement(){return {studX:studSpec.x,studY:studSpec.y,pearlX:productPresentation.offsetX,pearlY:productPresentation.y,pearlZ:productPresentation.z}}
export function studGeometry(head,spec=studSpec){
 const {x,y,diameter,length,embed}=spec,p=head.position,idx=head.indices;
 // Intersect the actual CAT6 rear surface with a Z-directed line at the mounting point.
 let rear=Infinity;
 for(let i=0;i<idx.length;i+=3){
  const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3;
  const ax=p[a],ay=p[a+1],bx=p[b],by=p[b+1],cx=p[c],cy=p[c+1];
  const d=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);if(Math.abs(d)<1e-8)continue;
  const u=((by-cy)*(x-cx)+(cx-bx)*(y-cy))/d,v=((cy-ay)*(x-cx)+(ax-cx)*(y-cy))/d,w=1-u-v;
  if(Math.min(u,v,w)>=-1e-6)rear=Math.min(rear,u*p[a+2]+v*p[b+2]+w*p[c+2]);
 }
 if(!Number.isFinite(rear))throw Error('Stud mount is outside CAT6');
 const position=[],normal=[],uv=[],indices=[],n=32,r=diameter/2,start=rear+embed,tip=rear-length;
 // Closed cylinder, gently rounded end via a short bevel. No backing geometry.
 const rings=[[start,r,0,1],[start,r,1,0],[tip+.16,r,1,0],[tip,r*.60,.65,-.76],[tip,0,0,-1]];
 for(const [z,rad,nr,nz] of rings)for(let i=0;i<=n;i++){const t=2*Math.PI*i/n,c=Math.cos(t),s=Math.sin(t);position.push(x+rad*c,y+rad*s,z);normal.push(nr*c,nr*s,nz);uv.push(i/n,0)}
 for(let j=0;j<rings.length-1;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i,b=a+n+1;indices.push(a,b,a+1,a+1,b,b+1)}
 // Close the embedded end independently, with a flat +Z normal.
 const center=position.length/3;position.push(x,y,start);normal.push(0,0,1);uv.push(.5,.5);
 for(let i=0;i<n;i++)indices.push(center,i,i+1);
 return {position:new Float32Array(position),normal:new Float32Array(normal),uv:new Float32Array(uv),indices:new Uint16Array(indices),rear,tip};
}
function pearlMeshes(previousDepth=false,presentation=productPresentation){
 const {radius:r,spacing,offsetX,y:cy,z}=presentation,cz=previousDepth?3.60:z;
 return [-spacing,0,spacing].map(offset=>{
  const cx=offset+offsetX,position=[],normal=[],uv=[],indices=[],rings=24,slices=32;
  for(let j=0;j<=rings;j++){const theta=Math.PI*j/rings;for(let i=0;i<=slices;i++){const phi=2*Math.PI*i/slices,x=Math.sin(theta)*Math.cos(phi),y=Math.cos(theta),z=Math.sin(theta)*Math.sin(phi);position.push(cx+r*x,cy+r*y,cz+r*z);normal.push(x,y,z);uv.push(i/slices,j/rings)}}
  for(let j=0;j<rings;j++)for(let i=0;i<slices;i++){const a=j*(slices+1)+i,b=a+slices+1;indices.push(a,a+1,b,a+1,b+1,b)}
  return {position:new Float32Array(position),normal:new Float32Array(normal),uv:new Float32Array(uv),indices:new Uint16Array(indices)};
 });
}
// Separate opt-in program leaves the verified head/legacy shaders untouched.
function productShader(source){return source
 .replace('uniform bool hardware;', 'uniform bool hardware;uniform bool pearl;uniform bool pearlMask;')
 .replace('float m=hardware?1.:noseCoverage(orig);',`if(pearlMask){outColor=pearl?vec4(0.,1.,1.,1.):vec4(0.,0.,0.,1.);return;}
 if(pearl){float key=max(dot(n,normalize(vec3(-.5,.8,1.))),0.);float panel=studioPanel(r,vec3(-.71,.62,1.),vec2(.24,.33),.08);float fill=studioPanel(r,vec3(.8,.2,1.),vec2(.14,.25),.07);float edge=pow(1.-abs(n.z),2.);vec3 color=srgb(vec3(.95,.94,.91))*(.54+.32*key)+vec3(.26*panel+.10*fill)+vec3(.025,.039,.06)*edge;outColor=vec4(pow(clamp(color,0.,1.),vec3(1./2.2)),1.);return;}
 float m=hardware?1.:noseCoverage(orig);`);}
function linkProgram(gl, sourceFragment=fragmentShader) {
  const program = gl.createProgram();
  try {
    for (const [type, source] of [[gl.VERTEX_SHADER, vertexShader], [gl.FRAGMENT_SHADER, sourceFragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        const message = gl.getShaderInfoLog(shader);
        gl.deleteShader(shader);
        throw Error(message);
      }
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    return program;
  } catch (error) {
    gl.deleteProgram(program);
    throw error;
  }
}

async function decodeArtwork(svg) {
  const url = URL.createObjectURL(new Blob([svg], {type: 'image/svg+xml;charset=utf-8'}));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Independent non-overlapping viewports share the same GPU buffers and material.
export function previewRects(width,height,pair){
 if(!pair)return [[0,0,width,height]];
 const left=Math.floor(width/2);return [[0,0,left,height],[left,0,width-left,height]];
}

export function createPreview(canvas, onUnavailable, config={}) {
  const gl = canvas.getContext('webgl2', {antialias: true, alpha: false, preserveDrawingBuffer: !!config.fixedSize});
  if (!gl) throw Error('WebGL 2 unavailable');

  const diagnostic=config.diagnostic===true;
  if(diagnostic&&!config.fixedSize){gl.getExtension('WEBGL_lose_context')?.loseContext();throw Error('Diagnostics require fixedSize')}
  let qaMode=0,pearlMask=false,pearls=config.pearls===true,background=config.background,hardware='clip',studTip=null;
  const enableStud=config.enableStud===true&&!config.headOnly;
  const calibration=config.calibration===true&&enableStud&&!diagnostic;
  let placement=defaultPlacement(),headGeometry=null;
  const currentStud=()=>calibration?{...studSpec,x:placement.studX,y:placement.studY}:studSpec;
  if(enableStud&&config.hardware==='stud')hardware='stud';
  const product=config.product===true||pearls||enableStud;
  const coatStudy=config.coatStudy===true;
  if(coatStudy&&(!config.fixedSize||config.headOnly!==true||diagnostic||product||config.referenceD===true)){gl.getExtension('WEBGL_lose_context')?.loseContext();throw Error('Coat study requires fixed-size head-only QA')}
  const source=diagnostic?diagnosticShader:(config.referenceD===true?referenceDShader:coatStudy?coatStudyShader:fragmentShader);
  let program;try{program=linkProgram(gl,product?productShader(source):source)}catch(error){gl.getExtension('WEBGL_lose_context')?.loseContext();throw error}
  const handles = Object.fromEntries(['angle', 'aspect', 'zoom', 'base', 'hardware', 'artwork', 'qaMode','pearl','pearlMask']
    .map(name => [name, gl.getUniformLocation(program, name)]));
  const createTexture=()=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t;};
  const entries=[0,1].map(()=>({texture:createTexture(),base:[1,1,1],yaw:0,pitch:0,zoom:1}));
  let pair=false,linked=true,active=0;
  gl.enable(gl.DEPTH_TEST);

  let meshes = [];
  const buffers = [];
  let frame = 0;
  let disposed = false;
  let artworkRevision = 0;
  const input = new AbortController();
  const options = {signal: input.signal};
  const pointers = new Map();

  function draw() {
    frame = 0;
    if (disposed || !meshes.length || (!config.fixedSize&&(!canvas.clientWidth||!canvas.clientHeight))) return;
    const pixelRatio = Math.min(globalThis.devicePixelRatio || 1, 2);
    const width = config.fixedSize?config.fixedSize[0]:Math.max(pair?2:1,Math.round(canvas.clientWidth * pixelRatio));
    const height = config.fixedSize?config.fixedSize[1]:Math.max(1,Math.round(canvas.clientHeight * pixelRatio));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0, 0, width, height);
    const bg=background==='linen'?[231,226,219]:[189,182,173];const mask=qaMode===2||pearlMask;gl.clearColor(mask?0:bg[0]/255,mask?0:bg[1]/255,mask?0:bg[2]/255,1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(program);
    gl.uniform1i(handles.artwork, 0);
    if(diagnostic)gl.uniform1i(handles.qaMode,qaMode);
    if(product)gl.uniform1i(handles.pearlMask,pearlMask?1:0);
    for(const [index,rect] of previewRects(width,height,pair).entries()){
      const e=entries[index], [x,y,w,h]=rect;
      gl.viewport(x,y,w,h);
      gl.uniform2f(handles.angle,e.yaw,e.pitch);
      gl.uniform2f(handles.aspect,Math.min(1,h/w),Math.min(1,w/h));
      let fitZoom=e.zoom;
      if(enableStud&&hardware==='stud'&&studTip!==null){
       const spec=currentStud(),x=spec.x,y=spec.y,z=studTip,c=Math.cos(e.yaw),s=Math.sin(e.yaw),px=c*x+s*z,pz=-s*x+c*z,py=Math.cos(e.pitch)*y-Math.sin(e.pitch)*pz;
       const extent=Math.max((Math.abs(px)+.4)*Math.min(1,h/w),(Math.abs(py)+.4)*Math.min(1,w/h));
       if(extent>0)fitZoom=Math.min(fitZoom,7.5/extent);
      }
      gl.uniform1f(handles.zoom,fitZoom);
      gl.uniform3fv(handles.base,e.base);
      gl.bindTexture(gl.TEXTURE_2D,e.texture);
      for(const [part,mesh] of meshes.entries()){
        if(config.headOnly===true&&part>=1)continue;
        const isStud=enableStud&&part===meshes.length-1;
        if(part===1&&hardware==='stud'||isStud&&hardware!=='stud')continue;
        if(part>=2&&!isStud&&!pearls)continue;
        if(product)gl.uniform1i(handles.pearl,part>=2&&!isStud?1:0);
        gl.uniform1i(handles.hardware,part===1||isStud?1:0);
        gl.bindVertexArray(mesh.vao);
        gl.drawElements(gl.TRIANGLES,mesh.count,gl.UNSIGNED_SHORT,0);
      }
    }
  }

  function schedule() {
    if (!disposed && !frame) frame = requestAnimationFrame(draw);
  }

  function attachBuffer(target, array) {
    const buffer = gl.createBuffer();
    buffers.push(buffer);
    gl.bindBuffer(target, buffer);
    gl.bufferData(target, array, gl.STATIC_DRAW);
    return buffer;
  }

  async function setArtworks(artworks) {
    if(!Array.isArray(artworks)||artworks.length<1||artworks.length>2||artworks.some(a=>!/^#[0-9a-f]{6}$/i.test(a.color)))throw Error('Invalid artwork');
    const revision = ++artworkRevision;
    const [parts, images] = await Promise.all([loadModel(), Promise.all(artworks.map(a=>decodeArtwork(a.svg)))]);
    if (disposed || revision !== artworkRevision) return;
    if (!meshes.length) {
      const geometry=product?[...parts,...pearlMeshes(config.fixedSize&&config.previousPearlDepth===true)]:[...parts];
      if(enableStud){if(parts.length!==2)throw Error('Unexpected CAT6 mesh layout');if(calibration)headGeometry=parts[0];const stud=studGeometry(parts[0]);studTip=stud.tip;geometry.push(stud)}
      meshes = geometry.map(({position, normal, uv, indices}) => {
        const vao = gl.createVertexArray();
        gl.bindVertexArray(vao);
        let positionBuffer=null;
        for (const [location, array, width] of [[0, position, 3], [1, normal, 3], [2, uv, 2]]) {
          const buffer=attachBuffer(gl.ARRAY_BUFFER, array);if(location===0)positionBuffer=buffer;
          gl.enableVertexAttribArray(location);
          gl.vertexAttribPointer(location, width, gl.FLOAT, false, 0, 0);
        }
        attachBuffer(gl.ELEMENT_ARRAY_BUFFER, indices);
        return {vao, count: indices.length, positionBuffer};
      });
    }
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
    for(const [i,image] of images.entries()){
      const e=entries[i];gl.bindTexture(gl.TEXTURE_2D,e.texture);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);gl.generateMipmap(gl.TEXTURE_2D);
      if(gl.getError()!==gl.NO_ERROR)throw Error('CAT6 texture unavailable');
      e.base=[1,3,5].map(offset=>parseInt(artworks[i].color.slice(offset,offset+2),16)/255);
    }
    pair=artworks.length===2;active=0;schedule();
  }
  // Calibration only: replace positions in existing GPU buffers, without changing
  // normals, UVs, artwork, sizes, topology, production constants or GPU context.
  function setCalibration(next){
    if(!calibration||!headGeometry||meshes.length!==6||disposed)throw Error('Calibration not ready');
    const p={...placement,...next};
    for(const [key,[min,max]] of Object.entries(placementLimits)){if(!Number.isFinite(p[key])||p[key]<min||p[key]>max)throw Error('Out of range: '+key)}
    const stud=studGeometry(headGeometry,{...studSpec,x:p.studX,y:p.studY});
    const pearls=pearlMeshes(false,{...productPresentation,offsetX:p.pearlX,y:p.pearlY,z:p.pearlZ});
    for(const [i,mesh] of [...pearls,stud].entries()){
      gl.bindBuffer(gl.ARRAY_BUFFER,meshes[i+2].positionBuffer);
      gl.bufferSubData(gl.ARRAY_BUFFER,0,mesh.position);
    }
    placement=Object.fromEntries(Object.keys(placementLimits).map(k=>[k,p[k]]));studTip=stud.tip;schedule();
    return { ...placement,rear:stud.rear,tip:stud.tip };
  }
  function setArtwork(svg,color){return setArtworks([{svg,color}])}
  function setLinked(yes){linked=!!yes;if(linked&&pair){const a=entries[active],b=entries[1-active];b.yaw=a.yaw;b.pitch=a.pitch;b.zoom=a.zoom;}schedule()}
  function setActive(i){active=pair&&i===1?1:0}
  function setPose(yaw,pitch,zoom){for(const e of entries){e.yaw=yaw;e.pitch=Math.max(-Math.PI/2,Math.min(Math.PI/2,pitch));e.zoom=Math.max(.65,Math.min(1.75,zoom))}schedule()}
  function capture(){if(disposed||!meshes.length||gl.isContextLost())throw Error('3D unavailable');cancelAnimationFrame(frame);draw();const out=document.createElement('canvas');out.width=canvas.width;out.height=canvas.height;const ctx=out.getContext('2d');if(!ctx)throw Error('Capture unavailable');ctx.drawImage(canvas,0,0);return out;}

  function reset() {
    setPose(0,0,1);
  }

  function rotate(dx, dy) {
    for(const e of pair&&linked?entries:[entries[active]]){e.yaw+=dx;e.pitch=Math.max(-Math.PI/2,Math.min(Math.PI/2,e.pitch+dy));}
    schedule();
  }

  function magnify(factor) {
    if(!Number.isFinite(factor)||factor<=0)return;for(const e of pair&&linked?entries:[entries[active]])e.zoom=Math.max(.65,Math.min(1.75,e.zoom*factor));
    schedule();
  }

  function distance() {
    const [a, b] = pointers.values();
    return Math.hypot(a[0] - b[0], a[1] - b[1]);
  }

  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0 || pointers.size === 2) return;
    if(!pointers.size){const rect=canvas.getBoundingClientRect();setActive(event.clientX>=rect.left+rect.width/2?1:0)}
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, [event.clientX, event.clientY]);
  }, options);
  canvas.addEventListener('pointermove', event => {
    const old = pointers.get(event.pointerId);
    if (!old) return;
    const isPinch = pointers.size === 2;
    const previousDistance = isPinch ? distance() : 0;
    pointers.set(event.pointerId, [event.clientX, event.clientY]);
    if (previousDistance) magnify(distance()/previousDistance);
    else if (!isPinch) rotate((event.clientX-old[0])*.009, (event.clientY-old[1])*.009);
  }, options);
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(name, event => pointers.delete(event.pointerId), options);
  }
  canvas.addEventListener('wheel', event => {
    event.preventDefault();
    if(!pointers.size){const rect=canvas.getBoundingClientRect();setActive(event.clientX>=rect.left+rect.width/2?1:0)}
    magnify(Math.exp(-event.deltaY*.001));
  }, {...options, passive: false});
  canvas.addEventListener('keydown', event => {
    const commands = {
      ArrowLeft: () => rotate(-.15, 0), ArrowRight: () => rotate(.15, 0),
      ArrowUp: () => rotate(0, -.15), ArrowDown: () => rotate(0, .15),
      '+': () => magnify(1.1), '-': () => magnify(1/1.1), Home: reset,
    };
    if (!Object.hasOwn(commands, event.key)) return;
    event.preventDefault();
    commands[event.key]();
  }, options);
  canvas.addEventListener('webglcontextlost', onUnavailable, options);
  const resize = config.fixedSize?null:new ResizeObserver(schedule);
  resize?.observe(canvas);

  return {
    setArtwork,setArtworks,setLinked,setActive,setPose,capture,
    ...(calibration?{setCalibration}:{}),
    ...(enableStud?{setHardware(value){if(!['clip','stud'].includes(value))throw Error('Unknown hardware');hardware=value;schedule()}}:{}),
    setBackground(value){if(!['same','linen'].includes(value))throw Error('Unknown background');background=value;schedule()},
    ...(product?{setPearls(value){pearls=Boolean(value);schedule()},capturePearlMask(){if(!config.fixedSize)throw Error('Mask requires fixedSize');pearlMask=true;try{return capture()}finally{pearlMask=false;draw()}}}:{}),
    ...(diagnostic?{captureDiagnostic(mode){if(![0,1,2].includes(mode))throw Error('Unknown diagnostic mode');qaMode=mode;try{return capture()}finally{qaMode=0;draw()}}}:{}),
    reset,
    dispose() {
      if(disposed)return;
      disposed = true;
      input.abort();
      resize?.disconnect();
      cancelAnimationFrame(frame);
      for (const {vao} of meshes) gl.deleteVertexArray(vao);
      for (const buffer of buffers) gl.deleteBuffer(buffer);
      for(const e of entries)gl.deleteTexture(e.texture);
      gl.deleteProgram(program);
      // A preview owns its canvas; explicitly release GPU resources on close/export.
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}

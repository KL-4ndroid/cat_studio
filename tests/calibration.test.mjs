import {bucketRegion} from '../cat-calibration-bucket.mjs';
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {inspirationCatalog,loadOriginalInspirationCatalog,loadInspirationCatalog} from '../cat-inspiration-v1.mjs';import {original,regions,preview,validRows,delta,nearest,sample,deltaLab,hexToHsl,hslToHex,transformPoints,setPoint,validPoints,newPattern,rowOp} from '../cat-calibration-core.mjs';import {renderCalibration} from '../cat-calibration-renderer.mjs';
const p=[{id:'cream',name:'奶油白',hex:'#F3E9DA'},{id:'rust',name:'焦糖',hex:'#A36348'},{id:'yellow',name:'蜜黃',hex:'#E4B52D'},{id:'off',name:'停用',hex:'#FFFFFF',enabled:false}];
test('19 recipes render using CAT6 with separate display/pigment values',()=>{for(const item of inspirationCatalog){const st=original(item,p),r=regions(item,st,p);r[0].displayHex='#ABCDEF';const before=JSON.stringify({st,p});assert(validRows(r,regions(item,st,p),p));const d=preview(st,p,r);const svg=renderCalibration(d.state,d.palette,{},true);assert(svg.includes('#ABCDEF'));assert(svg.includes('data-cat-nose'));assert(svg.includes('data-pearl2d'));assert.equal(preview(st,p,r,false).state.cols[0],r[0].pigmentId);assert.equal(JSON.stringify({st,p}),before)}});
test('sampling transparency and candidate sorting',()=>{const a=new Uint8ClampedArray(9*9*4);for(let i=0;i<a.length;i+=4)a.set([160,100,60,255],i);a.set([255,255,255,255],0);assert.equal(sample(a,9,9,4,4),'#A0643C');assert.equal(sample(new Uint8ClampedArray(a.length),9,9,4,4),null);assert.equal(delta('#FFFFFF','#FFFFFF'),0);assert.equal(nearest('#A36348',p)[0].id,'rust');assert(!nearest('#FFFFFF',p).some(x=>x.id==='off'))});
test('CAT6 renderer snapshot stays aligned to customer source',()=>{const s=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8'),r=fs.readFileSync(new URL('../cat-calibration-renderer.mjs',import.meta.url),'utf8');for(const [a,b] of [['const headPath=','function syncPearlSwitch2D('],['function paintCat(','function renderPreview('],['function seamPath(','function esc(']])assert(r.includes(s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)+1))))});

test('CIEDE2000 published reference Lab pairs, symmetry and neutral colors',()=>{for(const [a,b,expected] of [[[50,2.6772,-79.7751],[50,0,-82.7485],2.0425],[[50,3.1571,-77.2803],[50,0,-82.7485],2.8615],[[50,2.8361,-74.02],[50,0,-82.7485],3.4412],[[50,-1.3802,-84.2814],[50,0,-82.7485],1],[[50,0,0],[50,-1,2],2.3669],[[50,2.49,-.001],[50,-2.49,.0011],7.2195]]){assert(Math.abs(deltaLab(a,b)-expected)<.0001);assert(Math.abs(deltaLab(b,a)-expected)<.0001)}assert.equal(delta('#808080','#808080'),0);assert(Number.isFinite(delta('#000000','#FFFFFF')))});
test('HSL roundtrip and boundary handling',()=>{for(const h of ['#000000','#FFFFFF','#ABCDEF','#A36348','#00FF00','#F300D0','#808080'])assert.equal(hslToHex(...hexToHsl(h)),h);assert.equal(hslToHex(360,100,50),'#FF0000');assert.equal(hslToHex(120,100,50),'#00FF00');assert.equal(hslToHex(240,100,50),'#0000FF')});

test('geometry changes remain independent of pigment and original recipe, V1.1 rows compatible',()=>{for(const item of inspirationCatalog){const st=original(item,p),rows=regions(item,st,p),before=JSON.stringify(st);assert(validRows(rows,regions(item,st,p),p));const op=st.drawing[0];rows[1].points=transformPoints(op.points,{dx:2,dy:-3,sx:1.1,angle:5});assert(validRows(rows,regions(item,st,p),p));const d=preview(st,p,rows,false);assert.deepEqual(d.state.drawing[0].points,rows[1].points);assert.equal(d.state.drawing[0].color,rows[1].pigmentId);assert.equal(JSON.stringify(st),before);rows[1].points=[[NaN,0]];assert(!validRows(rows,regions(item,st,p),p))}});
test('transform and control-point validation',()=>{const p=[[0,0],[10,10]];assert.deepEqual(transformPoints(p,{dx:2,dy:-2}),[[2,-2],[12,8]]);assert.deepEqual(transformPoints(p,{angle:90}),[[10,0],[0,10]]);assert.deepEqual(setPoint(p,1,12.04,8.06),[[0,0],[12,8.1]]);assert.deepEqual(p,[[0,0],[10,10]]);assert.throws(()=>transformPoints(p,{dx:1000}));assert.throws(()=>setPoint(p,0,NaN,0));assert(!validPoints([]))});

test('append brush, shape and erase; delete original and retain V1.2a compatible rows',()=>{const item=inspirationCatalog[0],st=original(item,p),base=regions(item,st,p),r=structuredClone(base);r[1].deleted=true;r.push(newPattern('brush',[[45,50],[60,60]],6,p[1],'新筆畫'),newPattern('shape',[[40,50],[55,50],[55,65]],2,p[2],'新色塊'),newPattern('erase',[[45,50]],4,p[0],'擦除'));assert(validRows(r,base,p));const d=preview(st,p,r,false);assert.equal(d.state.drawing.length,st.drawing.length+2);assert.deepEqual(d.state.drawing.slice(-3).map(o=>o.tool),['brush','shape','erase']);assert.equal(d.state.drawing.at(-2).color,'yellow');assert.equal(rowOp(st,r,r.length-1).tool,'erase');assert(!validRows([{...r[0],deleted:true},...r.slice(1)],base,p));assert.throws(()=>newPattern('shape',[[1,1]],2,p[0],'bad'));assert(validRows(base,base,p));assert.equal(st.drawing.length,base.length-1)});

test('bucket fills only closed region, detects gaps, labels and holes',()=>{const w=20,h=20,g=new Int16Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(!x||!y||x===w-1||y===h-1)g[y*w+x]=-1;for(let x=4;x<=14;x++){g[4*w+x]=1;g[14*w+x]=2}for(let y=4;y<=14;y++){g[y*w+4]=3;g[y*w+14]=4}const before=g.slice(),r=bucketRegion(g,w,h,9,9);assert.equal(r.kind,'fill');assert.equal(r.area,81);assert.equal(r.points.length,4);assert.deepEqual(g,before);assert.deepEqual(bucketRegion(g,w,h,4,9),{kind:'recolor',row:3});assert.equal(bucketRegion(g,w,h,1,1).reason,'open');assert.equal(bucketRegion(g,w,h,0,0).reason,'outside');g[4*w+4]=0;assert.equal(bucketRegion(g,w,h,9,9).reason,'open');g[4*w+4]=1;g[9*w+9]=5;assert.equal(bucketRegion(g,w,h,8,8).reason,'complex');g[9*w+9]=0;g[4*w+9]=0;assert.equal(bucketRegion(g,w,h,9,9).reason,'open')});
test('bucket tiny region and ambiguous isolated island are rejected without mutating labels',()=>{
 const w=15,h=15,a=new Int16Array(w*h).fill(1);a[7*w+7]=0;const before=a.slice();assert.deepEqual(bucketRegion(a,w,h,7,7,3),{kind:'reject',reason:'tiny'});assert.deepEqual(a,before);
 const g=new Int16Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(!x||!y||x===w-1||y===h-1)g[y*w+x]=1;g[7*w+7]=2;const saved=g.slice();assert.deepEqual(bucketRegion(g,w,h,5,5,3),{kind:'reject',reason:'complex'});assert.deepEqual(g,saved);
});

const photoManifest={version:1,photos:inspirationCatalog.map(({id})=>({id,file:'cat-'+id+'.png',width:256,height:280,sha256:'a'.repeat(64),bytes:100}))};
function photoFetcher(feed,manifest=photoManifest){return async url=>url.includes('manifest.json')?{ok:true,json:async()=>manifest}:feed===null?{ok:false}:{ok:true,json:async()=>feed};}
test('display photo visibility keeps all 19 original calibration images independent',async()=>{
 const feed={items:[{id:'02',revision:3,sha256:'a'.repeat(64)}],hiddenIds:['01']};
 const display=await loadInspirationCatalog(photoFetcher(feed));
 assert.equal(display.length,19);assert.equal(display[0].photo,null);assert.equal(display[1].photo,'/api/studio?action=display-photo&id=02&revision=3');
 const original=await loadOriginalInspirationCatalog(async url=>{assert(url.includes('manifest.json'));return {ok:true,json:async()=>photoManifest}});
 assert.equal(original.length,19);assert(original.every(x=>x.photo==='./inspiration-assets/cat-'+x.id+'.png'));
 assert(inspirationCatalog.every(x=>x.photo===null));
});
test('public display photos fail closed on invalid or unavailable visibility feed',async()=>{
 for(const feed of [null,{items:[]},{items:[],hiddenIds:['01','01']},{items:[],hiddenIds:['../']},{items:[{id:'02',revision:3,sha256:'a'.repeat(64)}],hiddenIds:['02']}]){const rows=await loadInspirationCatalog(photoFetcher(feed));assert.equal(rows.length,19);assert(rows.every(x=>x.photo===null));}
 const visible=await loadInspirationCatalog(photoFetcher({items:[],hiddenIds:[]}));assert(visible.every(x=>x.photo==='./inspiration-assets/cat-'+x.id+'.png'));
});

import {reference,colorDifference,photoSpread,paletteChangeReport} from '../cat-palette-reference-v1.mjs';
test('COLOR-FINAL digital color metrics preserve signed changes and measured reference separation',()=>{
 const a=colorDifference('#005DFA','#0011FA'),b=colorDifference('#DE182F','#EB0000');
 assert.deepEqual(a.rgb,[0,-76,0]);assert.deepEqual(b.rgb,[13,-24,-47]);
 assert.equal(a.deltaE,delta('#005DFA','#0011FA'));assert(a.lab[0]<0);
 assert.equal(colorDifference('#FFFFFF','#FFFFFF').deltaE,0);
 assert.throws(()=>colorDifference('#BAD','#FFFFFF'));
 const ref=reference('571'),spread=photoSpread(ref.photos);
 assert.equal(spread.count,3);assert(spread.max>=spread.mean&&spread.mean>0);
 assert.equal(photoSpread(['#FFFFFF','#FFFFFF']).mean,0);assert.equal(photoSpread(['#FFFFFF']),null);assert.equal(photoSpread(['#FFFFFF','bad']),null);
 assert.equal(reference('unknown'),null);
});
test('COLOR-FINAL review excludes structural-only changes from mean, includes disabled color edits and leaves inputs untouched',()=>{
 const before=[{id:'a',code:'571',name:'藍',hex:'#005DFA',enabled:true},{id:'b',code:'546',name:'紅',hex:'#DE182F',enabled:true},{id:'c',code:'W01',name:'白',hex:'#FFFFFF',enabled:true},{id:'d',code:'080',name:'灰',hex:'#888888',enabled:true}];
 const palette=[{...before[0]},{...before[1],enabled:false},{...before[3],enabled:false},{id:'e',code:'P01',name:'紫',hex:'#AA99BB',enabled:true}];
 const draft=new Map([['a','#0011FA'],['b','#EB0000']]),snapshot=JSON.stringify({before,palette,draft:[...draft]});
 const r=paletteChangeReport(before,palette,draft);assert.equal(r.rows.length,5);assert.equal(r.changedColors,2);
 assert.deepEqual(r.rows.map(x=>x.kind),['color','disabled','disabled','added','removed']);assert.equal(r.mean,(delta('#005DFA','#0011FA')+delta('#DE182F','#EB0000'))/2);
 assert.equal(r.rows[2].deltaE,null);assert.equal(r.rows[3].deltaE,null);assert.equal(r.rows[4].deltaE,null);
 assert.equal(JSON.stringify({before,palette,draft:[...draft]}),snapshot);
 assert.deepEqual(paletteChangeReport(before,before,new Map()),{rows:[],changedColors:0,mean:null,max:null});
});

import {comparePhotoSamples} from '../cat-palette-reference-v1.mjs';
test('COLOR-02 distinct-photo samples, actual medoid and deterministic tie',()=>{
 const input=[{index:2,hex:'#777777'},{index:0,hex:'#555555'},{index:1,hex:'#666666'}],snapshot=JSON.stringify(input);
 const result=comparePhotoSamples(input);assert.equal(result.representative.hex,'#666666');assert.equal(result.representative.index,1);assert.equal(result.spread.count,3);assert.equal(JSON.stringify(input),snapshot);
 assert.equal(comparePhotoSamples(input.slice(0,2)).representative,null);assert.equal(comparePhotoSamples([]).spread,null);
 assert.equal(comparePhotoSamples(input.map(s=>({...s,hex:'#000000'}))).representative.index,0);
 assert.throws(()=>comparePhotoSamples([input[0],input[0]]));assert.throws(()=>comparePhotoSamples([{index:3,hex:'#FFFFFF'}]));assert.throws(()=>comparePhotoSamples([{index:0,hex:'#BAD'}]));
});

import {calibrationColorAudit} from '../cat-calibration-core.mjs';
test('COLOR-03 saved color audit excludes erasures, deleted rows and missing samples from measured average',()=>{
 const st=original(inspirationCatalog[0],p),rows=regions(inspirationCatalog[0],st,p);
 rows[0].sampleHex='#FFFFFF';rows[0].displayHex='#F0E9DA';
 rows[1].deleted=true;rows[1].sampleHex='#000000';
 rows.push({...newPattern('erase',[[45,50]],4,p[0],'擦除'),sampleHex:'#000000'},newPattern('brush',[[45,50],[60,60]],6,p[1],'筆畫'));
 const model={originalDesign:st,rows,palette:p},before=JSON.stringify(model),a=calibrationColorAudit(model);
 assert.equal(a.total,rows.length-2);assert.equal(a.sampled,1);assert.equal(a.mean,delta('#FFFFFF','#F0E9DA'));assert.equal(a.max,a.mean);assert.equal(a.rows[0].pigmentDifference,delta(p.find(c=>c.id===rows[0].pigmentId).hex,rows[0].displayHex));assert.equal(a.rows.at(-1).displayError,null);assert.equal(JSON.stringify(model),before);
 const unsampled=calibrationColorAudit({...model,rows:rows.map(r=>({...r,sampleHex:null}))});assert.equal(unsampled.sampled,0);assert.equal(unsampled.mean,null);assert.equal(unsampled.max,null);
 assert.throws(()=>calibrationColorAudit({...model,rows:[{...rows[0],sampleHex:'bad'}]}));
});

import {productionColorAudit} from '../cat-production-color-audit.mjs';
test('COLOR-04 order comparison matches stable IDs only, reports changed codes and never substitutes',()=>{
 const design={palette:[{id:'blue',name:'藍',hex:'#005DFA',code:'571'},{id:'red',name:'紅',hex:'#DE182F',code:'546'},{id:'cream',name:'白',hex:'#FFFFFF',code:''}]};
 const ears={left:['blue','cream'],right:['blue','red']},live=[{id:'blue',name:'藍',hex:'#0011FA',code:'571',enabled:false},{id:'red',name:'紅',hex:'#DE182F',code:'547'},{id:'other',name:'白',hex:'#FFFFFF',code:'W01'}],before=JSON.stringify({design,ears,live});
 const snapshot=productionColorAudit(design,ears);assert.equal(snapshot.compared,false);assert.equal(snapshot.needsReview,1);
 const result=productionColorAudit(design,ears,live);assert.equal(result.compared,true);assert.equal(result.needsReview,3);assert.deepEqual(result.rows[0].ears,['left','right']);assert.equal(result.rows[0].code,'571');assert.equal(result.rows[0].hex,'#005DFA');assert.equal(result.rows[0].difference,delta('#005DFA','#0011FA'));assert.deepEqual(result.rows[0].flags,['目前已停用','模擬色已變更']);
 assert.equal(result.rows[1].current,null);assert.equal(result.rows[1].code,'');assert(result.rows[2].flags.includes('顏料編號待核對'));assert.equal(result.rows[2].difference,0);assert.equal(JSON.stringify({design,ears,live}),before);
 assert.throws(()=>productionColorAudit(design,ears,[live[0],live[0]]));assert.throws(()=>productionColorAudit(design,{left:['missing'],right:[]}));
});

import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
const [basePath,headPath,resultPath]=process.argv.slice(2),base=JSON.parse(await fs.readFile(basePath)),head=JSON.parse(await fs.readFile(headPath));
const failures=[],checks=[];
const check=(name,pass,details)=>{checks.push({name,pass,details});if(!pass)failures.push(name)};
check('exact baseline SHA',base.sha==='ab56df5c63d1d44d3ade664ccaba109e0761dd80',base.sha);
check('exact candidate SHA',head.sha===process.env.GITHUB_SHA,head.sha);
for(const g of head.groups){
 const before=base.groups.find(x=>x.w===g.w&&x.condition===g.condition);
 const count=g.condition==='cold'?5:3;
 const samples=head.samples.filter(x=>x.width===g.w&&x.condition===g.condition);
 check('valid all '+g.w+' '+g.condition,g.total===count&&g.valid===count&&before?.valid===count,{before,g});
 check('CLS every sample '+g.w+' '+g.condition,g.absoluteGate&&samples.every(x=>x.metrics.cls<=.1),samples.map(x=>x.metrics?.cls));
 check('LCP same runner '+g.w+' '+g.condition,Number.isFinite(g.lcpMedian)&&Number.isFinite(before?.lcpMedian)&&g.lcpMedian<=2500&&g.lcpMedian<=before.lcpMedian*1.1,{baseline:before?.lcpMedian,candidate:g.lcpMedian});
 check('CTA and overflow '+g.w+' '+g.condition,samples.every(x=>x.valid&&x.cta?.h>=48&&x.cta?.bottom<=x.height+1&&x.overflow===0),samples.map(x=>({cta:x.cta,overflow:x.overflow})));
}
for(const w of [390,1280]){
 const a=base.samples.find(x=>x.width===w&&x.condition==='cold'&&x.iteration===1),b=head.samples.find(x=>x.width===w&&x.condition==='cold'&&x.iteration===1);
 check('unchanged homepage DOM '+w,!!a?.homeMarkupSHA256&&a.homeMarkupSHA256===b?.homeMarkupSHA256,{before:a?.homeMarkupSHA256,after:b?.homeMarkupSHA256});
 const geomKeys=['.site-header','.brand','main.shell','#catB02Home','.b02-hero','.b02-scene','#catB02Title','#catB02Start','.b02-steps','.b02-photos'];
 const delta=geomKeys.map(k=>({node:k,before:a?.geometry?.[k],after:b?.geometry?.[k]}));
 check('unchanged final approved geometry '+w,delta.every(x=>x.before&&x.after&&['x','y','w','h'].every(k=>Math.abs(x.before[k]-x.after[k])<=1)&&x.before.font===x.after.font),delta);
 const wa=base.visual.find(x=>x.width===w),wb=head.visual.find(x=>x.width===w);
 check('WebKit same DOM, CTA and overflow '+w,wa?.valid&&wb?.valid&&wa.homeMarkupSHA256===wb.homeMarkupSHA256&&wb.cta?.h>=48&&wb.cta?.bottom<=wb.height+1&&wb.overflow===0,{baseline:wa?.metrics,candidate:wb?.metrics});
}
check('diagnostic cold and slow no large shifts',head.diagnostic.length===2&&head.diagnostic.every(x=>x.valid&&x.metrics?.cls<=.1),head.diagnostic.map(x=>({name:x.name,cls:x.metrics?.cls,shifts:x.metrics?.shifts})));
await fs.writeFile(resultPath,JSON.stringify({baseline:base.sha,candidate:head.sha,checks,failures,status:failures.length?'FAIL':'PASS',limits:'laboratory gate only; H01-H07 and release authorization separate'},null,2));
console.log(JSON.stringify({checks:checks.length,failed:failures}));
if(failures.length)process.exitCode=1;

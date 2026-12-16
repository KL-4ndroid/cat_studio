// Synthetic two-ear test design; no actual customer or merchandise data.
export function syntheticCheckoutSnapshot(geometry){
 const ear={mode:1,cols:['cream','cream','cream'],zones:Object.fromEntries(['leftEar','rightEar','leftForehead','rightForehead','centerForehead','leftCheek','rightCheek','muzzle'].map(k=>[k,0])),join:'meet',finish:'solid',muzzle:0,stripe:0,unpaintedBase:true,drawing:[{tool:'brush',color:'cream',width:8,points:[[42,52],[44,54]]}]};
 const design={format:'MILUBANBAN-CAT-DESIGN-V4',version:4,revision:'5.0.1',same:true,left:structuredClone(ear),right:structuredClone(ear),geometry,palette:[{id:'cream',name:'奶油白',hex:'#E9D9C8',enabled:true}],title:'測試雙耳',code:'MB-CAT-TEST',specification:'not transmitted'};
 const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M15 35L18 12 40 29Q50 24 60 29L82 12 85 35Q94 80 50 85Q6 80 15 35Z" fill="#E9D9C8" stroke="#C7AC90"/><path d="M47 63Q50 60 53 63L50 66Z" fill="#BB9858"/><g fill="#FFF8EB" stroke="#D6CCB9"><circle cx="42" cy="90" r="4"/><circle cx="50" cy="92" r="4"/><circle cx="58" cy="90" r="4"/></g></svg>';
 return {design,images:[svg,svg],pearls:true,render:{renderer:'catlab-2d-v1',pigment:'natural',pearls:true}};
}

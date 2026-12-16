// Explicit Studio candidate tab. Read-only, no order writes, no secret input.
export function mountPaymentPreview({host,api,getSession}){
 const el=(t,v)=>{const n=document.createElement(t);if(v!==undefined)n.textContent=v;return n;};
 const add=(p,t,v)=>{const n=el(t,v);p.append(n);return n;};
 let epoch=0;
 function reset(){epoch++;host.replaceChildren();}
 function active(e){const s=getSession();return e===epoch&&s.role==='owner'&&s.view==='payment'&&!!s.token;}
 function row(p,k,v){const n=el('p');n.append(el('b',k+'：'),document.createTextNode(v));p.append(n);}
 function action(p,t,fn){const b=add(p,'button',t);b.type='button';b.onclick=fn;return b;}
 async function open(){
  reset();const e=epoch;
  add(host,'h2','客製訂單與金流設定');
  add(host,'p','開發候選・僅供管理者核對，不會建立正式訂單、扣款或放行製作。');
  const setup=add(host,'section');add(setup,'h3','金流設定狀態');
  const status=add(setup,'div');status.setAttribute('role','status');
  function explain(){status.replaceChildren();row(status,'正式收款','尚未開放');row(status,'設定方式','未來由管理者在 Vercel 伺服器環境填入，這裡不接收金鑰。');}
  explain();
  const reload=action(setup,'讀取伺服器設定狀態',async()=>{
   reload.disabled=true;try{const data=await api('pay-preview-status',{});if(!active(e))return;
    status.replaceChildren();row(status,'環境',data.mode==='production'?'正式設定候選':data.mode==='stage'?'測試設定候選':'尚未設定');
    for(const key of ['ECPAY_MERCHANT_ID','ECPAY_HASH_KEY','ECPAY_HASH_IV'])row(status,key,data.credentialsPresent?.[key]===true?'已設定':'未設定');
    row(status,'商店代號格式',data.merchantFormatValid?'符合':'未確認');row(status,'回呼來源',data.originValid?'格式符合':'未確認');
    row(status,'外部交易驗收','後置');row(status,'正式收款','禁止啟用');
   }catch{if(active(e)){explain();add(status,'p','候選 API 尚未啟用，或登入／設定尚未就緒。');}}finally{if(active(e))reload.disabled=false;}
  });
  const audit=add(host,'section');add(audit,'h3','訂單設計與實體顏料核對');
  add(audit,'p','讀取原始演練訂單 JSON，與工作室權威色票版本核對。未附原始版本時僅比對目前色票；不代表歷史來源已驗證。');
  const label=add(audit,'label','選擇鎖定設計檔');const file=el('input');file.type='file';file.accept='.json,application/json';label.append(file);
  const versionLabel=add(audit,'label','原色票版本 UUID（選填）');const version=el('input');version.maxLength=36;version.autocomplete='off';versionLabel.append(version);
  const output=add(audit,'div');output.setAttribute('role','status');
  const inspect=action(audit,'核對原始設計',async()=>{
   const f=file.files?.[0];if(!f||f.size>950000){output.textContent='請選擇未超過 950 KB 的演練設計檔。';return;}
   inspect.disabled=true;output.textContent='正在核對…';
   try{
    const d=JSON.parse(await f.text());if(!active(e))return;
    if(!['mock','rehearsal'].includes(d.mode))throw Error('僅接受演練訂單匯出檔');
    const body={design:d.design,render:d.render,hardware:d.hardware,quantity:d.quantity,paletteVersion:version.value.trim()||null};
    const result=await api('pay-preview-material',body);if(!active(e))return;
    if(result.reviewOnly!==true||result.manifest?.manufacturingReleased!==false)throw Error('核對回應不符');
    output.replaceChildren();row(output,'設計雜湊',result.manifest.designHash);row(output,'權威色票版本',result.manifest.paletteVersion);row(output,'原版本',result.sourcePaletteVersionProvided?'已指定，仍須人工確認來源':'未指定，僅與目前色票比對');
    row(output,'配戴方式',result.manifest.hardware==='clip'?'斑斑耳夾':'耳針');row(output,'數量',result.manifest.quantity+' 副');row(output,'珍珠',result.manifest.accessories.pearlsPerEar+' 顆／耳');
    for(const ear of ['left','right']){add(output,'h4',ear==='left'?'左耳候選顏料':'右耳候選顏料');for(const p of result.manifest[ear])row(output,p.name,p.code+' · '+p.hex);}
    add(output,'h4','與目前色票比較');const labels={removed:'已移除',disabled:'已停用',code_changed:'編號改變',color_changed:'色值改變',unchanged:'相符'};for(const p of result.comparison)row(output,p.original.name,labels[p.status]||'待確認');
    add(output,'p','候選顏料可能含被覆蓋的筆畫，仍須人工核對。未建立正式製作單。');
    action(output,'下載核對清單',()=>{if(!active(e))return;const uri=URL.createObjectURL(new Blob([JSON.stringify(result,null,2)],{type:'application/json'}));const a=el('a');a.href=uri;a.download='CAT-PAY-material-review.json';a.click();setTimeout(()=>URL.revokeObjectURL(uri),1000);});
   }catch(err){if(active(e))output.textContent='核對未完成：'+String(err.message||'請人工確認').slice(0,160);}finally{if(active(e))inspect.disabled=false;}
  });
  add(host,'h3','交易候選訂單工作台');
  const availability=add(host,'p','正式訂單服務尚未開放。');
  action(host,'確認正式交易服務狀態',async()=>{try{const r=await fetch('./api/checkout?action=capabilities',{method:'GET',credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(5000)});const v=r.ok?await r.json():null;if(active(e))availability.textContent=v?.enabled===false?'正式交易服務已保持停用；請使用獨立本機候選工作台。':'正式交易狀態未確認；不提供收款或製作操作。';}catch{if(active(e))availability.textContent='暫時無法確認正式交易狀態。';}});
  add(host,'p','共用工作台已具備訂單統計、清單、核對與製作交接；正式工作室保持唯讀候選，尚未掛載交易路由。');
  if(location.protocol==='http:'&&location.hostname==='127.0.0.1'){const link=add(host,'a','開啟本機交易候選工作台');link.href='http://127.0.0.1:8769/pay-tx.html?role=owner';link.rel='noopener noreferrer';}
  add(host,'h3','交易演練工作區');
  add(host,'p','本機無金鑰版可使用 8767；持久化演練候選使用 8768。本頁不讀取合成身份、不把演練訂單匯入正式製作單。');
 }
 return Object.freeze({open,reset});
}

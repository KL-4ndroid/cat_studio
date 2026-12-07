// Read-only owner review center. Existing Studio session only; no token persistence.
export function mountStudioGallery({getSession,run}){
 const $=id=>document.getElementById(id),host=$('studioGalleryCenter');
 let generation=0,offset=0,next=null,selection=null;
 const labels={private:'尚未公開',published:'已公開',withdrawn:'已撤回',hidden:'已隱藏',submitted:'待審核',approve:'已審核',reject:'拒絕',submit:'投稿',revise:'修訂',publish:'發布',withdraw:'撤回',hide:'隱藏',revoke_remix:'撤回複作',feature:'精選',rotate_management:'更新管理碼'};
 const node=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;return el;};
 const status=t=>{$('sgStatus').textContent=t;};
 const alive=(g,s)=>{const c=getSession();return g===generation&&c.epoch===s.epoch&&c.token===s.token&&c.role==='owner'&&c.view==='gallery';};
 async function request(action,body,g,s){
  if(!alive(g,s))throw Error('已離開藝廊');
  const r=await fetch('/api/gallery?action='+action,{method:'POST',headers:{Authorization:'Bearer '+s.token,'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)});
  const v=await r.json();if(!alive(g,s))throw Error('操作已取消');if(!r.ok)throw Object.assign(Error('藝廊暫時無法讀取'),{code:v.error,status:r.status});return v;
 }
 function clearDetail(){selection=null;$('sgDetail').hidden=true;for(const id of ['sgName','sgMeta','sgStory','sgConsent','sgHistory','sgEvents'])$(id).replaceChildren();}
 function reset(){generation++;offset=0;next=null;clearDetail();host.hidden=true;$('sgList').replaceChildren();status('');}
 function pageControls(){$('sgPrev').disabled=offset===0;$('sgNext').disabled=next===null;}
 async function load(at=0){
  const g=++generation,s=getSession();if(!alive(g,s))return;offset=at;next=null;clearDetail();$('sgList').replaceChildren();pageControls();status('正在讀取作品…');
  try{const v=await request('owner-list',{offset,filter:$('sgFilter').value},g,s);if(!Array.isArray(v.items)||v.items.length>20||v.next!==null&&v.next!==offset+20)throw Error('格式不符');next=v.next;
   for(const item of v.items){const b=node('button',(item.title||'未命名')+'｜'+(item.author||'匿名')+'｜'+(labels[item.visibility]||'')+' · '+(labels[item.review]||''));b.type='button';b.onclick=()=>void run(()=>detail(item));$('sgList').append(b);}
   status(v.items.length?'本頁 '+v.items.length+' 件作品':'目前沒有符合條件的作品');pageControls();
  }catch(e){if(alive(g,s)){status(e.status===404?'藝廊管理尚未開放。':e.status===403||e.status===401?'目前無管理權限，請重新確認登入。':'作品清單無法讀取，請重新整理。');}}
 }
 async function detail(item){
  const g=++generation,s=getSession();clearDetail();status('正在讀取作品內容…');
  try{const v=await request('owner-detail',{publicId:item.publicId,expected:item.seq},g,s);if(v.publicId!==item.publicId||v.seq!==item.seq||!Array.isArray(v.history)||!Array.isArray(v.events))throw Error('版本不符');selection=v;
   $('sgName').textContent=v.title;$('sgMeta').textContent=(v.author||'匿名')+'｜'+(labels[v.visibility]||'')+' · '+(labels[v.review]||'')+'｜最新版本 '+v.latest+(v.published?'｜公開版本 '+v.published:'');
   $('sgStory').textContent=v.story||'（未填寫故事）';$('sgConsent').textContent='公開授權：'+(v.consent?.public?'同意':'否')+'｜複作：'+(v.consent?.remix&&!v.revokedRemix?'同意':'否');
   $('sgHistory').replaceChildren(...v.history.map(x=>node('p','版本 '+x.revision+'｜'+x.title+'｜'+(x.author||'匿名')+'\n'+(x.story||'（無故事）'))));$('sgEvents').replaceChildren(...v.events.map(x=>node('p','#'+x.seq+'｜'+(labels[x.action]||x.action)+'｜v'+x.revision)));
   $('sgDetail').hidden=false;status('已讀取作品資料。');
  }catch(e){if(alive(g,s))status(e.code==='stale_revision'?'作品已更新，請重新整理清單。':'無法讀取作品，請重新整理。');}
 }
 $('sgReload').onclick=()=>void run(()=>load(offset));$('sgFilter').onchange=()=>void run(()=>load(0));$('sgPrev').onclick=()=>void run(()=>load(Math.max(0,offset-20)));$('sgNext').onclick=()=>{if(next!==null)void run(()=>load(next));};
 return {reset,open:async()=>{host.hidden=false;await load(0);}};
}

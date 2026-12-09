// Only fixed error categories may cross the child/container boundary. Never forward raw browser logs.
const CODES=new Set(['input','manifest','launch_sandbox','launch_permission','launch_readonly','launch_dependency','launch_crashpad','launch_other','context','navigation','fixture','render','page_error','pin','process_timeout','process_output_limit','process_start','process_failed','protocol','unknown']);
export function safeRenderDiagnostic(v){return CODES.has(v)?v:'unknown';}
export function browserLaunchDiagnostic(e){
 const m=String(e?.message||'').slice(0,32768);
 if(/no usable sandbox|failed to move to new namespace|namespace sandbox|zygote_host_impl_linux|user namespace/i.test(m))return 'launch_sandbox';
 if(/read-only file system|EROFS/i.test(m))return 'launch_readonly';
 if(/error while loading shared libraries|cannot open shared object|executable doesn't exist/i.test(m))return 'launch_dependency';
 if(/crashpad|chrome_crashpad_handler/i.test(m))return 'launch_crashpad';
 if(/operation not permitted|permission denied|EACCES|EPERM/i.test(m))return 'launch_permission';
 return 'launch_other';
}
export function diagnosticCollector(prefix){
 let bytes=0,buffer='',overflow=false;
 return {add(chunk){
  bytes+=chunk.length;if(bytes>4096){overflow=true;buffer='';return;}
  if(!overflow)buffer+=chunk.toString('utf8');
 },value(){
  if(overflow)return 'unknown';
  const lines=buffer.split(/\r?\n/).filter(l=>l.startsWith(prefix+' '));
  return lines.length===1?safeRenderDiagnostic(lines[0].slice(prefix.length+1)):'unknown';
 }};
}
export function diagnosticError(message,stage){return Object.assign(Error(message),{renderStage:safeRenderDiagnostic(stage)});}

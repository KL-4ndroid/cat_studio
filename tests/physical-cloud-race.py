"""Deterministic lock contention in CI's disposable PostgreSQL only."""
import json
import os
import subprocess
import time
import uuid

BASE = ["psql", "-X", "-qAt", "-v", "ON_ERROR_STOP=1", "-h", "127.0.0.1", "-U", "postgres", "-d", "cat_ci"]
ACTOR = "00000000-0000-0000-0000-000000000002"
OWNER = "00000000-0000-0000-0000-000000000001"
PALETTE = "00000000-0000-0000-0000-000000000010"
A = "00000000-0000-0000-0000-000000000020"
def query(s):
    return subprocess.check_output(BASE+["-c", s], text=True, timeout=15).strip()
B = query("select id from public.studio_physical_works where display_no=20")
def command(w, expected, req, photo, actor=ACTOR, h="b", parent="null"):
    return f"select public.studio_physical_append('{actor}','{w}',{expected},'{req}',repeat('{h}',64),'{PALETTE}',repeat('{photo}',64),'{{\"rows\":[]}}'::jsonb,{parent});"
def begin(command):
    p=subprocess.Popen(BASE,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
    p.stdin.write("begin; set local role service_role; "+command+"\n")
    p.stdin.flush()
    line=p.stdout.readline()
    if not line:
        raise AssertionError("first transaction failed: "+p.stderr.read())
    return p,json.loads(line)
def run_async(name, command):
    env={**os.environ,"PGAPPNAME":name}
    return subprocess.Popen(BASE+["-c","set role service_role; "+command],stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True,env=env)
def await_lock(name, subid):
    until=time.monotonic()+10
    while time.monotonic()<until:
        if query(f"select count(*) from pg_locks l join pg_stat_activity a on a.pid=l.pid where a.application_name='{name}' and l.locktype='advisory' and not l.granted and l.objsubid={subid}")=="1":
            return
        time.sleep(.05)
    raise AssertionError("expected blocked advisory lock: "+name)
def release(p):
    p.stdin.write("commit;\\q\n")
    p.stdin.flush()
    p.wait(timeout=15)
    assert p.returncode==0,p.stderr.read()
def finish(p, error=None):
    out,err=p.communicate(timeout=15)
    if error:
        assert p.returncode!=0 and error in err and "duplicate key" not in err,(out,err)
        return
    assert p.returncode==0,err
    return json.loads(out)
def scenario(first, second, name, subid, error=None, same=False, independent=None):
    p=None;q=None
    try:
        p,result=begin(first)
        q=run_async(name,second)
        await_lock(name,subid)
        if independent:
            z=run_async(name+"-independent",independent)
            try: finish(z)
            finally:
                if z.poll() is None: z.kill();z.wait()
        release(p)
        actual=finish(q,error)
        if same: assert actual==result,(actual,result)
        return result
    finally:
        for proc in (q,p):
            if proc is not None and proc.poll() is None:
                proc.kill();proc.wait()
def new(): return str(uuid.uuid4())
# Two distinct work IDs, same global UUID. Independent request/work still succeeds.
rid=new(); other=new()
scenario(command(A,1,rid,"a"),command(B,0,rid,"e"),"cat-race-cross-work",2,"physical_request_conflict",independent=command(B,0,other,"e"))
assert query(f"select count(*) from public.studio_physical_revisions where request_id='{rid}'")=="1"
assert query(f"select max(revision) from public.studio_physical_revisions where work_id='{B}'")=="1"
print("PASS global UUID contention across works, unrelated work proceeds",flush=True)
# Identical retry returns the original immutable row even though its expected version is stale.
rid=new(); c=command(A,2,rid,"a")
scenario(c,c,"cat-race-replay",2,same=True)
assert query(f"select count(*) from public.studio_physical_revisions where request_id='{rid}'")=="1"
print("PASS identical concurrent replay returns the same row",flush=True)
# Different UUIDs for one work serialize on existing bigint work lock.
rid1=new();rid2=new()
scenario(command(A,3,rid1,"a"),command(A,3,rid2,"a"),"cat-race-version",1,"physical_version_conflict")
assert query(f"select max(revision) from public.studio_physical_revisions where work_id='{A}'")=="4"
assert query(f"select count(*) from public.studio_physical_revisions where request_id='{rid2}'")=="0"
print("PASS distinct requests same work enforce expected revision",flush=True)
# Exact replay cannot change actor, expected, parent, or hash; direct staff RPC denied.
for c in [command(A,3,rid1,"a",actor=OWNER),command(A,2,rid1,"a"),command(A,3,rid1,"a",parent="1"),command(A,3,rid1,"a",h="c")]:
    finish(run_async("cat-race-mismatch",c),"physical_request_conflict")
assert query(f"select count(*) from public.studio_physical_revisions where request_id='{rid1}'")=="1"
assert query("select has_function_privilege('authenticated','public.studio_physical_append(uuid,uuid,integer,uuid,text,uuid,text,jsonb,integer)','EXECUTE')")=="f"
print("PASS actor expected parent hash and RPC privilege contracts",flush=True)
# Review waits behind append and must not review a superseded version.
review=f"select public.studio_physical_review('{OWNER}','{A}',4);"
scenario(command(A,4,new(),"a"),review,"cat-race-review",1,"physical_version_conflict")
assert query(f"select count(*) from public.studio_physical_reviews where work_id='{A}' and revision=4")=="0"
print("PASS review and append share work lock; stale review denied",flush=True)

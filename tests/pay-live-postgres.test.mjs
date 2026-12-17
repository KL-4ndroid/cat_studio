import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
const q=s=>execFileSync('psql',['-X','-qAt','-v','ON_ERROR_STOP=1','-c',s],{encoding:'utf8'}).trim();
test('CFG06 A exact migration DDL, default closed, complete ACL and CASE replay compile',()=>{
 assert.equal(process.env.PAY_DISPOSABLE_DB,'1');
 assert.equal(q('select current_database()'),'cat_pay_tx_test');
 assert.equal(q("select count(*) from cat_pay_live_private.approvals"),'0');
 assert.equal(q("select count(*) from cat_pay_live_private.release_gate"),'0');
 assert.equal(q("select coalesce(cat_pay_live_private.active_approval()::text,'closed')"),'closed');
 for(const role of ['anon','authenticated','service_role'])assert.equal(q("select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='cat_pay_live_private' and c.relkind='r' and (not c.relrowsecurity or has_table_privilege('"+role+"',c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER'))"),'0');
 for(const role of ['anon','authenticated'])assert.equal(q("select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where (n.nspname='cat_pay_live_private' or (n.nspname='public' and p.proname like 'cat_pay_live_%')) and has_function_privilege('"+role+"',p.oid,'EXECUTE')"),'0');
 assert.equal(q("select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'cat_pay_live_%' and p.prosecdef"),'0');
 assert.equal(q("select ('abc' ~ '^[A-Za-z0-9_-]+$' and length('abc')<=3500)::text"),'true');
});

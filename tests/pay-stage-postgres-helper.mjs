// CI-only adapter using psql to exercise actual disposable PostgreSQL.
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const exec=promisify(execFile);
if(process.env.PAY_DISPOSABLE_DB!=='1'||process.env.PGHOST!=='127.0.0.1'||process.env.PGDATABASE!=='cat_pay_stage_test')throw Error('disposable_database_required');
export const q=async(sql,role='service_role')=>(await exec('psql',['-X','-qAt','-v','ON_ERROR_STOP=1','-c','set role '+role+'; '+sql],{maxBuffer:2_000_000})).stdout.trim();
const l=v=>"'"+String(v).replaceAll("'","''")+"'";
export const repo={
 async create(x){return JSON.parse(await q('select public.cat_pay_stage_create('+[x.requestId,x.accessHash,x.inputHash,JSON.stringify(x.snapshot),x.tradeNo,x.tradeDate,x.merchantId].map(l).join(',')+','+x.snapshot.quote.quantity+','+l(x.snapshot.delivery)+','+x.total+','+l(x.payment)+')'));},
 async status(id,h){const v=await q('select public.cat_pay_stage_status('+l(id)+','+l(h)+')');return v?JSON.parse(v):null;},
 async byTrade(t){const v=await q('select public.cat_pay_stage_by_trade('+l(t)+')');return v?JSON.parse(v):null;},
 async recordStagePaid(t,p,total,m){return q('select public.cat_pay_stage_record('+[t,p].map(l).join(',')+','+total+','+l(m)+')');}
};

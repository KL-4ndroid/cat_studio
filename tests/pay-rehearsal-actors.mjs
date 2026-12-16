// Generate synthetic local fixture capabilities; never use on a hosted database.
import {randomBytes,randomUUID} from 'node:crypto';
import {rehearsalHash} from '../cat-pay-rehearsal.mjs';
if(process.env.PAY_DISPOSABLE_DB!=='1')throw Error('disposable_database_required');
const rows=['member','member','owner','provider'].map((role,i)=>({label:role+'-'+(i+1),role,actorId:randomUUID(),token:randomBytes(32).toString('base64url')}));
console.log('SYNTHETIC LOCAL FIXTURES ONLY — save locally, not in the repository or CI.');
for(const r of rows)console.log(r.label+': '+r.token);
console.log('Run the following only as administrator of the disposable local rehearsal database:');
console.log("insert into cat_pay_rehearsal_private.cat_pay_rehearsal_actors(token_hash,actor_id,role) values\n"+rows.map(r=>"('"+rehearsalHash(r.token)+"','"+r.actorId+"','"+r.role+"')").join(',\n')+';');

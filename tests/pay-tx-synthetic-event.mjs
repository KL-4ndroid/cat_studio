// Explicit CLI synthetic evidence only, no HTTP callback or external payment.
import {randomUUID} from 'node:crypto';
import {localTransactionRepo,makeSyntheticEvidenceRecorder} from '../cat-pay-transaction-service.mjs';
if(process.env.PAY_DISPOSABLE_DB!=='1'||process.env.PAY_TX_LOCAL!=='1')throw Error('explicit_disposable_candidate_required');
const [orderId,method,kind,raw='{}',eventId=randomUUID()]=process.argv.slice(2);
const repo=localTransactionRepo({url:process.env.PAY_TX_DB_URL,serviceKey:process.env.PAY_TX_DB_SERVICE_KEY});
const record=makeSyntheticEvidenceRecorder({mode:'candidate',repo});
const r=await record({orderId,method,kind,data:JSON.parse(raw),eventId});
console.log(JSON.stringify({id:r.id,mode:r.mode,state:r.state,replayed:r.replayed}));

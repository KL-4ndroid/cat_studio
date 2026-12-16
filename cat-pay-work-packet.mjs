// Future production work-queue bridge contract. No actual studio_orders writes.
import {canonical,sha256} from './cat-gallery-contract.mjs';
const HASH=/^[0-9a-f]{64}$/;
export function previewWorkPacket(order,evidence){
 if(order?.mode!=='candidate'||order.manufacturingReleased!==false||!order.snapshot||!evidence||!HASH.test(evidence.designHash||'')||!HASH.test(evidence.manifestHash||'')||evidence.designHash!==order.snapshot.designHash||evidence.manifestHash!==order.snapshot.manifestHash||sha256(canonical(order.snapshot.materials))!==evidence.manifestHash||sha256(canonical(order.snapshot.design))!==evidence.designHash)throw Error('review_conflict');
 // Never return payment credentials, access hashes, contact info, or a real work order id.
 const packet={kind:'CAT-PAY-WORK-PREVIEW',sourceOrderId:order.requestId,designHash:evidence.designHash,manifestHash:evidence.manifestHash,hardware:order.snapshot.hardware,quantity:order.snapshot.quantity,design:order.snapshot.design,render:order.snapshot.render,materials:order.snapshot.materials,manufacturingReleased:false};
 return {packet,packetHash:sha256(canonical(packet))};
}
export function assertReleaseDeferred(){throw Error('production_release_deferred');}

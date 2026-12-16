// Server-only configuration diagnostics. No secret values leave this module; no live gate.
const required=['ECPAY_MERCHANT_ID','ECPAY_HASH_KEY','ECPAY_HASH_IV'];
export function paymentSetupStatus(env={}){
 const mode=env.ECPAY_MODE==='production'?'production':env.ECPAY_MODE==='stage'?'stage':'not_configured';
 const present=Object.fromEntries(required.map(k=>[k,typeof env[k]==='string'&&!!env[k].trim()]));
 let originValid=false;try{const u=new URL(env.CAT_CHECKOUT_ORIGIN);originValid=u.protocol==='https:'&&u.origin===env.CAT_CHECKOUT_ORIGIN;}catch{}
 return {version:1,mode,credentialsPresent:present,merchantFormatValid:typeof env.ECPAY_MERCHANT_ID==='string'&&/^\d{1,10}$/.test(env.ECPAY_MERCHANT_ID),originValid,checkoutRequested:env.CAT_CHECKOUT_ENABLED==='1',liveRequested:env.CAT_CHECKOUT_LIVE_ENABLED==='1',externalVerification:'deferred',productionAvailable:false,manufacturingReleased:false,notes:['Credentials are not sufficient to enable transactions.','No secrets are accepted by the settings UI.']};
}

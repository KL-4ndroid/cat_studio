// PAY-CFG: independent default-off owner-only settings endpoint, never a checkout route.
module.exports=async(req,res)=>{try{return (await import('../cat-pay-config-handler.mjs')).makePaymentConfigHandler()(req,res);}catch{res.setHeader('Cache-Control','private, no-store, max-age=0');return res.status(503).json({error:'configuration_unavailable'});}};

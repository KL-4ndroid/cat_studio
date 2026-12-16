// PAY: default-off discovery only. Do not mount the candidate data handler here.
module.exports=async(req,res)=>{try{return (await import('../cat-pay-hosted-boundary.mjs')).disabledHostedHandler(req,res);}catch{res.setHeader('Cache-Control','private, no-store');return res.status(503).json({error:'checkout_disabled'});}};

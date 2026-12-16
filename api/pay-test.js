// PAY QA04: separate hosted test-only endpoint. The real checkout wrapper stays disabled.
module.exports=async(req,res)=>{try{return (await import('../cat-pay-hosted-test-handler.mjs')).makeHostedTestHandler()(req,res);}catch{res.setHeader('Cache-Control','private, no-store');return res.status(503).json({error:'transaction_unavailable'});}};

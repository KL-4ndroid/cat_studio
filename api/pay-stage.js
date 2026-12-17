// CFG04 default-off diagnostic endpoint; never serves production checkout.
module.exports=async(req,res)=>{try{return (await import('../cat-pay-official-stage-handler.mjs')).makeOfficialStageHandler()(req,res);}catch{res.setHeader('Cache-Control','private, no-store, max-age=0');return res.status(503).json({error:'stage_unavailable'});}};

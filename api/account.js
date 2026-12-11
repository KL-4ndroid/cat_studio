// ACC-07: unconfigured/default-off; configured installs retain member read/withdraw
// when the new-intake flags are disabled. Never bypass the ownership-aware SQL.
module.exports=async function(req,res){try{return await (await import('../cat-account-api.mjs')).makeDeployedAccountHandler()(req,res);}catch{res.setHeader('Cache-Control','private, no-store');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Robots-Tag','noindex, nofollow');return res.status(503).json({error:'account_unavailable'});}};

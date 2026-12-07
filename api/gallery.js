// Separate endpoint; default all gallery flags OFF. Existing studio API unchanged.
module.exports=async function(req,res){try{return await (await import('../cat-gallery-api.mjs')).galleryHandler(req,res);}catch{res.setHeader('Cache-Control','no-store');return res.status(503).json({error:'unavailable'});}};

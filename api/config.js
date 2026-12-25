// Public CMS config. CJS wrapper (other api/*.js are CJS; ESM entry 500s).
let handler;
module.exports = async (req, res) => {
  if (!handler) handler = (await import('../cat-cms-api.mjs')).makeConfigHandler();
  return handler(req, res);
};

// Formal CMS admin endpoint (owner-only). CJS wrapper, see api/config.js.
let handler;
module.exports = async (req, res) => {
  if (!handler) handler = (await import('../cat-cms-api.mjs')).makeCmsHandler();
  return handler(req, res);
};

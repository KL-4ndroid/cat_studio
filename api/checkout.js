// Formal checkout route. Trade ops require CAT_PAY_ENABLED=1 (default off).
let handler;
module.exports = async (req, res) => {
  if (!handler) handler = (await import('../cat-pay-api.mjs')).makeCheckoutHandler();
  return handler(req, res);
};

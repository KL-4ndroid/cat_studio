export const positive = n => Number.isSafeInteger(n) && n > 0;
export const validCommerce = c => positive(c?.singlePrice) && positive(c.pairPrice)
  && Number.isSafeInteger(c.shippingFee) && c.shippingFee >= 0
  && Number.isSafeInteger(c.dispatchMin) && c.dispatchMin >= 0
  && Number.isSafeInteger(c.dispatchMax) && c.dispatchMax >= c.dispatchMin;

// Re-read on checkout. The landing page only needs the display mode.
export async function readShopCapabilities() {
  try {
    const r = await fetch('/api/checkout?op=capabilities', {
      credentials: 'same-origin', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(6000),
    });
    if (!r.ok) return null;
    const c = await r.json();
    if (c?.open === false) return {open:false};
    if (c?.open === true && ['stage', 'production'].includes(c.mode) && location.protocol === 'https:'
        && validCommerce(c.commerce) && positive(c.revision) && typeof c.member === 'boolean'
        && (c.mode !== 'stage' || c.member)
        && (!c.member || (typeof c.memberBinding === 'string' && c.memberBinding))) return c;
  } catch { /* Unverified checkout remains in preview. */ }
  return null;
}

export async function shopDisplayMode() {
  const c = await readShopCapabilities();
  return c?.open ? c.mode : c ? 'closed' : 'unknown';
}

import { makeCmsHandler } from '../cat-cms-api.mjs';
// Formal CMS admin endpoint (owner-only). Inert until CAT_CMS_ENABLED=1
// and the formal DB bundle is applied. See docs/cat-cms/FORMAL-ENABLEMENT.md
export default makeCmsHandler();

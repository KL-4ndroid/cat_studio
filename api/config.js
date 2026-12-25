import { makeConfigHandler } from '../cat-cms-api.mjs';
// Public CMS config. Safe defaults until CAT_CMS_ENABLED=1 + formal DB
// bundle applied; then reads active release via cms_public_config RPC.
// See docs/cat-cms/FORMAL-ENABLEMENT.md
export default makeConfigHandler();

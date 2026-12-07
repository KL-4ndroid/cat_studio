# 系統架構與信任邊界 Rev.1
2026-12-07；基準 1631baed0a32f1b5cf489ec17797f01e63dd59f5
- 靜態顧客 index.html + cat-ui-concept1.css、cat-viewport.js、cat-creative.js、cat-inspiration-v1.mjs 等。MVP 2D、nprMaterialMode 預設 natural，nprSwitchAvailable 限 MVP 2D 非 admin；本機創作、收藏/PNG/JSON。cloudCustomer50 存在 legacy submit，但 MVP 不掛 submit handler。公開色票/花色只讀；失敗可用內建參考色，非製作保證。
- studio.html 管理入口，cat-studio-physical-v1.js、cat-studio-physical-editor-v1.js、cat-studio-display-photo-v1.js、cat-studio-palette-adjust-v1.js、cat-production-color-audit.mjs。角色控制、色票草稿/人工發布、作品校正版本、展示照獨立管理、製作資訊。
- Vercel api/studio.js 統一 server handler + cat-physical-*.mjs（驗證/解碼/上傳/回退）、cat-calibration-*.mjs；sharp 0.35.6 exact lock。服務端密鑰不得交付 client。Vercel includeFiles 設定見 vercel.json。
- Supabase 正式與 preview 各自獨立；SQL 在 supabase/studio_v*.sql。兩環境實查 20 studio_* 表 RLS 啟用、studio-physical-private 私有；migration ledger 同 v152 但早期記錄不同。RLS 啟用不等同完整 ACL 驗證；實際 grants/RPC 及 schema parity 待獨立核對。
- studio_orders 有 request id/hash、palette_version FK、design JSONB；studio_palette_versions / config / member / intake_rate；物理作品 revisions/reviews/publications、display photos/events/source reservations/verified，preset/rules/work sessions/intervals。v50 revoke anon/authenticated 直接寫入，owner/member select；v144 owner/CAS/版本發布，v152 owner/CAS/原照核驗 guard。隔離 CI 證明獨立 Auth/REST/Storage、歷史快照、原始 bytes、rollback，並非逐筆正式資料檢查。不能宣稱可防 service-role 憑證失陷；不得刪除現有歷史。
- 將來 commerce：只在 server 端驗證設計/配件/顏料、建立不可變快照與製作單，QDM 結帳和付款；讀回/人工驗證訂單才建立對應，顧客查詢只回最小進度。詳 COMMERCE_PLAN.md。現行正式交易未啟用。
既有技術細節：[雲端](CLOUD_V50.md)、[製作規則](PRODUCTION_RULES_V512.md)、[製作工作](PRODUCTION_WORK_V520.md)、[校正與照片](docs/UIUX_14E_PHYSICAL_CLOUD.md)。

## HANDOVER-02 結構比對
正式/preview 154/154 一致：20 public.studio_* 表各 6 類 fingerprint（欄位、約束、索引、RLS、有效 table/column privileges；anon/authenticated/service_role）、32 studio_* RPC function definition/owner/有效 EXECUTE、1 studio Storage policy 與 1 bucket 設定。限定此範圍，不代表所有 schema、資料內容、DB 組態或部署旗標一致。無寫入。

## CAT GALLERY 候選（尚未實作）
獨立 gallery data plane、public id 與私有管理憑證分離、immutable revision、owner 審核/發布、獨立照片與授權狀態；僅公開白名單 server projection，private storage、RLS、CAS、rate limit、撤回後讀及媒體 fail closed；不重用 studio_orders 或 01–19 固定圖鑑資料表。依 [GALLERY_PLAN](GALLERY_PLAN.md)；不需 QDM 或會員，後續可接私有訂單 linkage。MVP 現有資料與操作不變。

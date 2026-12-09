# 系統架構與信任邊界 Rev.1

## SCOPE-B-01｜B 輕量架構（2026-12-09，候選設計非已部署）
依 owner 已批准 [DECISIONS.md](DECISIONS.md)：顧客端 2D → 私有 immutable V4 與候選靜態 raster → server bounded 檢查/重編碼/私有儲存 → owner 可信工作室獨立原始設計預覽及人工比對 → 綁定該 revision/設定/圖片 hash 的人工核對紀錄 → 獨立 owner 發布 → 公開白名單靜態 WebP。RLS/service-only、CAS、撤回、憑證、速率與版本防護不降低；不偽造自動 renderer proof、不執行獨立 Docker worker、不公開 raw V4 或任意 SVG/HTML/URL。只重用既有元件、最小必要相容變更，任何新增正式 migration/資源另批准。Auto worker/large/remix 等維持 OFF/HOLD，既有 Studio 不變。舊架構保留歷史用途，不能據此重啟 HOLD。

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

## GAL-02b-2｜純設計藝廊決策與候選驗收（2026-12-07）
使用者批准取消藝廊實體照片、製作中／訂單展示、照片及製作狀態授權，改為私有 V4 JSON＋單張雙耳 WebP＋故事。此決策優先於上述歷史規格，官方19款實照、校色與製作資料不變。候選 189be871d7b08c31267285becdaa18bab6318510 修復前一輪 CI 47784291192 SQL delimiter 失敗，移除 gallery-only photo/stage 欄位與 API，新增 WebP encoder（1024×512 quality90，僅驗 raster bytes）、同作品相同 designHash+render 的核驗證據重用、版本與撤回圖片保護。CI 47815385191/job146616136573 完整 log 19/19 PASS、0 fail/skipped；隔離 CI 47815385212 尚待確認。大型 JSON staging、可信 renderer correspondence、19款實際視覺與列表效能仍待驗收；不開 publish route，不啟用正式 flags/DB，PR21 draft，main 不動。GAL-06 改為 WebP 重用、品質及效能驗收；其他 HOLD 不變。

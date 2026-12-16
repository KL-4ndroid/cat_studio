# PAY QA04｜正式站受控測試訂單資料層候選
Owner 已批准以現有正式站受控驗收；正式 migration/flags 仍依 AGENTS 另行核准。main b6b6cb8586b8dce43b545e14456791989a784043。不新建 Supabase/Vercel 專案、不安裝正式 SQL、不掛 API、不改金流/製作。
## 本次範圍
採已驗收候選權威的 create/detail/list/quote_context、現有價格/色票/作品/收件資料契約及原子重試；獨立命名的測試資料區 cat_pay_test_private 不與既有 Studio 或未來正式訂單混用。只准指定現有測試會員建立及讀取自己的合成訂單、指定 active owner 讀取；匿名訪客旅程保留 CI 證據，第一輪 hosted 不開匿名寫入。訂單硬限制 test_only、pending、unreviewed、零收退款與 manufacturing_released=false，沒有 apply/provider/製作 RPC，outbox 只能 held。DB 內 live session + 測試白名單（空且預設 inactive）、owner membership 鎖定，每會員最多20筆測試訂單（限制防誤用，非正式商業政策），新訂單只使用現行發布色票；相同請求可讀回鎖定舊色票。無真實收件資料或測試價格 seed。SQL 只是 review candidate，非可直接部署 migration。
## 驗收與後續閘門
CI 既有 PostgreSQL job 增加獨立 namespace 權限/空表/重試/拒絕/硬性 HOLD 驗收；未取得成功日誌不標 PASS。後續 hosted handler 須使用現有 verifiedAccountIdentity/makeOrderIdentityBridge、HTTPS exact origin、ACC context 防 stale tab、固定 server RPC、測試身份及合成資料限制；正式 api/checkout.js 保持 hard-off。本次不實作或啟用該 route。待資料層 CI 通過，審查 migration 前置及備份可用性、另行核准安裝/測試身份/合成價格及旗標；先測正式站會員與 owner，不啟用真實付款、退款、製作放行、Gallery Worker 或 V23-02c。測試資料保留，清理須另核准。
## 來源
既有 authority blob f025d4de44d1d7665b82490318f8c7e17c03802a；未改原 local candidate。正式 schema 唯讀確認 auth.users/sessions、studio_config、studio_members、studio_palette_versions 所需欄位存在；現行色票 25/21 enabled，code 無缺漏/重複。備份可復原性尚未確認。

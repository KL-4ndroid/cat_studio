# PAY QA04｜正式站受控測試訂單資料層候選

## PAY QA04｜Owner 常態非破壞性開發授權與正式資料層安裝（2026-12-16）
Owner 明確核准：「同意這項常態授權」。此決策取代 PAY QA04 舊有每次非破壞性 migration 必須另行核准的程序：通過相關 CI、確認目標、非破壞性及安裝前後資料/權限完整性後，可直接安裝於現有 Cat-studio Supabase 並建立可辨識合成測試資料；沿用既有 GitHub/Vercel，依驗收閘門推進。不授權刪除或覆寫既有資料、破壞性 DDL、真實付款/退款/製作放行、增加費用或恢復 HOLD；上述仍需明示批准。不得將常態授權解讀為一律可開放正式商業入口或解除安全限制。正式交易測試旗標、指定身份與 HTTP/UI 接合須依已核准範圍及實際安全驗收推進，禁止未驗證公開寫入。
- PR30 head e2c865a90e719734280406e38d17d3008d2a6181，CI 49826441498 四工作皆 success，PostgreSQL job 153522606307 原交易 3/3、新 hosted-test 1/1，含空白名單、重試、色票、跨帳號、上限併發與硬性 HOLD。
- 正式 Cat-studio (bbcnzswbsjbssdtjjitt) PostgreSQL 17.12、Free 方案；無已核實完整備份或實際還原證據，不能當作有自動每日備份。此次僅全新空 namespace、單一交易、無既有表/資料變更；保留原資料及停止入口的回退方式，不以全庫還原或刪除測試表作為自動回退。既有 33 public tables 筆數與內容摘要安裝前後 33/33 一致。完整備份/還原另行保留為尚未驗證；涉及既有資料的變更不得以此局部檢查取代備份。
- 已透過 Supabase apply_migration 成功安裝 `cat_pay_hosted_test_order_authority`，migration history version `20261216150510`，精確來源 `docs/pay-hosted-test/hosted-test-order-candidate.sql` blob `308a74b25ce0c8ec1bcf9658ccde5252ab8c1aa0`，未修改 SQL。七張 cat_pay_test_private tables 均空、RLS=true、anon/authenticated/service_role 無直接表權限；四 public RPC 均 SECURITY INVOKER、僅 service_role EXECUTE；正式 DB 角色負向執行 4/4 PASS（service_role 無效會員身份、guest、anon、authenticated 拒絕）。Security advisor 新區域 rls_enabled_no_policy INFO 屬預期（刻意不開直接資料表政策），不新增寬鬆 policy。其餘 advisor 不在此批修復範圍。
- 本次未 seed 白名單、價格、訂單；未掛正式 API、修改旗標或啟用金流/退款/製作。下一步完成 Hosted HTTPS/ACC context adapter 與實際正負向 CI，仍須正式站受控 HTTP/實機驗收；不將空 schema 安裝等同完整 hosted 交易 PASS。所有其他 HOLD 不變。

Owner 已批准以現有正式站受控驗收；正式 migration/flags 仍依 AGENTS 另行核准。main b6b6cb8586b8dce43b545e14456791989a784043。不新建 Supabase/Vercel 專案、不安裝正式 SQL、不掛 API、不改金流/製作。
## 本次範圍
採已驗收候選權威的 create/detail/list/quote_context、現有價格/色票/作品/收件資料契約及原子重試；獨立命名的測試資料區 cat_pay_test_private 不與既有 Studio 或未來正式訂單混用。只准指定現有測試會員建立及讀取自己的合成訂單、指定 active owner 讀取；匿名訪客旅程保留 CI 證據，第一輪 hosted 不開匿名寫入。訂單硬限制 test_only、pending、unreviewed、零收退款與 manufacturing_released=false，沒有 apply/provider/製作 RPC，outbox 只能 held。DB 內 live session + 測試白名單（空且預設 inactive）、owner membership 鎖定，每會員最多20筆測試訂單（限制防誤用，非正式商業政策），新訂單只使用現行發布色票；相同請求可讀回鎖定舊色票。無真實收件資料或測試價格 seed。SQL 只是 review candidate，非可直接部署 migration。
## 驗收與後續閘門
CI 既有 PostgreSQL job 增加獨立 namespace 權限/空表/重試/拒絕/硬性 HOLD 驗收；未取得成功日誌不標 PASS。後續 hosted handler 須使用現有 verifiedAccountIdentity/makeOrderIdentityBridge、HTTPS exact origin、ACC context 防 stale tab、固定 server RPC、測試身份及合成資料限制；正式 api/checkout.js 保持 hard-off。本次不實作或啟用該 route。待資料層 CI 通過，審查 migration 前置及備份可用性、另行核准安裝/測試身份/合成價格及旗標；先測正式站會員與 owner，不啟用真實付款、退款、製作放行、Gallery Worker 或 V23-02c。測試資料保留，清理須另核准。
## 來源
既有 authority blob f025d4de44d1d7665b82490318f8c7e17c03802a；未改原 local candidate。正式 schema 唯讀確認 auth.users/sessions、studio_config、studio_members、studio_palette_versions 所需欄位存在；現行色票 25/21 enabled，code 無缺漏/重複。備份可復原性尚未確認。

## PAY-QA04 A01–A06｜集中開發批次（Owner 已核准）
2026-12-16：採三階段分工 A ChatGPT 自主開發/CI/Supabase/Vercel、B Muse 集中正式網頁驗收、C Mason/斑斑最終真機與實體/商業政策人工驗收。無新專案、費用、HOLD 恢復；不重複未受影響的歷史 PASS，實機與 CI 分開記錄。
A01–A06 同一候選提交：新增 api/pay-test.js 獨立受控 HTTPS endpoint（原 api/checkout.js 硬關閉、無 provider/callback/refund/release）；嚴格 production environment + CAT_PAY_HOSTED_TEST_ENABLED=1 + existing CAT_ACCOUNT_ENABLED，exact origin/Host、ACC HttpOnly session/context、DB test allowlist/active owner、server-owned synthetic-v1 pricing (hosted-test-v1 800/80/0 max5)。已安裝 SQL 308a74b 完全不改；兩個現有確認帳號/1 owner/1 非工作室會員由唯讀計數確認，白名單/價格政策仍未 seed，flag 未修改。正式 studio_members authenticated SELECT=false，owner 用現有 Studio bearer 驗證 Auth/session，再由已安裝 RPC 原子核對 active owner/test role，不放寬 DB grants。
顧客入口 account.html 指定會員才出現；/?checkout-hosted-test=1 完整 editor→同源 quote/發布色票校驗→checkout-test.html 四步測試，與原 local checkout 分離。僅可填入固定合成資料，server 鎖定原設計/材料/價格，不連綠界。sessionStorage 獨立 snapshot/pending，使用穩定非授權 account binding 防跨帳號重試，原 requestId/token 保留、先 detail 查詢再重送原 body；完整回執後可由會員 orders.html 查回。跨帳號、登出、頁面隱藏清除顯示。studio.html?pay-test=1 使用既有 owner 登入、唯讀訂單與 NPR 設計/鎖定實體色號/工作預覽摘要，沒有正式製作操作。未新增 guest hosted 寫入或付款狀態操作。原本 local guest/會員流程 CI 保留。
集中 CI：現有 offline + PostgreSQL + real local Auth/REST Chromium/WebKit，加 hosted adapter fake HTTPS/Auth/REST negative/contracts、雙引擎實際 editor/checkout/模擬丟失回執/retry/跨帳號/owner module、UIUX-06 frozen backend gate（新增單一 exact blob api/pay-test.js，其餘不豁免）。Mock HTTPS 不等同真實正式站 Auth/REST，也不等同真機。CI 待實際結果；不宣稱 A01–A06 完成驗收。下一步同批 CI 全綠/修復後，再 seed 已核准的兩個現有測試身份及合成政策、核對 grants/資料、合併/正式部署、controlled flag/HTTP 正負向。Muse 待 A 全部完成一次性交付，真實金流/退款/製作 HOLD 不變。

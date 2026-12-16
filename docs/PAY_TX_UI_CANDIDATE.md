# PAY-TX-UI｜權威訂單工作台接合候選
2026-12-16。延續 Owner 無金鑰、開發優先、集中驗收後置；PAY-UI-BASELINE v1.1 不改。PR29 draft。
## 已實作候選
- cat-pay-transaction-http.mjs：僅 127.0.0.1 的 POST JSON、同源/Host、限量與局部限流；guest/member/owner 路由與 op allowlist，會員/owner 透過本機 Supabase /auth/v1/user 及 cat_account_session_active 驗證，交易 RPC 再檢查所有權與 active owner。無 provider HTTP route、無 hosted route。服務端 key 不出現在瀏覽器。
- cat-pay-tx-client.mjs：原 request/guest capability 的 sessionStorage 回復；會員測試 JWT 僅輸入與記憶體，不持久化/不放網址。checkout-demo 新增明示 tx=1 本機模式，復用四步 UI、合成收件、固定合成政策與色票，建立權威候選訂單；原 demo/mock/rehearsal/stage 模式保留。
- pay-tx.html / cat-pay-tx-page.mjs / cat-pay-tx-workbench.mjs / cat-pay-tx-ui.css：訪客單筆查詢與憑證下載、會員清單/分頁/歸戶、管理者統計與清單、訂單明細、付款/退款/對帳/製作狀態與歷史，依後端 revision 送出允許的操作。網路回應不明時保留同事件重試；失去身份/離頁清除 UI。原始設計使用既有 StudioRender50 獨立渲染作參考（尚未確認 NPR/珍珠等像素一致），實體顏料只顯示 owner projection。圖稿 V07–V09 仍待逐項比對。
- cat-pay-transaction-service.mjs 新增 owner workPacket，要求已核對、演練已付款、對帳相符、無退款；重算原設計/manifest hash，只回傳當時 revision 的製作交接預覽，不代表即時製作授權、不寫 studio_orders、不 dispatch held outbox。後續真正製作交接須獨立原子 release gate。
- cat-pay-studio-preview.mjs 提供僅本機可見的工作台入口；正式 Studio 仍唯讀預覽，尚未將 hosted UI/API 或正式登入與交易資料接通；不轉移既有 Studio token。
## 本機入口（本批未執行）
必須先在全新獨立 local Supabase 建合成帳號、owner/會員、既有 schema 與交易候選 SQL，建立固定 synthetic-tx-v1 policy（800/80/0/5，測試假設）及符合合成 fixture 的 palette/geometry；不得使用現有正式專案。設定 PAY_DISPOSABLE_DB=1、PAY_TX_LOCAL=1、PAY_TX_DB_URL=http://127.0.0.1:54321、PAY_TX_DB_SERVICE_KEY、PAY_TX_DB_ANON_KEY（均本機專用）、PAY_TX_LOCAL_SECRET（至少32 bytes hex）、PAY_TX_FIXTURE_PALETTE（合成 UUID）。Node 22 執行 node tests/pay-tx-harness.mjs，僅 loopback http://127.0.0.1:8769/。未核准公開 tunnel/hosted deployment。不需要 ECPay key。合成金流事件另由測試 CLI tests/pay-tx-synthetic-event.mjs 指定 orderId method kind data eventId 執行，非顧客/owner endpoint；CLI 仍需本機 DB 權限。未執行任何合成事件。
## 待完成與驗收
本批 IMPLEMENTED_UNVERIFIED。未安裝 SQL、未啟動 harness、未登入測試帳號、未執行 CI/瀏覽器/實機/權限驗收；不聲稱正式交易可用。待完成：本機 Supabase fixture provisioning 與 real Auth integration、HTTP/瀏覽器集中驗收，補足不明結果重試及角色隔離、製作交接原子 release gate、真正 provider evidence/查詢/退款 adapter（外部呼叫保持關閉）、正式 UI/工作室掛載與安全閘門。現階段使用本機測試 JWT 手動輸入，不是顧客正式登入體驗。單付款嘗試/全額退款/合成價格均為候選假設。保留所有既有測試及失敗歷史，最終集中驗收不得略過；正式 ECPay key、HTTPS stage、正式 migration/部署/啟用後置。

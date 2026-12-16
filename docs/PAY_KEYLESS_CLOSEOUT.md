# PAY-KEYLESS-CLOSEOUT｜無金鑰整合收尾
2026-12-16。Owner「繼續」；維持開發優先、集中驗收後置，PR29 draft，main 不改。PAY-UI-BASELINE v1.1 固定。
## 已提交候選
- cat-pay-tx-local-auth.mjs：僅 127.0.0.1:54321 的獨立 local Supabase password grant；只接受三個合成 email；不接受正式帳號。伺服器驗證 /auth/v1/user/session 並透過交易 RPC 再核對身份及 active owner。provider access token 僅留伺服器記憶體，瀏覽器取得短期 HttpOnly/SameSite=Strict opaque cookie（本機 HTTP 專用，絕不能照搬正式 HTTPS；正式必須 Secure 與既有 ACC session）。最多 30 分鐘、不續期、登出先清本機 session，provider logout best effort，重啟失效。沒有密碼或 JWT 紀錄、沒有跨域 CORS。局部限流非正式分散式限流。
- pay-tx.html、cat-pay-tx-page.mjs、checkout-demo.html/js、cat-pay-tx-client.mjs：本機 email/password 登入取代手動 JWT；可選訪客/會員購買，登入狀態跨結帳與工作台，失效與登出清除私人 UI。原訂單恢復綁定原會員 ID；每個 authenticated API 請求附預期 actor ID 並由 server 與已驗身份比對（非授權憑證），避免其他分頁更換帳號後讀寫錯誤資料。未安裝、未執行；登入/跨頁/跨分頁/登出競態需集中驗收。
- owner queue RPC/service/UI：以同一 SQL predicate 計算工作室統計及篩選清單，keyset pagination；等待付款、待核對/待授權、製作流程（含已授權待製作及品檢）、已出貨、待對帳、退款待辦、異常。卡片可點選切換 server filter，並保留入帳/退款/淨額。退款待辦只操作合成狀態，不發送退款 API。正式工作室仍是唯讀 preview；未將 hosted API 掛載至候選 SQL。
- tests/pay-tx-local-fixture.mjs：產生兩份 guarded SQL（authority/policy），只輸出文字、不連資料庫、不建立帳號。authority 要求空白 public schema、實際 local Auth 中僅三個已確認合成帳號、無候選/既有 authority 表與函式；建立最小 Studio authority fixture、色票與 session RPC（非現有 Studio 完整 schema），private definer + service-role invoker；policy 在 candidate SQL 安裝後 seed 合成政策。僅供新建的可丟棄 local Supabase。禁止在現有/hosted project 執行。
## 本機準備（未執行）
1. 在獨立目錄新建全新 disposable Supabase 本機專案（不要在現有 Cat-studio 目錄執行 reset、不要 link hosted project）。使用 CLI help 核對版本及命令。需要本機 Docker/Supabase CLI/Node 22；若未具備，無 DB 模擬版仍可用 node tests/pay-mock-harness.mjs（8767）。本批未新增套件、未開付費服務。
2. 確認 local API URL 為 http://127.0.0.1:54321，DB host 為 127.0.0.1:54322、資料庫 postgres，確認這是新隔離專案。從該本機管理介面建立並確認 cat-member-a@example.invalid、cat-member-b@example.invalid、cat-owner@example.invalid 三個測試帳號，各用獨立隨機測試密碼（至少12字元），不要用正式密碼或真實 email；不傳聊天、repo、CI。
3. 設定 PAY_DISPOSABLE_DB=1、PAY_TX_LOCAL=1。從候選 repo 執行 node tests/pay-tx-local-fixture.mjs authority，將輸出存於 repo 外的本機暫存 SQL；同樣生成 policy。人工核對後，**只在新隔離本機 DB** 按 authority SQL → supabase/pay_transaction_candidate.sql → policy SQL 順序安裝；psql 明確指定 -h 127.0.0.1 -p 54322 -d postgres -v ON_ERROR_STOP=1 -f <file>（本機 DB 帳密依該專案，不使用 remote URL）。遇錯即停止，不覆寫既有表。腳本不具備完整環境判斷能力；local host 本身不能保證 DB 沒有轉發，務必先人工核對。
4. 設定 PAY_TX_DB_URL=http://127.0.0.1:54321、PAY_TX_DB_SERVICE_KEY、PAY_TX_DB_ANON_KEY（僅 local project key；server 環境）、PAY_TX_LOCAL_SECRET（固定至少32 bytes 的隨機 hex，重啟保留才能使用原 guest 憑證）、PAY_TX_FIXTURE_PALETTE=0ca70000-0000-4000-8000-000000000001。執行 node tests/pay-tx-harness.mjs；只綁 127.0.0.1:8769，不公開 tunnel。用首頁進入 guest/member/owner 路徑、四步結帳、合成資料、登入。
5. 金流事件仍使用 tests/pay-tx-synthetic-event.mjs CLI（見 PAY_TX_UI_CANDIDATE.md）；不讓瀏覽器成為金流事件權威。測試完可停止/銷毀該獨立本機專案；不要執行對現有專案的清除操作。
## 正式啟用阻擋清單（未核准／未執行）
- [ ] 最終 runtime SHA：全套候選測試、真實 local Auth/session/role/RLS/REST、SQL advisors、原子交易/退款/製作撤銷競態、完整既有功能回歸。
- [ ] UI v1.1 固定圖稿 V01–V09 及後續授權畫面：雙引擎/四尺寸/真機、逐畫面截圖及差異。不得覆蓋原稿。
- [ ] 正式顧客/Studio 使用既有 ACC 身份與 HTTPS cookie、安全 CSRF/限流、資料保留/刪除/私人收件權限；正式 hosted handler、外部 provider evidence 持久化及權威寫入、實際製作單釋放尚未接通。
- [ ] Owner 核准實際價格、運費、交期、退款/取消條款、發票/隱私、付款授權/請款/撥款哪個條件才能製作；合成 800/80/0 及單次付款嘗試/全額退款不是正式政策。
- [ ] 確認 ECPay 個人商店權限與實際費用、公開 HTTPS stage callback、官方通知/查詢/ATM/遺失通知恢復與重試，真實退款另行批准。正式 key 由 owner 在 server env 設定，不貼聊天；key 存在不自動開放交易。
- [ ] 正式 schema 差異、備份/回退、部署及成本核准；不得安裝合成 candidate SQL 作正式 migration。正式付款證據、真實 PII 與正式 release 必須獨立設計及批准，模擬資料不得提升。
- [ ] 正式開關預設 OFF、分階段啟用、緊急停止及正式交易驗收明確批准。
## 未驗收與限制
本批所有程式 IMPLEMENTED_UNVERIFIED。未實際產生或安裝 fixture SQL、未建帳號、未執行本機/CI/真機/外部測試，未部署、未改正式 DB。Supabase 本機真實 auth schema、issuer、Data API/CLI 版本仍須核對；本機 authority fixture 不等同既有正式 schema。正式工作室 API 仍未掛載正式交易；外部 ECPay transport/evidence persistence 和正式製作權威仍是未完成的開發項目，不能說只差填 key。下一步：在不需要正式金鑰的範圍完成剩餘正式接合候選與集中驗收準備，並凍結 scope；不另開未授權工作。

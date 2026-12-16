# PAY-HOSTED-CANDIDATE｜正式介接候選與驗收收斂


## PAY-HOSTED-CANDIDATE｜2026-12-16 正式介接候選及集中驗收準備
Owner「繼續」；延續無金鑰、集中驗收後置。runtime（含待驗收 workflow）ff7bd578fa8a3b2ca0e1a0c9dda02a4c510b2cd2，IMPLEMENTED_UNVERIFIED。
- api/checkout.js 與 cat-pay-hosted-boundary.mjs：實際部署入口只有 GET capabilities，固定 enabled/checkout/memberOrders/guestOrders/studioOrders/externalPayments/manufacturingReleased=false，所有 POST 及 callback 均拒絕。環境旗標或金鑰不能解除硬性禁用。未部署。另有未掛載、注入式 hosted read-only boundary，沿用 ACC HTTPS origin / 已驗身份與 account-context HMAC，owner 經既有 identity bridge；只允許查自己的訂單、owner 佇列/統計，嚴格投影及分頁，拒絕 candidate/SIM namespace。真實 readService/DB 權限仍未實作或安裝；注入式契約不是正式資料權威。
- account.html/client 新增預設隱藏「查看我的訂單」，僅既有 member 身份及 capability 同時可用才出現；orders.html/client/css 準備正式會員唯讀清單、詳情、進度與跨分頁身份變更清除，當前顯示未開放。未接真實結帳或正式寫入。Studio preview 新增讀取正式停用狀態，不提供正式交易操作。Vercel 設定只增加候選 API bundling/私人頁 headers，未部署或更動 env。
- cat-pay-ecpay-transport-candidate.mjs：離線注入 fixture transport，生成已簽章的 QueryTradeInfo request 並交叉核對通知與查詢；不使用預設 fetch、不得正式模式、結果永不入帳/放行。正式 provider transport、實際證據持久化與原子入帳、真實收件、正式製作釋放及退款仍未完成，不等於只差 key。
- tests/pay-hosted-boundary.test.mjs 及 .github/workflows/pay-consolidated-candidate.yml 已撰寫未執行；僅 manual workflow_dispatch，分組 syntax/offline contracts 與 disposable PostgreSQL。GitHub 要求 workflow 在 default branch 才能 dispatch；現階段可由 Codex 在隔離 checkout 執行同等命令，或集中驗收時另核准 CI 路徑，不為觸發而合併 main。既有 stage/browser workflow、未驗收/失敗紀錄保持；仍須完整 local Auth/REST、兩引擎/真機、V01–V09 圖稿、既有功能回歸及安全驗收。未啟動任何測試或 CI。
- 本批結束後凍結非必要無金鑰功能開發，集中驗收以實際缺口修正為主，勿無限增加候選層。正式政策、外部證據及正式寫入/授權需獨立實作與驗收；正式 key、正式交易/DB/migration/部署需 owner 核准。Supabase API grants/RLS 官方文件已查閱，changelog.md 無法讀取，後續補核對。main、正式 DB、費用、其他 HOLD、UI v1.1 不變。

## 集中驗收順序（未執行）
1. 固定最終 runtime SHA，核對 main/PR29 及所有未驗收項目，先跑 syntax、offline contracts、disposable PostgreSQL（新建 cat_pay_tx_test），保留完整 log。
2. 按 PAY_KEYLESS_CLOSEOUT.md 建全新 local Supabase，執行真實本機 Auth、RLS、REST、跨分頁、交易併發、授權撤銷、退款、訂單歸戶與重送。不可用正式專案或實際顧客資料。
3. 依 PAY-UI-BASELINE v1.1 逐畫面比對 Chromium/WebKit、四尺寸與真機，另跑既有 CAT LAB/ACC/Gallery/Studio 回歸。所有未執行標記保留；只修必要缺口，不新增功能。
4. 以證據列出仍無法透過合成資料驗證的正式金流/資料權威項目及正式啟用條件，另獲 owner 核准才部署或接外部金流。絕不因已有 key 直接開放。

來源：https://supabase.com/docs/guides/api/securing-your-api 、https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow 。

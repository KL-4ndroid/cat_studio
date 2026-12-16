# PAY UI｜綠界直接結帳候選（2026-12-16）
Owner 本次明確要求「幫我實作完整的購買到付款介面，未來整個完成再填入api key」。此為隔離開發授權，不是正式交易、DB migration、收款或額外費用核准。SCOPE-B-01 其他 HOLD、QDM 舊 COM 計畫與會員安全契約不變。
基準 main 63b97648f9d98ad69dabfc8ec8a35a134fa699d5。候選 feature/cat-ecpay-checkout；不合併 main。 
## 已提交候選
- checkout-demo.html / cat-checkout-demo.css / cat-checkout-demo.js：作品及規格、配送、付款確認、成功/待付/取消失敗結果；示意價 800/副、宅配 80、工作室取件 0、最多5副、信用卡/ATM。這些均為未核准測試參數，不代表營運政策。合成收件資料，頁面不連網、不保存姓名/電話/地址、不收卡資料。結果一律標記模擬。直接進入頁面使用參考實品，不冒稱顧客設計。
- index.html 只在 ?checkout-preview=1 且非 admin/工程預覽的既有手工製作區出現「試用線上訂製（測試）」，同一 tab 傳遞 fullDesign V4 與雙耳 SVG（以 img 而非注入 DOM）及珍珠狀態；不修改作品/收藏、舊手工下載/私訊。沒有正式交易入口。
- cat-ecpay-checkout.mjs：server-only 純協定模組，簽章、驗章、測試/正式固定 endpoint、正式 default off、交易編號/金額/商店核對、SimulatePaid 不得轉已付款。不是 API handler，不會傳任何付款請求。官方文件 https://developers.ecpay.com.tw/2864/ https://developers.ecpay.com.tw/2902/ https://developers.ecpay.com.tw/2856/ https://developers.ecpay.com.tw/2890/。
- tests/ecpay-checkout-protocol.test.mjs：官方公開簽章向量及負向用例；CI 候選專項。尚待實際 CI、瀏覽器/實機，不能稱 PASS。
## 完成至可安全設定金鑰的剩餘必要工作
1. 核對既有 Studio order/Account V4 驗證、受信顏料快照、配戴及珍珠契約；正式售價/運費/物流/交期/退款/個資與發票政策由 Owner 核准。保留免登入創作及人工訂製。
2. 隔離新增 server-only 訂單與付款 attempt/event 表及 RLS/grants，與原始作品 immutable design/hash、左右耳渲染/顏料/配件、server 計價、數量、運費、收件資訊及最小留存綁定。以唯一 idempotency key + request hash 建立原子快照及訂單；不同 payload 同 key 拒絕。讀取本人/獨立高熵查詢憑證，禁止枚舉、禁止公開及跨帳號。收件資訊只供授權出貨。測試資料不得進正式環境。正式 migration 另批。
3. /api/checkout create/status/callback 等候選，先 stage-only、功能 default off；驗證 origin/CSRF/session/限流、server 價格、payload/設計限制，固定 canonical https origin。客戶端只用伺服器簽好的表單跳轉官方綠界頁，禁止輸入或記錄卡號。不得讓 stage 公開 callback 寫正式資料。必要時用受控隔離 HTTPS callback；不降低既有 Preview 安全保護。
4. ReturnURL 由 server 驗 CheckMacValue、MerchantID/TradeNo/TradeAmt/模式/付款方式與已保存 attempt，拒絕 duplicate fields、未知/錯配/模擬；重送與亂序用 DB 原子冪等狀態遷移，僅持久化成功後回 1|OK。前端返回不是付款憑證。交易查詢/對帳處理漏通知、付款失敗、取消、ATM 未繳、重複付款、退款及異常；不允許前端變價或偽造付款。不同 attempt 防重複收款，歧義進人工處理。
5. 以同一 checkout UI 接入 stage handler；訂單查詢安全、回頁及刷新恢復、未付不放行製作。工作室僅在真實已付、規格核對後進製作；stage 不寫正式製作單。保留人工 fallback。集中驗證真實綠界 stage、local DB concurrency、跨帳號、雙引擎/手機、既有全站回歸。通過後才稱完整候選。
6. 正式 MerchantID / HashKey / HashIV 僅由 Owner 填 Vercel 敏感 server env，不傳對話/前端/repo；另需 canonical origin、已批准 migration、已核准商品/配送及營運條件、收款權限、商業平台合規、備份、正式啟用 gate。填入金鑰不能自動開放真實交易。禁止自動更改正式環境或費用。


## PAY-STAGE｜2026-12-16 本批隔離開發
Owner 明確批准保留兩個模擬目標，已固定 [PAY_UI_BASELINE](PAY_UI_BASELINE.md)（文字、色彩、流程、原始 HTML/CSS/JS 固定 SHA；非對話像素截圖）。不改已核准外觀，完成頁額外保存 renderer/pigment/pearls。新增 stage-only V4/價格/收件合成資料契約、單件高熵查詢 token hash、不可變訂單快照與唯一付款事件 SQL 候選、原子 request/付款冪等、商店/金額/交易/方式/簽章檢查、拒絕模擬入帳、local-only REST adapter、未掛載 HTTP handler。全部禁止 production/製作放行；無新 Vercel route、無 hosted DB 寫入、無正式 migration。基準 main 63b9764、PR29；第一輪 CI 49681575143 protocol PASS、DB 函式 delimiter syntax FAIL，併發未執行；修復 a106c72，含 render 交接 e0b51e4，待最新 CI。真實 stage provider、受控 HTTPS callback、實際 Supabase local REST/Auth/RLS、限流、ATM 取號/對帳、UI 接入/雙引擎/實機、營運政策及正式配置仍未完成。SQL 僅 disposable 候選，不冒稱 migration；價格與運費仍示意。下一步以同一 UI 連接隔離 stage handler，再做真實綠界測試與集中安全驗收。其他 HOLD、main、正式環境、費用不變。


## PAY-STAGE-UI｜2026-12-16
Owner「繼續」：保留 PAY_UI_BASELINE v1.0、原四步暖陶 UI、原 demo 模式及手工訂製；僅明示 checkout-preview=1 + checkout-stage=1 或隔離 fixture 才進入 stage=1。
- cat-checkout-stage.js：凍結單筆 V4／render／數量／配送／付款及合成收件；高熵查詢憑證及 requestId 僅同 tab sessionStorage（含合成資料，無真實收件個資、卡號或金流密鑰），在 create 前保存。只接受 stage gateway 固定 URL/簽章欄位、金額/交易編號與返回網址契約；送出前標記已 dispatch。漏回應重試同 request，不自動另建訂單或重送已 dispatch 付款；真正完成後才可明確開始另一筆測試訂製。
- 維持四步 UI 與原樣式；ClientBackURL 指向既有 checkout-demo.html?stage=1&return=1；返回 URL 不作成功證據，只有 server status + 原裝置憑證可讀取結果。若原裝置設計已改變則不顯示錯誤作品；無原憑證 fail closed。測試已付永遠不放行製作。
- tests/pay-stage-harness.mjs：只綁 127.0.0.1，僅 allowlist 靜態資源／stage-fixture.html（合成作品）／既有 stage HTTP；手動 CLI 須明示 disposable stage、local Supabase URL、官方公開 test merchant、獨立核准的 canonical public HTTPS origin，不自動建 tunnel、無 Vercel API route。官方 AIO https://developers.ecpay.com.tw/2864/、測試 https://developers.ecpay.com.tw/2856/、ReturnURL https://developers.ecpay.com.tw/2878/；ClientBackURL 只返回，不含付款結果。真實公開回呼仍需受控入口與濫用防護核准，不能公開整個 local stack、不能降低現行 Vercel Preview protection。
- 瀏覽器測試經實際 loopback HTTP + disposable PostgreSQL 16，攔截 ECPay stage POST（不連外），驗證 320/390/1280/844x390、信用卡/ATM 選擇、簽章送出、SimulatePaid 不入帳、查詢/重整、遺失 create 回應、假返回/錯配預覽、同單重送、原 demo 保留及截圖。首次 run 49696663968：protocol/DB success；Chromium/WebKit 安裝失敗，ubuntu-latest 為 Ubuntu 26.04 不受 Playwright 1.57 支援；未執行瀏覽器斷言，不當作 UI FAIL 或 PASS。固定相容 Ubuntu 24.04，不跳過原測試；候選 runtime 9ceb0e8 待 run 49696911165。
- 無真實官方 stage 交易或可到達 HTTPS callback 證據、無真實 Supabase REST roundtrip／hosted migration／正式憑證／真實收款／正式部署。ATM 取號資料、交易查詢對帳、取消/退款、工作室接單及正式生產授權仍後續。下一有效工作：取得集中 CI 證據、受控官方 stage callback 前置及端到端；不啟用正式環境、不新增付費服務、不改其他 HOLD。


## PAY-KEYLESS｜2026-12-16 Owner 核准無金鑰優先
依 Owner 指示改為 A 無金鑰功能／模擬優先，B 官方 stage HTTPS/正式憑證/正式 migration/啟用集中後置，詳見 PAY_KEYLESS_PLAN.md。新增 mock 狀態核心、四步結帳 opt-in、顧客／金流／工作室模擬、ATM/退款/取消/對帳/製作/品檢/出貨、同 tab 儲存、獨立 loopback harness（無金鑰、無 DB、CSP 禁止外部請求）。不是正式登入、訂單權威或實際製作；真實 server 授權、持久化及角色整合仍是無金鑰待辦。前批 runtime 9ceb0e8 / CI 49696911165 4/4 PASS（兩瀏覽器各四尺寸、DB及8項 protocol，官方 gateway 替身）。本批新測試候選 e1ee890，尚待最新 CI，不冒稱 PASS。原 main 63b9764、PR29 draft、正式資料庫／金流／費用／其他 HOLD 不動。

# 永久驗收與回歸標準
Rev.1 | 2026-12-07
## 每批閘門
1. 核對 main/head/base/diff、完整 workflow logs、測試數、run/job IDs；不得將未觸發或 skipped 記為通過。文件批檢查 Markdown 路徑/連結和 diff 僅文件；既有紅燈仍阻擋合併。純文件批只在 runtime/SQL/tests/workflows 完全相同、既有受影響 CI 全通過且文件驗收通過時，可視為文件驗收，不得將未觸發的其他套件宣稱全站通過。
2. 既有 NPR frozen renderer 與批准紋理像素、自然/純色、48 strokes/12 colors stress、筆畫/擦除/undo/redo、PNG/JSON、收藏與保護、舊資料/legacy；禁止修改視覺斷言來通過。
3. 顧客跨尺寸與跨引擎（現有九尺寸 release gate、Chromium/WebKit 390/1280、弱網、無非授權 POST/3D、珍珠、雙指）；真機 iOS Safari/Android Chrome、實際下載、人工畫面核對需獨立記錄。
4. Studio owner/staff/停用/非會員、19 card 全流程、原照 hash、private storage、重送/CAS/歷史回退/色票及發布、ΔE00/多照片/製作顏料，完整既有 SQL、API、browser 與 disposable Supabase。正式 DB 只讀核對；不以測試寫正式資料。
5. Commerce 額外驗證識別碼猜測/越權、不可變快照、重複/併發/重放、錯配 SKU/數量/金額、未付/退款/取消、Webhook 偽造與亂序、失敗重試、對帳 fallback、查詢隔離、舊版無回歸。真實 QDM 測試必須另有授權。
## 本次證據
7 套 push workflows（詳 HANDOVER）6/7 PASS，後台完整 owner flow 失敗，相關後續測試未跑。已於同 SHA attempt 2（job 146368169881）完整重跑 SUCCESS，原先未執行項目全 PASS；合併後觸發 CI 最終 7/7，首次逾時根因仍未知。此前顧客 release/visual/perf 等舊證據不是此次 SHA 的完整回歸。現行各 workflow 具有 paths 條件；下一批應確認 workflow_dispatch 或等效隔離 harness 在同一候選 SHA 執行完整套件，不使用正式寫入。
部署：核對 production index hash 或 deployment SHA 才宣稱上線；Vercel preview 不阻塞開發，正式部署/真機未驗不可宣稱已驗收。回退採窄範圍反向 commit/關旗標，不重置資料。

## 完整隔離驗收入口（HANDOVER-02 候選）
.github/workflows/handover-regression.yml 以同 SHA 重用 23 個既有離線 workflow，保留原本觸發與 jobs；MVP cross-engine 兩 jobs。候選新增登入 orders 延遲→nav disabled/aria-busy→解除→19 款載入測試。CI 不得把 cancelled/skipped 視為 PASS。三個 hosted smoke（mvp-06-hosted / cal-mvp-hosted / uiux-14e-preview-anon）依實際部署另外驗證，preview 可用性不阻塞開發。首次 full gate 結果待核對。

## HANDOVER-FINAL 首輪結果
47746371227 / 96eae7ed：22/24 success，失敗為 UIUX-01 歷史路由 0/9 與 disposable Supabase startup。工程路由顯式化不改 public 2D；local start 重試只限啟動前，不重試/跳過任何 SQL、Auth、REST、Storage 或測試斷言。最終仍需新 SHA 24/24，保留原 first-attempt failure。參見 HANDOVER.md。

## 最終隔離驗收封存
候選 a7582bcf9f901ba63654fcd2165daa2cd870d257，完整隔離 CI #47750974304 attempt 1：24/24 success，0 fail/skip；24份完整 job logs 已取回核對。UIUX-01 146403475395 9/9；UIUX-02 146403475299 9/9；disposable Supabase 146403475408 首次啟動即成功，完整 Auth/REST/Storage、原始檔、19作品、歷史、CAS、palette 與 PHOTO-06/CAL-PHOTO PASS；STUDIO 146403475401 延遲登入導航及 19 cards PASS；MVP Chromium 146403475292 / WebKit 146403475162 自然/純色、48 strokes、下載、行動觸控模擬 PASS；release gate 146403475378 PASS；performance 146403475465 12 samples PASS；COLOR 146403475329 17 unit + 6 browser PASS；visual V2.2 146403474898 50+25 technical rows、75 presentation PASS；SQL 146403475435、API 146403475720 35 unit PASS。初次 local startup 精確原因未知；新重試分支本輪未觸發，不宣稱已驗其故障路徑。三套 hosted smoke、正式部署 SHA、實機與人工材質審查尚未驗；歷史 3D technical pass 不表示公開 3D 上線。
封存純文件後以已驗收 SHA 的非 Markdown tree 一致性、PR merge 結果、main 遠端 tree 查核；不得把未執行的 hosted/實機或尚未觸發的故障分支當作通過。

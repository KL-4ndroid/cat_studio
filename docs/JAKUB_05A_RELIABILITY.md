# JAKUB-05A｜操作可靠性（候選）
2026-12-08。基準 12c4959387cec539b235aaaf39799425d7aaa46b。V23-02c HOLD；CAT GALLERY PR #21 同檔 index.html，但 patch 僅在 stylesheet、footer、尾端 share mount，本批 hunks 不重疊；後續合併仍須驗證雙方功能。未改 PR 或共用根文件。
- J01：MVP 畫面切換後 focus 至有 aria-labelledby 的新區域；只在實際切換且非 admin 時，保留既有 scroll、modal、繪圖與初次載入。更新 document.title。
- J02：原完成頁已有 collection status，補足失敗提示不因修改名稱消失、成功重試清除。編輯頁／收藏冊新增持久 inline status；匯入錯誤提供可操作的 JSON 重選指引、收藏容量及儲存錯誤有備份指引。既有資料契約及 rollback 不變。無新增套件。
- J03：source 確認 bucket 以 pointerdown/up 選點，未找到鍵盤路徑。先保留為獨立待驗收項；不得為鍵盤便利而改掉已批准 bucket renderer、命中區或筆畫規則。
- tests/mvp-05-browser.mjs 原 assertions 保留，新增 390/1280 Chromium/WebKit 的鍵盤進入完成／編輯／收藏頁焦點，模擬 savedKey quota 失敗、名稱修改仍保留錯誤、重試成功、錯誤 JSON 不更動 pair/collection、toast 消失後持續可讀、重選後清除。全部隔離 localhost；未在正式 DB/顧客資料操作。新增測試尚未實際執行，不宣稱通過。
- 使用 better-accessibility (focus/announcement)、better-writing (recovery)、cat-lab-ui-quality。未驗實際螢幕閱讀器與真機。依最新 CI 再決定是否推進 JAKUB-05B；原 NPR、顏料、PNG/JSON、3D/交易/公開作品發布維持。

## 發布閘門與手機回歸修復
- 首批 commit c35e3545f1566957b348b6d05dfc32c2dab2bfc6 觸發 UIUX-02 #47972985952 job 147163426718，4 pass / 5 fail，手機「too much space before canvas」；空 p 仍是 flex child，新增 :empty 脫離排版但保留 live region，不降低舊測試。
- UIUX-06 #47972986011 job 147163426508 在凍結來源檢查失敗，瀏覽器未執行。核對 19123940cfd0f1af6f564e074ba5d4cbb79186dd→main 的 3D/assets 差異只有先前 V23 試驗 cat-preview-3d-visual-v22.js。恢復該檔原始 blob adbf4a34f829fc60c7acaa314a3b10d03b33f655；將未批准的候選原封不動保存於 cat-coat-study-qa.mjs（blob 4923e05f4683a5062df6ffc443d614cf84f373b2），只由工程 QA 頁明確載入，既有 customer freeze assertion 不變。無參數材質修改。原 V23-02c #47963624236 job 147131951199 原 D 50/50、候選 67/75，FAIL；仍 HOLD，保留門檻及失敗證據；檔案隔離可能自動觸發既有 QA workflow，非恢復開發。顧客 3D 仍關閉。
- 尚未取得修正後 CI；不得宣稱通過。CAT GALLERY 無上述檔案衝突。
- 第二批 69d2721：MVP cross-engine #47973360096、UIUX-06 #47973360119、performance #47973360235、V1.9 #47973360134、V2.3 #47973360278 SUCCESS；UIUX-02 #47973359986 仍 4/9，失敗集中非 MVP Concept1 路線空 live region 未套用 .cat-mvp 限定 CSS；將空狀態規則移入 index 共用樣式，保持原測試。Visual #47973360237 原 D 50/50、stress25/25、presentation75/75，coat67/75 FAIL（HOLD）。新修正未驗收；不把 HOLD 改成通過。

# JAKUB-05A｜操作可靠性（候選）
2026-12-08。基準 12c4959387cec539b235aaaf39799425d7aaa46b。V23-02c HOLD；CAT GALLERY PR #21 同檔 index.html，但 patch 僅在 stylesheet、footer、尾端 share mount，本批 hunks 不重疊；後續合併仍須驗證雙方功能。未改 PR 或共用根文件。
- J01：MVP 畫面切換後 focus 至有 aria-labelledby 的新區域；只在實際切換且非 admin 時，保留既有 scroll、modal、繪圖與初次載入。更新 document.title。
- J02：原完成頁已有 collection status，補足失敗提示不因修改名稱消失、成功重試清除。編輯頁／收藏冊新增持久 inline status；匯入錯誤提供可操作的 JSON 重選指引、收藏容量及儲存錯誤有備份指引。既有資料契約及 rollback 不變。無新增套件。
- J03：source 確認 bucket 以 pointerdown/up 選點，未找到鍵盤路徑。先保留為獨立待驗收項；不得為鍵盤便利而改掉已批准 bucket renderer、命中區或筆畫規則。
- tests/mvp-05-browser.mjs 原 assertions 保留，新增 390/1280 Chromium/WebKit 的鍵盤進入完成／編輯／收藏頁焦點，模擬 savedKey quota 失敗、名稱修改仍保留錯誤、重試成功、錯誤 JSON 不更動 pair/collection、toast 消失後持續可讀、重選後清除。全部隔離 localhost；未在正式 DB/顧客資料操作。新增測試尚未實際執行，不宣稱通過。
- 使用 better-accessibility (focus/announcement)、better-writing (recovery)、cat-lab-ui-quality。未驗實際螢幕閱讀器與真機。依最新 CI 再決定是否推進 JAKUB-05B；原 NPR、顏料、PNG/JSON、3D/交易/公開作品發布維持。

# V23-02c｜封層精修驗收與 UI Skills 接續

2026-12-08。開始基準 main 6192c1e004665c14f5fb827c62378a4f2930b0af。CAT GALLERY PR #21 open；本批只改視覺 QA 文件、workflow、專案內 skill，不改共用根文件、顧客 runtime、色票、DB 或發布設定。

- 已讀 12/7 A/D CI #47892122819 artifact 16092985600 的 batch.json：50/50 baseline、25/25 stress、75/75 presentation、15/15 bottom；58,950 exact-metal pixels, max RGB delta 0。該報告無 coatStudy，不能用於新封層通過結論。
- 原封層 CI #47961904162 與 UI 修正 CI #47962840718 本輪檢查時 queued，未取得新材質渲染。保持 D 為預設；不宣稱 V23-02c 通過。
- 實際使用 better-interface、better-writing、better-accessibility 的結果呈現原則：原工作台批次完成只顯示舊 D 結果，未披露封層精修；修正為兩者分開、實際執行數、技術結果、下一步與未發布。未執行新瀏覽器/真機/螢幕閱讀器驗收。
- 強化 coat-only 原 gate：額外要求舊鼻部 5x5 內縮核心零差異、至少有一組上色區像素實際改變，記錄 change/core 指標。不降低任何既有門檻。CI 檢查結果文字與 JSON 一致。保留技術/視覺分離。
- .agents/skills/cat-lab-ui-quality/SKILL.md 將已 pin Jakub skills 納入 CAT LAB UI 開發及驗收；不得自動執行 user-invoked skills 或外部腳本。

下一個 gate：最新相關 CI 實際成功、75 筆 coat rows、無 nose/brightness/saturation 問題、完整 26 張精修比較圖及實品視覺審查；不以數字自動鎖定 D。原實品資料不需要重傳。

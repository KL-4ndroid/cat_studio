# V23-02c｜封層精修驗收與 UI Skills 接續

2026-12-08。開始基準 main 6192c1e004665c14f5fb827c62378a4f2930b0af。CAT GALLERY PR #21 open；本批只改視覺 QA 文件、workflow、專案內 skill，不改共用根文件、顧客 runtime、色票、DB 或發布設定。

- 已讀 12/7 A/D CI #47892122819 artifact 16092985600 的 batch.json：50/50 baseline、25/25 stress、75/75 presentation、15/15 bottom；58,950 exact-metal pixels, max RGB delta 0。該報告無 coatStudy，不能用於新封層通過結論。
- 原封層 CI #47961904162 與 UI 修正 CI #47962840718 本輪檢查時 queued，未取得新材質渲染。保持 D 為預設；不宣稱 V23-02c 通過。
- 實際使用 better-interface、better-writing、better-accessibility 的結果呈現原則：原工作台批次完成只顯示舊 D 結果，未披露封層精修；修正為兩者分開、實際執行數、技術結果、下一步與未發布。未執行新瀏覽器/真機/螢幕閱讀器驗收。
- 強化 coat-only 原 gate：額外要求舊鼻部 5x5 內縮核心零差異、至少有一組上色區像素實際改變，記錄 change/core 指標。不降低任何既有門檻。CI 檢查結果文字與 JSON 一致。保留技術/視覺分離。
- .agents/skills/cat-lab-ui-quality/SKILL.md 將已 pin Jakub skills 納入 CAT LAB UI 開發及驗收；不得自動執行 user-invoked skills 或外部腳本。

下一個 gate：最新相關 CI 實際成功、75 筆 coat rows、無 nose/brightness/saturation 問題、完整 26 張精修比較圖及實品視覺審查；不以數字自動鎖定 D。原實品資料不需要重傳。

## V23-02c 補充獨立公式探測（2026-12-08）
- 本次基準 62b384101b6198e00e89be42f4b03079cbebff21，實際查詢 CI #47961904162 / #47962840718 / #47963624236 仍 queued；後者 job 147131951199。未取得新 coatStudy artifact。Production deployment 已確認 READY 且對應此 SHA（非瀏覽器驗收）。
- 本機無法下載完整 CAT6 GLB；Chromium 144 在五種 WebGL2 啟動配置均無法建立 context。此為本機限制，不推論正式網站或 GitHub runner 故障原因。
- 另以 NumPy 轉寫同 SHA 的 studioPanel/glazedEnamel 公式，512×512 投影半球（每色 205,892 個內部樣本）、相同 D diffuse/shoulder/Fresnel/填光；只替換既有 coatStudy 的主光源方向、半尺寸、feather 與強度。以 8-bit RGB 近似及相同線性亮度統計。五種色 blank #E9D9C8、black #22201D、white #F0F3EF、yellow #E7B838、blue #005DFA 的 P50/P10 差值皆 0；近飽和比例差依次 0、0、-0.00052455、0、-0.01674179；5/5 通過對應的代理亮度/暗部/飽和門檻。
- 半強度主反光樣本數 6250→2451（可見半球 3.03557%→1.19043%，減少約 60.8%）；包圍盒 78×111→101×29 px。實際變色樣本比例約 4.42–4.91%。這是合成曲面公式探測，不是 GPU/真實模型、鼻部隔離、花色或實品驗收。需特別檢查反光縮小是否削弱透潤感。不調參、不增加候選、不降低門檻。
- 本輪僅封存紀錄，沒有 runtime / shader / workflow / DB 修改；不再觸發額外重複 CI。原 D 保持預設；V23-02c-2/3 尚未通過，releaseEligible=false。取得最新 CI 原始 75 筆、26 張截圖後才能繼續。實機及螢幕閱讀器仍待驗。

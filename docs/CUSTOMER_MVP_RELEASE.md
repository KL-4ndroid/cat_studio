# CAT LAB Customer MVP 1.0｜優先顧客公開版
2026-12-05；基準 5956bbb79e56c2c7fafe5cb850862d0fa8632512。上一輪 4d.2 SQL #47496548840、disposable Supabase #47496548902 SUCCESS、Vercel dpl_9y5YZt1L9KmZAXaYqM25oibfT4RT READY。使用者要求優先推出顧客完整可操作版本，先不要求雲端送單。
## MVP 明確範圍
- 公開同源入口 /?release=mvp：Concept1、CAT6 2D、左右耳、色票、畫筆、油漆、橡皮擦、進階色塊、復原重做、縮放、19款照片/近似2D花色與套用確認、參考照片取色、珍珠外觀開關、完成、收藏、恢復、PNG分享/訂製圖、V4 JSON匯出入。使用現有資料契約，非全新重寫。
- 手動訂製：下載 PNG 與 JSON，再由顧客透過既有聯絡方式交給品牌。MVP不掛載送單控制、不註冊送單handler，不會因MVP操作發出訂單POST；既有公共API及舊路由不改。只讀 palette/presets/rules 保留，失敗可用參考色，實際顏料由工作室確認。
- 保留既有無參數/legacy及工程路由；MVP顧客路由固定2D，即使附加preview參數也不會開3D。保留所有顧客資料、原照、鹿頭Logo、既有工作室後台、DB與旗標。未要求用戶提供UUID。
## 凍結與驗收
原 gate 19123940cfd0f1af6f564e074ba5d4cbb79186dd 對 renderer/assets 仍原樣鎖定；API/SQL自該基準只變更 api/studio.js（13新增1刪除，physical dispatch/錯誤映射/versionById精確驗證）、physical pre/postflight及v140/v141/v142五份SQL，已讀取差異及相應隔離CI證據。重新凍結於 5956bbb79e56c2c7fafe5cb850862d0fa8632512，新增 backend modules、package/lock 檢查，仍要求舊基準到新基準精確檔案清單。此次不修改後端，不降低22案例；增加MVP網址組合及完整顧客bucket/下載/收藏回歸。實機iOS/Android及QDM如適用仍未通過，不宣稱正式驗收完成。MVP URL在驗收前為可測試候選。無參數切換不是本批必要條件。

## MVP-04｜九尺寸、手動訂製及弱網安全
上一批 d123dc665c416677fc746168b90c6a828e80e5af：八套CI全成功（release 47502318775、calibration 47502318743、inspiration 47502318792、V1.9 47502318810、9尺寸 47502318834、V2.3 47502318827、visual 47502318787、performance 47502318813），Vercel dpl_G8f7PPVxidp3Y4wxG9Jn4eE7AV6i READY。實際logs：calibration 10/10、MVP 390/1280 full flow、visual 50/50 + stress25/25、presentation75/75、fatal=null。保留原22 gate，新增MVP九尺寸+弱網（共32），四尺寸成功色票合成fixture、五尺寸503 fallback；MVP專屬 palette fetch deadline 4s（原12s，非真實網路速度保證），不在創作中再套用遲到色票。手動訂製展開 focus/scroll、aria-controls/expanded、兩檔備份提示；逐尺寸檢查訂製控制44px、零溢出、實際JSON下載、2D/珍珠與既有PNG/收藏檢查。MVP 390/1280真實PNG，全部測試禁止POST及3D載入。未變更資料契約、API、DB、正式預設、flags或素材。CI待驗收；真機iOS/Android及人工畫面核對仍待，QDM嵌入如適用。後續 MVP-05 實機測試與修正；通過發布閘門才確認公開入口與預設切換。

## MVP-05｜跨瀏覽器及作品取代保護
MVP-04 f2600c4bc059dd8182cd8f4bdd52c231b1c15a46：7/7 CI SUCCESS；發布 47503018253 32/32（job 145621052961），Vercel dpl_8xA7f8F6mz9g8JQQt5Bg75BN9GMg READY。稽核發現匯入JSON、開啟收藏可直接取代當前作品，MVP專屬加入有效性先驗、明確取消/確認及匯入讀取序號，保持既有格式與legacy行為；不改舊作品。新增Chromium與WebKit (Playwright 1.51.1) 390/1280獨立隔離完整流程、油漆與左右耳、收藏、PNG 1040×640、1080×1920/1350、JSON、匯入與收藏取消/確認、legacy同源相容、19花色與無POST/3D；保留32 gate、既有回歸。WebKit Linux不是iOS Safari真機；Chromium觸控模擬非Android真機；QDM外部連結/嵌入未驗證。CI待實際結果。MVP-06先準備可回退發布，實機仍須使用者實際裝置；不將自動化視為真機。
MVP-05 首輪 WebKit job 145624209677 安裝失敗：ubuntu-latest 已為 26.04，Playwright 1.51.1 無該平台 WebKit。將新專項 runner 固定 ubuntu-24.04（既有 Playwright 版本與驗收斷言不變）；重新執行，未把安裝失敗當成產品通過。

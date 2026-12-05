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

## MVP-06｜發布準備與真實部署 smoke
固定 production 公開 origin，讀取部署 index 並與當前 checkout SHA256 完全相等才進入真實網站 Chromium 390/1280；無密鑰、不攜帶正式登入、不模擬 API 回應，所有非 GET/HEAD/OPTIONS 請求中止並視為失敗，禁止第三方網路與3D載入；使用全新 browser context 和合成創作，只在本機保存，驗證實際色票狀態、畫筆、PNG、V4 JSON、19款花色。此為真實部署自動化 smoke，不是手機真機。使用者要求推進至MVP-06；既定 iOS Safari、Android Chrome 真機與人工視覺驗收仍未執行，QDM嵌入尚未要求。首發可使用同源專屬網址 https://catstudio-ivory.vercel.app/?release=mvp ，現有根入口及 ?ui=legacy 不變；沒有將真機未驗收的狀態標成正式預設切換完成。待發布 gate 確認後再以最小路由 commit 變更預設、保留legacy，不修改資料/DB、不回退整個main。實機必驗：空白、色票、畫筆/油漆、雙指、左右耳、19花色、珍珠、收藏/恢復、PNG/JSON實際存檔和開啟、匯入取消、橫向，保留既有資料；若嵌入QDM另驗下載與localStorage。首發採獨立頁連結而非iframe可避免未驗證的嵌入限制。CI待核對。

### MVP-05 / MVP-06 技術驗收證據（2026-12-05）
功能 SHA c81a79c1fe63c4126215376141e84a3763b89538，七套既有回歸 47504043270/47504043271/47504043283/47504043245/47504043259/47504043284/47504043197 全 SUCCESS；首次 cross-engine 47504043195 Chromium 成功、WebKit平台安裝失敗。runner-only SHA 30dafea0a813e86c0eb32283d7e5ce2a633871d9，cross-engine 47504117006 SUCCESS：job 145624443348 Chromium 390/1280 PASS；job 145624443620 WebKit 390/1280 PASS。MVP-06 部署 smoke SHA ff5bfad35db73fa8bded1b942295d170051f8329、Vercel dpl_97DraAPVaDRKuunU4oWrfdn13AVe READY 同 SHA；CI 47504299106 job 145625005509 SUCCESS，正式公開 index bytes SHA256 8d096523186fb6a290013f067a6badf9ca17989726b6081be8e25804ef59e1bc 與 checkout 完全相同、390/1280 均 PASS、palette=published、無POST/3D及外部origin。沒有真實客戶寫入。已提供公共同源 MVP URL；工程自動化與部署準備通過，正式首頁切換維持 HOLD，因既定iOS/Android實機與人工視覺驗收未執行，QDM iframe未驗。建議首發用獨立頁連結先做受控實機/小規模測試，不把正式預設已切換或實機已驗收寫成完成。此證據補登僅docs，不改runtime、資料或設定。保留原路由，後續若真機批准，核對最新main，調整預設判斷及測試、全回歸後確認部署；回退採 ?ui=legacy 或最小反向commit，不重置main。

# UIUX-14a/b｜從畫布到耳環
基準 RC1 945cbe7852aaf1de75302ef1f879f00f64273b42。使用者同意19款實體/2D錯時翻牌及花色起始方案。原生CSS/JS優先，無第三方runtime、CDN或WebGL。公開預設與正常Concept1不變；候選 ?ui=concept1&inspiration=1，僅在原成品靈感區接近可見才載入。
已讀取12/4兩張19款總覽，個別PNG及兩ZIP存在Library，但raw_file materialization denied（無授權原始位元組路徑）；不能匯入原圖或以生成圖替代實品。manifest 19個photo:null，尚不提供實品翻牌。照片接入須用使用者原圖，保留透明及原貌，明確配對01–19，檢查透明alpha/尺寸/完整性及壓縮，之後更新manifest。此階段未取得照片原始檔。
19款花色依總覽目視重建，名字為工作名稱，色值為近似參考不是取色/校準；使用當前已載入公開啟用色票最近色ID及現有CAT6 shape/brush渲染，不新增顏料、不改色票，可能因色票不含黃等色而有明顯差異，需使用者後續校正。實品含耳夾金屬，2D保留原純貓頭+珍珠，不宣稱精確預測。顯示先6桌機/4手機，可展開19，點選模板經現有restoreDesign，已有畫作需確認，取消不改資料；無照片僅2D草稿、禁用翻牌，無錯誤圖片。
動畫模組具照片成功載入後才自動/手動翻轉、6s初始+900ms錯時、7.2s實品/4.2s設計、720ms轉換、單一timer、IntersectionObserver、背景頁暫停、reduced-motion、手動固定、全區暫停。仍需實際成對照片、UI及自動化驗收（含照片mock，非真實照片驗收），詳細放大對照14d延後；尚未通過真機。不得把此候選當作RC1正式發布，原凍結runtime仍可透過原網址回歸。本輪無DB/正式訂單/原始作品修改；使用者明確同意後才公開。

## 14b 素材驗證與回歸修正（2026-12-05）
使用者重新上傳兩ZIP，完整CRC通過，19個原始PNG均256×280 RGBA且alpha 0..255，目視編號和花色對應。原始PNG總1,186,491 bytes，未重新編碼。已生成本機CAT-LAB-14-original-assets.zip（19 PNG+manifest），SHA256/size記錄到inspiration-assets/expected-manifest.json。當前GitHub工具僅接受UTF-8/base64字串，無容器檔案直傳，容器無GitHub網路/授權；原始圖片尚未提交。提供一次性素材包及指定資料夾；接入需上傳19PNG與manifest.json；不把預期manifest當作實際存在證據。新載入器限完整manifest和固定同origin檔名，實際256×280圖片decode才啟用翻牌。無照片仍明確標記2D草稿。
14a 四套既有CI因cloudCustomer50();\n})();注入錨點被拆開，在測試執行前失敗；效能CI成功。修正將候選初始化移至原cloudCustomer50呼叫之前，恢復原精確錨點，不放寬既有測試。新增獨立gallery CI：原RC1無載入、缺圖、19款展開、取消覆蓋、mock照片手動/自動/暫停/reduced-motion、原圖存在才核對完整SHA及實際decode。mock僅隔離測試，不作實品發布素材。新CI及Vercel尚待確認；維持opt-in。

# UIUX-10a｜效能基準
2026-12-04｜固定基準 ce391f83c5f8543ba92cdc5804f7eedf24039c00
本批不改 index/CSS/模型/資料或正式預設；僅新增獨立測試、CI、文件。09c 四套CI通過。來源稽核：cloudCustomer50 boot 在 palette API 回應前 inert（timeout12s）；3D 已 dynamic import；renderAll 每次筆畫提交 syncPair、重建選色/區域/預覽/色票與 SVG；renderDraw 每次 innerHTML 重建色票。這些是候選瓶頸，不等於已測得瓶頸。先量測，避免改動草稿安全與正式顏料發佈語意。
固定條件：Chromium/SwiftShader，Playwright1.51.1，CJK字型，localhost，390x844 dpr2 CPU2x、1280x900 dpr1 CPU1x；每裝置3個全新context；palette API 隔離503延遲150ms，其餘隔離503，無正式送件。真實網頁不注入測試版HTML，只加觀察器/資源計數。記錄瀏覽器版本、ready/DOM時序、資源 bytes/路徑、16筆固定座標操作及pointerup→第二次RAF、色票childList變更、首次3D/後續兩次、背面旋轉、3D關閉資源釋放、story設計/3D生成時間、long tasks。驗證每筆實際存入草稿、預覽不改草稿、3D不提前載入、無pageerror/正式POST，WebGL建立釋放相等。每次輸出原始值、median/p90/max；3樣本p90接近最大，僅作診斷，不當真機承諾。Automation時間含操作/等待開銷，commit至第二RAF不是精確paint或FPS。初始bytes依ResourceTiming當下完成項目，不含未完成請求。
CI固定 worktree 比對基準與HEAD，同一runner；runtime未改只跑基準。後續10b修改後自動重跑兩組。無硬性毫秒門檻，功能/資料完整性硬性門檻保持；效能差異需看多次結果而非一次秒數。真實成功API/慢網路、Safari/Android實機、QDM嵌入未涵蓋；後續補測。10a尚無數字，待CI；10b僅按證據最小改善，10c回歸比較。

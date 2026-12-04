# UIUX-10a｜效能基準
2026-12-04｜固定基準 ce391f83c5f8543ba92cdc5804f7eedf24039c00
本批不改 index/CSS/模型/資料或正式預設；僅新增獨立測試、CI、文件。09c 四套CI通過。來源稽核：cloudCustomer50 boot 在 palette API 回應前 inert（timeout12s）；3D 已 dynamic import；renderAll 每次筆畫提交 syncPair、重建選色/區域/預覽/色票與 SVG；renderDraw 每次 innerHTML 重建色票。這些是候選瓶頸，不等於已測得瓶頸。先量測，避免改動草稿安全與正式顏料發佈語意。
固定條件：Chromium/SwiftShader，Playwright1.51.1，CJK字型，localhost，390x844 dpr2 CPU2x、1280x900 dpr1 CPU1x；每裝置3個全新context；palette API 隔離503延遲150ms，其餘隔離503，無正式送件。真實網頁不注入測試版HTML，只加觀察器/資源計數。記錄瀏覽器版本、ready/DOM時序、資源 bytes/路徑、16筆固定座標操作及pointerup→第二次RAF、色票childList變更、首次3D/後續兩次、背面旋轉、3D關閉資源釋放、story設計/3D生成時間、long tasks。驗證每筆實際存入草稿、預覽不改草稿、3D不提前載入、無pageerror/正式POST，WebGL建立釋放相等。每次輸出原始值、median/p90/max；3樣本p90接近最大，僅作診斷，不當真機承諾。Automation時間含操作/等待開銷，commit至第二RAF不是精確paint或FPS。初始bytes依ResourceTiming當下完成項目，不含未完成請求。
CI固定 worktree 比對基準與HEAD，同一runner；runtime未改只跑基準。後續10b修改後自動重跑兩組。無硬性毫秒門檻，功能/資料完整性硬性門檻保持；效能差異需看多次結果而非一次秒數。真實成功API/慢網路、Safari/Android實機、QDM嵌入未涵蓋；後續補測。10a尚無數字，待CI；10b僅按證據最小改善，10c回歸比較。

## 10a 量測證據 / 10b 變更
Run 47334681514 SUCCESS，job 145046937384，artifact 15840531985；6/6，Chrome 158.0.8127.88，手機與桌機各3次。中位數 ms（手機/桌機）：ready 329.3/236.2、首筆257.3/165.4、連續筆畫193.2/186.1、pointerup至第二RAF47.8/99.2、首次3D464.7/450.7、重複3D489.4/467.1、視角112.1/92.5、2D分享450.3/352.5、3D分享699.8/683.2。初始資源編碼量478410 bytes（當時已完成資源），長任務中位數初始1/0、全程6/4；手機ready最大2273.4、首次3D最大2072.6，樣本小且波動大，不直接歸因於特定瓶頸。每輪16筆的色票childList重建均16，確定為不必要的DOM替換。
10b 唯一runtime修改：Concept1 renderDraw 依有序公開id/name/hex signature重用色票button，僅在選中狀態不同時更新 aria-pressed；來源清單、名稱、顏色、順序或可用性變更仍重新渲染，原版行為不變。未改畫布、筆畫、資料存取、3D或API等待語意。九尺寸加入節點identity/selection/undo redo；歷史匯入測試加入同id名稱/HEX變更、停用色排除、還原完整payload。隔離測試顏色非正式色票。效能head硬門檻固定16筆0次色票childList重建；不設不可靠的絕對毫秒門檻。10c須讀取同runner baseline/head結果，若功能退步先修正或回退；尚無實測新版耗時，不宣告百分比改善。

## 10c 同runner驗收
47336543715 baseline/head 各6/6，四套回歸47336544190、47336544158、47336544179、47336543709 SUCCESS。手機/桌機色票重建16→0。連續筆畫中位數手機241.1→248.6ms、桌機248.2→230.2ms；pointerup至第二RAF手機56.2→95.0ms、桌機143.8→133.6ms，差異有波動，無證據宣稱普遍速度提升。節點重用及資料相容性通過，保留。後續因顧客3D暫停需求，舊3D效能測試用明確preview=visual-v24模式以維持可比較性，不代表顧客3D仍開啟。

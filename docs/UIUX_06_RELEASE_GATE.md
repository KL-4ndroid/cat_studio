# UIUX-06a｜Concept 1 發布前檢查
2026-12-04｜候選基準 e0496af79fcff6de30649f06a5ef2cb400389a65
本批僅新增測試、CI 與文件；不切換正式預設 UI，不改 index、CSS、模型、色票、後端或資料庫。
05b 顧客候選 CI 47326340273 在建立本檢查時尚在執行；既有顧客回歸 47326340435 與 47326340271 已 SUCCESS。必須先取得 05b 通過證據；若失敗，先修正且重新驗收，不得跳過。
比對正式視覺基準 19123940cfd0f1af6f564e074ba5d4cbb79186dd：此次 UI 專項僅 index.html、CSS、docs、tests、workflow 變更，無 renderer/assets/api/supabase 變更。新增 gate 以 git diff 鎖定上述受保護來源，觸發既有 visual-quality-v22 完整重新驗收。
新增 8 個 release gate 案例：預設舊 UI 與旗標隔離、桌機/手機歷史色票收藏切換新舊UI及重新載入、桌機/手機載入3D失敗回設計圖、桌機/手機3輪WebGL資源釋放與作品快照、指定文字/背景 token 4.5:1 與鍵盤動作。所有案例採 localhost 隔離 API、假資料；無正式送件。對比度只驗指定 token，不代表完整無障礙認證。Chromium 模擬不代表 Safari 真機。
發布條件（缺一不可）：05b九尺寸成功、既有14顧客案例及V1.9回歸、完整視覺75+75+15、新增8案例、Vercel對應SHA、實際新版截圖與使用者真機確認。實際QDM嵌入視適用性另測。待使用者明確同意才切換預設，保留 ?ui=legacy 回退（當前無參數仍舊UI）。V25+不自動恢復。
建議真機驗收：使用 /?ui=concept1，空白開始→畫筆/色塊→復原→左右耳→雙指縮放→3D純貓頭/耳夾/耳針及正側背→完成命名→收藏→分享→繼續修改；小屏首屏及橫向；切回原版確認收藏正常。請不要送出真實訂製測試。

## UIUX-06c 阻塞與修正（2026-12-04）
05b 47326340273：0/9；06a 47326881960：0/8，均有候選初始化錯誤（Cannot set properties of null (setting 'textContent')）。不是九個/八個獨立產品缺陷。05b 將 v55Finish3D 的父列 append 至未掛載 mainActions 後，立即用 document.getElementById 再取該按鈕，必然得到 null。修正：搬移前保留 previewButton 參照，搬移後用同一 node 更新文字及 aria-label。兩套候選測試新增啟動時 connected/唯一/標籤/容器檢查及 pageerror stack，不放寬任何原門檻。既有 V1.9/V2.3 SUCCESS，visual 47326881834 SUCCESS；本次不改受保護 renderer 或 CSS。修正後需新 CI 證據，未通過不得開啟發布。UIUX-07–12 已列為獲准後續工作，最終正式發布仍需使用者確認。

## UIUX-06c 驗收結案
16c8a6a776b7138c080b3f4eb73c703d9f52f159：47328680263 9/9、47328680229 8/8 PASS，47328680102、47328680075 SUCCESS；凍結來源檢查通過。桌機及手機各三次 WebGL created/released 完全相符；指定token對比 5.31–9.05:1。前輪完整視覺 47326881834 SUCCESS，06c未改 renderer/assets/api/supabase。解除候選開發阻塞，不等同正式發布，07–12後重跑完整gate及真機確認。

## 最新發布條件（UIUX-12c / UIUX-13 後）
此節更新前述歷史門檻及真機流程，不改歷史紀錄。公開顧客端3D暫停，正式預設仍舊UI（公開2D），Concept1需 ?ui=concept1；?ui=legacy 可明確回退外觀。22項發布專項（含公開2D九尺寸+舊版桌機、PNG、珍珠狀態、草稿、10種網址組合及重複循環）、九尺寸既有工程回歸、兩套既有顧客回歸、效能及完整75/75/15視覺驗收仍須全過；保留3D工程路徑但不要求顧客在公開路徑開3D。新真機流程以空白畫布、雙耳繪畫、色票抽屜、筆刷、縮放、純2D珍珠開關、命名、收藏、草稿、分享/訂製PNG下載（不送出真實訂單）、手機橫向和新舊UI相容性為主。正式發布前的必要條件、阻塞及回退依 [UIUX-12c 發布清單](UIUX_12_RELEASE_CHECKLIST.md)。不把READY或CI成功視為真機確認或使用者發布同意。

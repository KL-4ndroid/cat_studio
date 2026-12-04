# CAT LAB｜UI/UX 2.0 最終發布檢查
2026-12-04｜UIUX-12c / UIUX-06b
## 1. 發布候選及凍結範圍
runtime基準：33751b3757743b12a36dee20376b185b49d29217
Vercel production deployment dpl_ELUYnJW1YULCVXFmjWFDKa3ZnpET，查核時 READY、meta.githubCommitSha 同基準。
公開網址：https://catstudio-ivory.vercel.app/
候選： https://catstudio-ivory.vercel.app/?ui=concept1
明確舊外觀： https://catstudio-ivory.vercel.app/?ui=legacy
無參數與legacy目前均為舊外觀，但使用者已核定公開2D/珍珠功能。Concept1仍opt-in。不得把舊外觀回退理解成恢復3D；工程preview模式是明確技術入口，非授權控制，不能在一般顧客流程提供。
本批僅docs及visual workflow觸發調整，不改index/CSS/runtime/測試內容/3D/assets/API/DB。上一runtime候選的功能CI與本批新visual可以對照，但必須確認相關來源及測試完全相同，並核對最終部署SHA；若有其他更新則重新驗收。未獲使用者確認，不切換正式預設。不恢復V25+。

## 2. 最終自動化檢查（本文件建立時的快照；結果須核對）
- [x] V1.9相容性回歸 [47357498087](https://github.com/KL-4ndroid/cat_studio/actions/runs/47357498087) SUCCESS。
- [ ] 九尺寸候選既有工程流程 [47357498275](https://github.com/KL-4ndroid/cat_studio/actions/runs/47357498275) 9/9門檻；建立時in progress。
- [ ] 發布gate [47357498336](https://github.com/KL-4ndroid/cat_studio/actions/runs/47357498336) 22/22門檻：歷史作品/草稿、公開2D九尺寸與舊版桌機、珍珠及PNG、22項共計、旗標路由與重複開關、WebGL隔離。建立時in progress。
- [ ] V2.3既有14顧客案例 [47357498123](https://github.com/KL-4ndroid/cat_studio/actions/runs/47357498123)；建立時in progress。
- [ ] 效能 [47357498286](https://github.com/KL-4ndroid/cat_studio/actions/runs/47357498286)，baseline/head各6輪及16筆0次重建門檻。建立時in progress，不宣稱實機速度改善。
- [ ] 完整visual-quality-v22：50實際+25 stress、75 presentation、15 bottom，保留既有3D材質/珍珠/金屬校準；本清單觸發新run，待查核。
- [ ] 凍結來源 gate：與19123940cfd0f1af6f564e074ba5d4cbb79186dd比較 renderer/assets/api/supabase，取本輪實際CI證據。
- [ ] 新版CI實際截圖/PNG及報告人工審閱，特別320/390手機、844橫向及分享圖。
- [ ] Vercel對應最新候選SHA，READY僅表示部署成功。
任一失敗先修復或回退後重驗，不降門檻。CI測試使用localhost及隔離API；非正式顧客送件，不等同真機或真實工作室服務驗收。

## 3. 真機驗收（06b，需實際裝置及使用者確認）
同一瀏覽器一般分頁（非無痕）測試，先把重要既有草稿/收藏匯出JSON備份；不要求清除瀏覽器資料。開候選網址，不用工程preview參數。
1. 首次開啟即空白創作，品牌/畫布/預覽/完成按鈕可操作。
2. 選色、搜尋、最近選色、畫筆、封閉色塊、橡皮擦、復原重做；操作左右耳及同步模式；縮放/平移與雙指手勢。
3. 開2D預覽：雙耳、單耳、珍珠開關及關閉回畫布；沒有3D選項，頭部位置不跳動，珍珠無裁切。
4. 完成命名、珍珠開關、收藏與繼續修改；同一作品在收藏冊打開後內容一致。
5. 下載2D分享作品卡與訂製圖片（不送出訂製、不付款），檢視手機相簿/檔案；珍珠開關跟隨PNG，不視為正式配件規格。
6. 重新整理：空白畫布；收藏及上一份草稿可找回，恢復前確認不覆蓋目前作品，取消可保留；不測試破壞真實資料。
7. 直向及橫向切換，縮放/鍵盤/安全區，色票抽屜能捲動，重要控制可見；同瀏覽器切換舊外觀及返回候選，原作品保留。
8. 記錄裝置型號、OS、瀏覽器、時間、網址、問題截圖、是否PASS。iOS Safari及Android Chrome分開記錄；未測標未測。若QDM實際嵌入，另測其iframe/連結、儲存、下載及返回流程；未確認適用性不可寫PASS。
珍珠是頁面工作階段外觀偏好，reload預設開；不寫入作品資料/訂單。工作室已發布色票與試玩fallback在真機記錄，不任意改顏料或送出測試資料。

## 4. 正式發布與回退（尚未執行）
先滿足上述自動/視覺/實機條件，確認重要限制及使用者明確同意。才修改UI預設判斷：無參數採Concept1，?ui=legacy強制舊外觀，?ui=concept1維持；未知ui的政策需記錄；保持公開2D。同步更新預設路由相關測試，核對main HEAD，重跑完整功能、效能、視覺及部署驗證。不可把舊gate的「預設舊UI」當成新發布後期望。
若新外觀不合適：先使用?ui=legacy，同origin保留本機作品；若正式預設切換引起回歸，在main做最小反向commit恢復opt-in並重驗，禁止force push。必要時按已核對的Vercel部署回退到33751b3757743b12a36dee20376b185b49d29217對應候選（確認當時仍存在、無後續資料契約衝突），不回到13前恢復公開3D。無需DB migration或改顧客資料。回退前核對其他對話並行更新；不得整體覆蓋main。新舊同一瀏覽器儲存不代表跨裝置/無痕/清除資料保留。
目前發布狀態：HOLD，等待CI、視覺/真機及明確同意。非商業化、非付款功能發布。

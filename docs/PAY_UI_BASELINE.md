# PAY-UI-BASELINE v1.0 — Owner 核准的兩個模擬目標（2026-12-16）
Owner：「保留這兩個模擬畫面作為開發目標畫面，並繼續完成開發工作」。
本次保存先前對話的兩個目標之文字／互動規格；不宣稱取得原對話 UI 的像素截圖。既有第一版實作固定基準 0778ee3bed00ec17d79ad6cd18432716faf1bfe6，保留原 HTML/CSS/JS，不以新設計替代。
## A｜購買到付款流程圖
CAT LAB 完成設計 → 確認訂製（耳針／斑斑耳夾、數量、配件、收件與配送）→ 綠界安全付款頁（信用卡／ATM）→ server 驗證付款 → 訂製結果 → 工作室待製作（正式已付後才放行）。未付款／ATM取號／失敗／取消不得放行。顧客不必先登入才能創作；既有手工訂製與下載保留。
## B｜暖陶色四步互動結帳
- 品牌頁首 MILU BANBAN / CAT LAB、標題「將我的貓咪帶回家」、四步進度：作品／配送／付款／結果。背景暖陶白 #FCF9F2、作品區 #F0E7DA、文字 #493E35、主按鈕 sage #526B55、分隔 #DFD7CA，圓角卡片。
- 第一步展示真實左/右耳設計（非重新生成的示意圖）、珍珠沿用作品；耳夾／耳針、數量、合計。第二步收件人／手機／Email／宅配地址或取件；第三步總覽、金額、信用卡／ATM、明確確認；第四步成功、等待付款、未完成、返回或安全重試。桌機雙欄，手機單欄，清楚進度及焦點，16px輸入、44px以上操作區、不水平溢出。
- NT$800／副、宅配80／工作室取件0、最多5副是原候選測試假設；未核准正式售價及運送政策。綠界測試與模擬永遠有明確標示；真正付款頁只由綠界提供。
- 保留六頁與畫布的功能、風格、實際作品。不得為支付流程重繪或更動原色、筆畫、珍珠、左右耳、自然/純色；不把付款變成投稿、不得公開訂單或個資。
## 目標實作固定連結
[原始 checkout HTML](https://github.com/KL-4ndroid/cat_studio/blob/0778ee3bed00ec17d79ad6cd18432716faf1bfe6/checkout-demo.html) · [CSS](https://github.com/KL-4ndroid/cat_studio/blob/0778ee3bed00ec17d79ad6cd18432716faf1bfe6/cat-checkout-demo.css) · [JS](https://github.com/KL-4ndroid/cat_studio/blob/0778ee3bed00ec17d79ad6cd18432716faf1bfe6/cat-checkout-demo.js)
後續同一 UI 連接 stage backend，分別驗證 Chromium/WebKit、320/390/桌機、短橫向、鍵盤及真機。先前對話非實際截圖，需待實機與瀏覽器截圖作最終視覺證據。不得以 mock 結果宣稱 ECPay hosted PASS。

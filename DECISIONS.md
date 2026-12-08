# 重要設計決策（現行優先）
2026-12-07 Rev.1
- D01 已批准 NPR-02.2 PERF 視覺與流暢度：相對 NPR-02 紋理尺度 10%、振幅 15%、edge 25%、coat 100%（歷史規格見 docs/NPR_01_NATURAL_PIGMENT.md）；不重新解讀為改顏料 alpha。MVP 自然/純色切換；保護歷史 renderer、資料、金鼻珍珠；自然渲染不等於實體色量測。
- D02 顧客端 Concept1 2D 空白創作、珍珠可開關，保留左右耳、畫筆/油漆/橡皮擦、收藏、PNG/JSON；工程 3D 保留但不恢復顧客 3D；無 AI 自動辨識。舊路線中 3D 顧客流程已被後續決策取代。
- D03 PHOTO-06：原照私有、已核驗 bytes/hash、獨立展示衍生檔、append-only 版本和發布事件；回退指向歷史，不覆寫原檔。色票/花色/圖片的發布相互獨立。
- D04 COLOR：展示 HEX 與製作 pigmentId 分離；歷史色票與作品快照不重算；三照片人工取樣、ΔE00 僅輔助，不能自動批准；停用顏料需核對已發布花色。只接受 owner 明確發布。
- D05 交易：QDM 負責商品結帳/付款，CAT STUDIO 負責設計快照/製作狀態；收件不等於付款。新方案為候選，未獲上線授權；MVP 下載 fallback 保留。不得將已存在的 studio_submit 誤稱正式交易。
- D06 開發：保留既有文件為歷史細節；根目錄永久文件為導航及現行優先級。文件候選不以未觸發 CI 假稱通過；失敗回歸先處理；此次同 SHA 重跑已全綠，保留首次逾時風險及未觸發全站回歸限制。

- D07 使用者批准 CAT GALLERY 構想及計畫制定；其他未完成項目先暫緩（含 COMMERCE）。免購買/無會員/無實體照可分享，故事選填、預設私有、owner 審核及明確發布；可撤回、照片後補、複作另授權；不恢復3D/AI、不做社群排名。公開製作狀態另同意，非必要。細節為 GAL 候選計畫，正式啟用另批准。

## GAL-02b-2｜純設計藝廊決策與候選驗收（2026-12-07）
使用者批准取消藝廊實體照片、製作中／訂單展示、照片及製作狀態授權，改為私有 V4 JSON＋單張雙耳 WebP＋故事。此決策優先於上述歷史規格，官方19款實照、校色與製作資料不變。候選 189be871d7b08c31267285becdaa18bab6318510 修復前一輪 CI 47784291192 SQL delimiter 失敗，移除 gallery-only photo/stage 欄位與 API，新增 WebP encoder（1024×512 quality90，僅驗 raster bytes）、同作品相同 designHash+render 的核驗證據重用、版本與撤回圖片保護。CI 47815385191/job146616136573 完整 log 19/19 PASS、0 fail/skipped；隔離 CI 47815385212 尚待確認。大型 JSON staging、可信 renderer correspondence、19款實際視覺與列表效能仍待驗收；不開 publish route，不啟用正式 flags/DB，PR21 draft，main 不動。GAL-06 改為 WebP 重用、品質及效能驗收；其他 HOLD 不變。

- D08（2026-12-08 owner 明確同意）Cozy Craft 與 V23-02c 材質實驗發布分流：原始 Concept1 為預設、Cozy Craft 為可逆選用外觀；既有產品全站24 jobs + Cozy雙引擎必須通過，保留 frozen visual 50/25/75/15、75筆候選完整性、金屬 core 零差及候選 releaseEligible=false。V23-02c HOLD 原完整75/75嚴格門檻獨立 workflow，紅燈如實記錄，不再阻擋無關產品發布；不允許把未通過實驗發布，不改閾值或3D顧客政策。若產品隔離/基準失敗仍阻擋。CAT GALLERY #21 後續對齊整合，公開 flags/DB 另批准。任何本輪 WebKit NPR 等產品失敗仍阻擋。

## GAL-SYNC-01｜2026-12-08
Cozy Craft 已合併 main 07759d9388866bb1ad9a7478eb7bc126d11520dd；產品 CI #47997156258 24/24、Cozy #47997156238 2/2 PASS，main 合併後 11/12 workflows SUCCESS，唯一失敗為 D08 獨立 V23-02c HOLD。Gallery 原分支 eacdc3f6c2c6123002d6026c053fef8533ed2699，與 main 共同基準 ad22108d。保留雙方歷史及功能、正式公開/DB/flags 不啟用。整合後須重驗，不能以舊 CI 替代。V23-02c、COMMERCE 仍 HOLD。


## COZY-ONLY-01｜唯一顧客外觀（2026-12-08，owner 決策 D09）
正式採用 Cozy Craft 作為 CAT LAB 顧客 MVP 唯一外觀；D09 覆蓋 D08 的 Classic 預設/可選外觀條款，但保留產品與 V23-02c 嚴格 HOLD 分流。基準 aac3830eff06c85787a61f0ea2abd02190e42cda 的產品 #48045927120、Cozy #48045927099、Contract #48045927106（31/31）、DB #48045927291、整合 #48045927315 全 SUCCESS。候選移除外觀選單及偏好讀寫，舊 theme=classic 仍進入 Cozy，CSS 載入失敗保持創作可用並顯示提示；工程 legacy/共用基礎 CSS 不刪。調整 Cozy、MVP、Gallery 投稿測試的外觀假設，保留繪圖/undo/下載/收藏/授權測試。維持 feature/cat-gallery PR21 draft，正式 main/DB/flags 不動；新 SHA 完整 CI 待驗，通過後接 GAL-05b-3。V23-02c/COMMERCE HOLD。


## BASE-LOCK-01｜顧客底材鎖定（2026-12-08）
Owner 明確要求暫停修改貓咪底色，固定既有2D未上色底材 #E9D9C8（不是 cream 色票 #F6EFE0）。MVP 2D 顧客端隱藏/停用 v42Base、阻擋底色 slot/select 直接事件及照片採色換底色，保留畫筆/油漆/橡皮擦；重新開始回原底材，靈感轉盤改成固定底材上三個可編輯形狀筆畫。保留既有收藏、公開/複作與工作室提供的完整花色快照原貌，不進行批次重染；此為現有完整設計的相容例外，並非新換底色功能。legacy/工程/admin renderer不改，不改 schema/顏料/正式資料庫與公開flags。Cozy browser 新增 hidden/disabled、直接事件不改 draft、原始SVG fill與筆畫後底材驗證。尚待完整CI；基準 f917cd7，main 308dab2，GAL-06b 待驗證。V23-02c/COMMERCE HOLD。

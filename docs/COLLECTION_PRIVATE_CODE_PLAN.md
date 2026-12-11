# COLLECTION-03/04｜私人保管碼：設計契約（Owner 核准 2026-12-11）
狀態：設計候選，未建立正式 schema / API / flags；不得標成已上線。
來源：Owner 實機 IMG_2710、IMG_2712 與對話批准。每隻貓咪可自主選擇裝置、私人保管碼雲端保存或會員收藏。不強制上傳、投稿或轉移本機原件。
## 範圍
- 裝置卡片直接加入帳號使用既有 import-one；同快照 deterministic UUID 由現有 owner-scoped request ledger 核驗。不同版本可形成不同收藏，既有 save-private 不是同一匯入操作。新 session 需再確認 receipt，不能宣稱全域去重。
- 私人保管碼是不同於現有藝廊管理碼的私有雲端保存路徑。沿用 V4 design / render 驗證與大小上限，不自動公開、無新圖片 Storage、無 3D/交易/大型上傳。既有藝廊碼繼續使用原 claim，不能從雜湊反解。
## 建議資料與權限
- 獨立服務端 vault：UUID、256-bit 隨機 token 的 domain-separated HMAC、canonical design hash、name、V4 JSON、render、created/updated、單次 claim tombstone。新碼帶明確版本前綴以區分 gallery code；不更改舊格式。禁止明文 token 上 DB、URL、日誌、JSON 設計檔或分析資料。
- 全表 RLS，anon/authenticated/public 無直接權限；service-only 最小權限 RPC，所有 API 檢查 exact Origin、JSON 欄位/bytes、rate limits、no-store。匿名可建立及憑證精確讀取，錯碼與不存在使用相同拒絕，不提供列舉/搜尋。建立為明確使用者操作，重播同 request/content 必須同一 receipt，錯配拒絕。容量、單日限制、保留期/撤銷由實際成本及安全測試決定；未定前不上線。
- 會員 claim：驗證活躍 session 與 context，DB 原子 transaction 先取得 owner quota lock，再取得 vault row lock；驗碼、確認未綁定、建立 private account_item、寫 claim receipt 和失效 tombstone。跨帳號同時認領僅一個成功；同一 owner 的重播只回原 item；quota/網路失敗不消耗 token。原本地副本保留。認領後 guest 讀取拒絕，不允許新帳號再認領。既有 gallery claim 完全分離。
- 憑證在建立時顯示；若希望卡片下次仍可查看，需使用者明確同意「記住在此裝置」，另外儲存於本機專用區，預設遮蔽，明示共用裝置風險及清除選項，禁止聲稱瀏覽器本機憑證具防 XSS 保護。未選擇保存，僅當次顯示/複製/下載；找不回的舊碼不假造。作品與憑證關聯由不可變快照身份/receipt 核對，不依名稱或陣列索引。登入/登出、切換帳號與認領需清除敏感顯示。
## 驗收門檻
1. 建立/複製/下載/查看、未同意不傳資料、私有找回、錯碼拒絕、保管碼與投稿管理碼互不混用。
2. 設計一致性（name / V4 / render / hash）、重播、撞碼、配額、並行不同帳號、未登入 claim、session 變更、token 失效、撤銷與錯誤恢復。
3. 320/390/844/1280、Chromium/WebKit、鍵盤、觸控、私人圖像清除，保持現行 Gallery/Account/RLS/renderer 全回歸。
4. 新 migration 先由隔離 Supabase CLI 建立和驗證、顧及 production schema 差異、備份和回退；正式安裝須另依 AGENTS.md 取得批准。功能旗標預設 OFF，真實資料不得做測試，無付費服務。

### 第一批 SQL/API 候選實作
CAT1.<UUID>.<256-bit token>；獨立 CAT_VAULT_SECRET、CAT_VAULT_ENABLED 預設關閉。暫定驗收上限 1000 筆含 tombstones、365 天可取回、建立每日每 IP 6/全域60、存取每日每 IP60/全域1200。候選數值非正式營運承諾；到期資料仍在庫內，需另確認清除/備份政策才能開啟。明確 revoke 清除設計而留 tombstone；claim 轉移設計至會員並清除 vault 原文。無修改 Gallery 或 Auth 既有路徑。

COLLECTION-03/04 候選實作：隔離 SQL / BFF、獨立 CAT1 保管碼、明確建立及本機 opt-in、找回與認領、撤銷；新增 CLI 生成 migration 與隔離測試。正式 CAT_VAULT_READY / CAT_VAULT_ENABLED 均未設定；READY 控制已安裝之讀取/撤銷，ENABLED 控制新保存/認領，暫停 intake 仍保留已存在憑證讀取及撤銷。尚待完整 CI、瀏覽器操作測試、實際容量與期限政策核准及正式 migration 安裝批准。第一階段正式版 68e6d59 / dpl_FGWBo2iKXuUc81PG7n8gaB5eeMnu READY，3/3 main 觸發 workflow PASS。

## COLLECTION｜最終候選修正
0b5d6e6 / 48713300746 與 48713062018 均 33/33；local DB 149741653650、Chromium 149741653605、WebKit 149741653906 實際執行 vault tests。補首次 opt-in 先本機記錄 pending 再明確寫入、完整重載以原碼重播、備份碼手動重試、認領確認及 owner-only hash receipt 查詢；僅查 exact import/claim 快照，無全域去重，未傳送未選取的設計內容。候選總設計 JSON 上限 40 MiB（非 DB 實際磁碟容量保證）、1000 含 tombstones、期限 365 天並事前顯示；未核准正式保存政策前保持 flags OFF。正式 DB 唯讀 preflight 15,292,083 bytes、account_items=0、gallery_works=3、24 migrations、vault 不存在、3 既有 account RLS 表符合。正式安裝需 owner 另批及最新備份/回退，未變更資料庫、secret 或 flags；下一輪驗 exact candidate。

補充最後一批測試：重新載入後 owner receipt 還原「已加入帳號」、client/server canonical hash 一致、31 筆 lookup 拒絕、錯 context 拒絕、撤銷重播及清除本機碼前明確確認。e83fff5 run 48719606605 保留原始證據，最新候選另一次集中驗收；未取得 PASS 前不合併。

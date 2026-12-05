# V1.3a 實體作品資料核心
- 基準 0ddabb02105bf371231cdd20ef5d84a31e5c3ebe。校正與顧客油漆專項 47455224790 SUCCESS，既有回歸狀態另核對。
- 以現有 inspirationCatalog 和原照 manifest 建立 01–19 的固定 ID、原始名稱、原始 recipe、照片 SHA/尺寸/位元組數；不複製或改寫照片。現有展示 legacy-approximate，新作品 internal。
- cat-physical-catalog.mjs 是純資料函式，無瀏覽器儲存、DB、網路、顧客端依賴。支援新增作品 metadata、改名、追加版本、匯入舊版校正 JSON、恢復歷史為新草稿。原始/生產 state、展示 HEX/取樣 HEX/顏料 ID 獨立，色票與版本 snapshot 保存，無顧客臨時顏料 ID。
- 舊 V1/2 JSON 不含幾何 snapshot，保留 geometry:null，不以目前幾何偽造歷史值。既有 approved 僅保留 sourceApproved，無鑑權不視為發布核准；本機確認需完整 snapshot，修改建立新版本、撤銷確認。沒有真正發布 API；publishedRevision 初始 null、保留 legacy 展示，不影響顧客。
- 上限 500 作品/50 版本/作品；新作品照片 metadata 暫沿用 256x280 PNG 規格，未提供上傳或驗證新照片位元組，後續 V1.3b 實作。測試驗證既有 19 PNG 的實際 SHA256 與大小、非法/重複資料、匯入原子性、資料隔離、版本回退。
- V1.3b：照片上傳、正規化、預覽及新作品校正 UI。V1.3c：工作台備份/歷史持久化與相容驗收。V1.4 鑑權與雲端，V1.5 單款正式發布。此輪僅資料核心，不動目前工作台存檔或正式入口，CI 待核對。

## V1.3b｜新增實體照片（本機候選）
基準 74c74825c0ecfdc2799ee0b5fcfe7ce39c7c91c0，V1.3a 47455748500 SUCCESS。工作台新增名稱、PNG/JPEG/WebP 選檔、等比例置中 256×280 透明畫布、不裁切不去背、預覽、SHA256 重複檔檢查；原始檔及正規化 PNG 以獨立 IndexedDB 保存，交易內配置新 ID（20 起）及防重複，現有 19 張只讀不變。新作從無花紋底色開始，沿用畫筆/油漆/橡皮擦，草稿使用獨立 localStorage key（色票版本+作品ID+照片SHA）；舊 key 不混入新作。提供原始及標準照片逐款下載、JSON 含新作品 metadata/校正 rows；不含照片二進位，完整備份/歷史匯入留 V1.3c。12MB/2400萬像素，精確檔案/正規化 PNG hash 去重，非近似圖片識別。瀏覽器清除資料或配額不足可能遺失；不承諾永久雲端保存，不自動發佈、無正式資料庫變更。新增真實 Chromium 桌機/手機新增、重載、畫筆、原檔下載、重複/錯誤檔拒絕、舊草稿保留測試；CI/部署另核對。

## V1.3c.1｜完整備份與唯讀驗證
基準 dd6d28856a696cf3ab61a7502bf5ac90ef22a34c；V1.3b CI 47456278875 SUCCESS。新增 CAT-LAB-PHYSICAL-BACKUP v1 JSON（64MB 單份上限，照片合計40MB），包含新增作品原始/標準照片 bytes（base64）、SHA256、尺寸、目前草稿（含尚未按儲存）、色票與正規化幾何快照、歷代校正 localStorage keys 原樣封存。固定19原照以已驗證 manifest SHA 參照，不重複嵌入。唯讀匯入驗證 manifest、照片 SHA/尺寸/重複、作品與顏料/花紋資料，使用備份色票預覽，舊 raw keys 僅封存，絕不寫入。備份不是加密檔；原始照片需妥善保存。跨版本歷史恢復、衝突處理及交易寫入留 V1.3c.2；尚未建立雲端發布。新增跨瀏覽器 profile、不同色票版本、原圖 bytes、未儲存色彩、錯誤 hash/重複記錄拒絕、無寫入測試。CI待核對。

## V1.3c.2a｜非破壞性備份匯入與本機歷史版本
基準 e350716338fd3e2b20f1648ae96495ad322811af、CI 47457157864 SUCCESS。IndexedDB v2 非破壞升級 photos + history；匯入預覽編號對應、完整相同照片共用 ID、部分 hash 重疊拒絕、編號撞號重分配、照片與歷史同交易新增；原始備份 blob 保存及逐份下載，原 raw drafts 只封存不寫回 localStorage。重複備份 SHA 拒絕重複新增、交易時核對照片庫簽章。歷史可手動保存、以當時色票/幾何預覽，僅同版本/色票/幾何/照片才能恢復，恢復前另存目前版本並建立未確認草稿，現有顧客資料與原照不改。每作50歷史版本、500封存上限。完整備份尚不包含新 history store（匯入來源可另下載，本機手動版本之整合備份待 V1.3c.2b）；舊 raw 草稿僅原樣保存未自動解讀。CI 尚待確認。

## V1.3c.2b｜V2 歷史版本完整備份
基準 2eab11e00931f01e4b34c5f956b139a388d6b746，前輪 CI 47457681383 SUCCESS。V2 JSON 新增扁平 history groups（歷史照片識別、原名、色票/幾何/花紋快照、時間、來源確認與 raw drafts），保留 V1 讀取。照片與 history 同一唯讀 IDB 交易取樣；匯入重建原始/製作設計檢查，拒絕篡改與版本數上限，編號重映射；已知 archive id 比對一致則跳過，不一致拒絕整筆交易。當前草稿匯入另成歷史版本，不直接覆蓋。避免遞迴嵌套：不將歷史 archive.sourceBackup 二進位再次嵌入；原始匯入檔在原裝置仍可下載，新裝置保留歷史結構與 raw drafts，不保證每份舊備份原始 bytes。舊 raw keys 仍只封存不自動解讀。64MB 仍為單檔上限，不截斷。新測試三 profile round trip、V1 相容、歷史快照竄改拒絕。CI 另核對。

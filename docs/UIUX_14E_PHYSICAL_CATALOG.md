# V1.3a 實體作品資料核心
- 基準 0ddabb02105bf371231cdd20ef5d84a31e5c3ebe。校正與顧客油漆專項 47455224790 SUCCESS，既有回歸狀態另核對。
- 以現有 inspirationCatalog 和原照 manifest 建立 01–19 的固定 ID、原始名稱、原始 recipe、照片 SHA/尺寸/位元組數；不複製或改寫照片。現有展示 legacy-approximate，新作品 internal。
- cat-physical-catalog.mjs 是純資料函式，無瀏覽器儲存、DB、網路、顧客端依賴。支援新增作品 metadata、改名、追加版本、匯入舊版校正 JSON、恢復歷史為新草稿。原始/生產 state、展示 HEX/取樣 HEX/顏料 ID 獨立，色票與版本 snapshot 保存，無顧客臨時顏料 ID。
- 舊 V1/2 JSON 不含幾何 snapshot，保留 geometry:null，不以目前幾何偽造歷史值。既有 approved 僅保留 sourceApproved，無鑑權不視為發布核准；本機確認需完整 snapshot，修改建立新版本、撤銷確認。沒有真正發布 API；publishedRevision 初始 null、保留 legacy 展示，不影響顧客。
- 上限 500 作品/50 版本/作品；新作品照片 metadata 暫沿用 256x280 PNG 規格，未提供上傳或驗證新照片位元組，後續 V1.3b 實作。測試驗證既有 19 PNG 的實際 SHA256 與大小、非法/重複資料、匯入原子性、資料隔離、版本回退。
- V1.3b：照片上傳、正規化、預覽及新作品校正 UI。V1.3c：工作台備份/歷史持久化與相容驗收。V1.4 鑑權與雲端，V1.5 單款正式發布。此輪僅資料核心，不動目前工作台存檔或正式入口，CI 待核對。

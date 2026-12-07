# V5.7 COMMERCE｜正式交易與 QDM 整合 Rev.1
2026-12-07｜規劃，未啟用。沿用 [V5.2–5.8](ROADMAP_V52_V58.md) 與 [V2.5–2.9](docs/ROADMAP_V25_V29_COMMERCE.md) 歷史規格；顧客 3D 暫緩的決策優先。
## 官方能力查證
- QDM 官方 API https://ecapis.qdm.cloud/doc/ 與公開 OpenAPI https://ecapis.qdm.cloud/api/v1/docs?v=1717180742：有指定訂單 GET、篩選多筆訂單、Webhooks 設定（order、order-status-changes 含付款、order-content-changes）。公開規格證明能力存在，不證明本商店可用。base URI 文件有不同表示，實際 request 以授權測試核對，不猜路徑或 payload。
- https://help.qdm.tw/support/solutions/articles/67000746298：創作室/品牌商方案及最高權限，後台 商店 > QDM-API 第三方串接，client_id/client_secret。
- https://help.qdm.tw/support/solutions/articles/67000727942：自訂結帳欄位單行文字/必填可選，訂單明細及會員中心可見，通知信不含；是否依商品限定、是否 API 返回、可否 checkout 預填均未確認。不可擅設全站必填，避免其他商品受影響。
- https://help.qdm.tw/support/solutions/articles/67000753676：訂單匯出包含自訂備註、付款狀態及 SKU；格式 B 依商品分行，具人工/匯入對帳可能性。必須先驗證本店實際匯出欄位與拆單；不保存無關個資。
- 尚未驗證本店方案/API 權限、SKU、欄位實際 payload、webhook 簽名/重送、測試店、購物車/付款 API；不可假設可以建立訂單、代刷、預填或自動確認付款。現階段不註冊 webhook，不讀真實訂單、不寫商店設定。
## 候選流程
CAT LAB 完成 2D → 顧客明確確認作品及配件 → server 版本化不可變快照 → 產生高熵設計識別碼（可複製；非查詢授權） → 導向已確認 QDM 商品 URL → 顧客填設計碼並在 QDM 完成結帳 → 授權工作室確認或 server GET 核實訂單、SKU、數量、實際付款及設計對應 → 建立/綁定製作單 → 獨立安全查詢進度。QDM 是訂單/付款真相來源。PNG/JSON 人工訂製永遠保留作降級；初期人工綁定可用，不需 API 才能推進設計契約。
## 分批及退出條件
- COM-01：唯讀盤點 legacy studio_submit、studio_orders、request/palette/design schema、顧客契約；確認配件是耳夾/耳針、左右耳及珍珠為作品或訂製規格的邊界；選擇獨立新增 schema 或相容擴充，避免改舊資料。QDM 商店方案、測試方式、SKU/欄位/匯出/資料最小化核對；先 mock，無正式操作。
- COM-02：候選 server-only canonical JSON schema、穩定序列化 SHA256、uuid/idempotency key 與 request hash、同 key 不同 payload 拒絕、同一交易內建立快照與唯一識別碼；保存 palette version/實際顏料映射、左右耳、配件、renderer/schema 版本與時間；不使用最新色票改歷史。修正以新版本/new ID；原始圖檔私有、驗證大小/MIME/hash，不信任 client price/status。獨立測試併發與重送；旗標關閉。
- COM-03：只讀 QDM adapter，受控 secret、TLS、timeout/限流，最小權限。手動/匯出對帳先行；若 API 支援自訂欄位再自動比對，webhook 僅作待核實提示，可靠性/簽名未驗前不得信任 event 或寫付款狀態；以 server GET/人工權威資料重新核實。防 replay、亂序、漏件、退款、拆單、錯配、重複綁定；不保存不需要的收件資料。先驗商店方案、測試店或其他批准方式。
- COM-04：製作單 linkage 以唯一訂單/行識別與設計快照關係，支援多副/拆單前須明確規則；第一批可限制一筆一設計，歧義進人工 queue，不能把訂單碼當身分驗證。狀態分離：design_received / awaiting_order / order_verified / production / shipped / cancelled；支付狀態獨立，未付禁止製作放行，取消/退款需人審。查詢採獨立高熵 token（hash at rest）或經驗證身份、最小狀態投影、撤銷/限流、禁止枚舉及不公開作品/個資。狀態歷史 append-only。
- COM-05：隔離 E2E、RLS/grants/RPC、跨使用者、併發、負向、錯配、退款、弱網、舊作品、全 CI 與實機，QDM 測試需明確授權。既有 MVP 零送單仍應通過。
- COM-06：人工確認商店方案、SKU/價格/交期、正式隱私與取消政策、最小資料保存/刪除政策（不得自動刪除既有資料）、備份、正式 migration、旗標與對帳責任、回退；正式付款/送單啟用另需批准。失敗回退只關交易入口，已存資料與對帳紀錄保留。
正式交易不以程式合併等同上線；後續 STUDIO PRODUCTION 延伸工時、品檢與實體比對，不在本階段變更既有顧客作品。

2026-12-07：使用者要求其餘未完成項目暫緩，CAT GALLERY 獨立立項；本交易計畫維持 HOLD，不作藝廊前置。未來 GAL 私有 linkage 可與 COM-04 銜接，不以公開作品或投稿等同訂單/付款。

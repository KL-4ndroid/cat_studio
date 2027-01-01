# CAT LAB 結帳與工作室接單候選版

基準為 main ebc44fe，分支 feature/checkout-fulfilment。這份說明取代 KEY-SWAP-GO-LIVE.md 針對「只換金鑰」的舊步驟。請保留舊訂單與既有資料表。禁止以本機合成通知當作綠界或銀行撥款證明。

## 現況

- 一般流程從完成設計直接進入 checkout.html。沒有合格的伺服器回應就只提供合成資料預覽和人工洽詢。預覽不建單。先選門市再填聯絡資料，返回綠界後由 order-result.html 以原憑證或會員身份查單。
- 新訂單在獨立 cat_shop_private 資料層。前端只傳入選項及已確認報價。API 讀已發布 CMS、製作色票和幾何，SQL 在同一交易核對版本、價格、身分與重送。舊 cat_orders 和舊測試表均不會被轉入。不得將舊服務和新服務交叉用於同一交易。
- 正式部署切換前須確認舊建單仍已攔截、舊系統沒有未結交易、已核對既有回呼與對帳。保留可處理舊訂單的部署及設定。如有在途交易，暫緩切換，先完成舊單通知和對帳。新程式只會處理新資料層的訂單。
- 使用既有 /api/checkout，預設停止新建單。正式站另有暫時的「CAT LAB | pause new checkout orders」防火牆規則，針對 production 的建單動作，沒有攔截付款通知或查詢。保留此規則直到明確批准受控正式驗收。設定是否存在不代表特店或銀行已核准。

## 環境與權限

1. 沿用 SUPABASE_URL、SUPABASE_ANON_KEY、SUPABASE_SERVICE_ROLE_KEY、CAT_CMS_ENABLED、CAT_CHECKOUT_ORIGIN 及綠界的伺服端商店設定。禁止把值貼入文件、聊天、瀏覽器 JS、命令歷史或測試輸出。Origin 須為提供該環境頁面的精確 HTTPS origin，必須與請求的 Host 相符。
2. CAT_PAY_ENABLED 供交易服務和通知使用，ECPAY_MODE 選擇 stage 或 production。CAT_SHOP_INTAKE 缺省關閉，只有等於該環境的 mode 才受理新單。production 另須 VERCEL_ENV 為 production。Stage 使用獨立測試特店設定、CAT_SHOP_TEST_USERS 指定測試會員 UUID 清單及已核實的有效會員工作階段。僅能用合成資料。正式憑證不得帶入 Stage。
3. 物流須先確認特店開通的 7-ELEVEN 類型。CAT_LOGISTICS_TYPE 依合約設 UNIMART 或 UNIMARTC2C，必要時使用 ECPAY_LOGISTICS_MERCHANT_ID。電子地圖依綠界文件走同一分頁。回傳只代表選店資料，沒有證明該門市仍可出貨。手動輸入與地圖選店均須工作室人工複核。本版沒有購買運單或自動出貨。
4. 預設不寄信。確認核准寄件人與現有寄信服務後，才使用 CAT_EMAIL_FROM、CAT_EMAIL_API_KEY、CAT_SHOP_NOTIFY。自動郵件只寄給顧客，採 Resend，沒有寄信服務仍可從工作室查訂單。後台顯示寄送結果，未寄出可手動重試。工作室接單入口為 owner 的訂單管理，重新整理可查看新單，不依賴寄信。
5. CAT_SHOP_MANUAL_RELEASE 預設關閉。只有獲准後才能由 owner 在正式環境逐步確認「待確認 → 製作中 → 製作完成 → 已出貨 → 已取貨」。沒有自動放行，Stage 和未付款單不可推進。未實作正式退款操作。
6. 原環境的商用主機資格、特店啟用、取貨方式、價格、退換貨與發票政策、個資告知和保存、寄件網域、提領帳戶和交易對帳均須在公開營運前確認。現有 Vercel Hobby 不適合對外營業，未升級或移站。

## 商用安排（開發及金流測試完成後）

現有團隊仍為 Hobby。[服務條款第 4 節](https://vercel.com/legal/terms)限制其用途。依 Owner 核准的順序，先做隔離驗收與受控綠界測試，僅限合成資料。未核准費用前不升級、不開通試用或付費附加項目，也不遷移 DNS。

若要沿用現有部署，先確認同團隊的專案、付費席次、自動加入成員及用量。[Pro 方案](https://vercel.com/docs/plans/pro-plan)目前平台費為每月 US$20，含一個付費席次與 US$20 用量抵扣。額外席次、超額用量及稅費需另核對。Owner 核准費用前保留原方案。若已有可商用的主機，先驗證現行 Node.js 函式、同源帳號、門市回傳與付款通知能沿用，再決定是否搬遷。

依[用量管理文件](https://vercel.com/docs/spend-management)，設定預算本身只會發出提醒。若核准自動暫停，須先處理在途交易，因為中斷整個專案會同時影響通知與補查。營運時優先只停建單、保留回呼與人工對帳。

## 驗收與回退

- 先通過相應 CI、核對資料權限與備份，再考慮安裝 docs/cat-pay/fulfilment.sql。需有 public.studio_config、studio_members、cat_account_session_active、cat_cms.config_active 和 config_releases。確認新命名空間未被其他用途佔用。僅可在全新隔離測試庫執行 tests/fulfilment-postgres.sql。不要在正式環境執行 tests 下的任何 fixture。
- CI 的 shop-ledger 使用隔離 PostgreSQL 17。shop-flow 使用新建 loopback 測試資料庫、瀏覽器和攔截的綠界、寄信及登入服務。node --test --test-concurrency=1 tests/shop-*.mjs 需要臨時安裝的 pg 和 Playwright，見 .github/workflows/shop-postgres.yml。不要把實際環境變數帶入測試。
- 已付款判斷核對綠界通知、交易編號、金額、方式和查詢回應。模擬通知、ATM 取號、瀏覽器返回均不會直接記為已付款。若未收到通知，工作室可人工查核原單。查無結果時保留單號，避免連續查詢。資料庫未確認入帳時不回成功。訪客查單碼須私下保存，會員需核對登入身分。
- 實際 Stage 驗收需使用可被綠界連入的 HTTPS 回呼，不能為了驗收而解除整站 Preview 保護。核對信用卡、ATM、逾期、跳轉、查單、回呼先後、重送與門市回傳，禁止對測試單製作。確認現有權限足以安全使用後，再由 Owner 裁定是否進入小額實付驗收。
- 暫停新單優先使用針對建單的防火牆規則，同時清空 CAT_SHOP_INTAKE 後重新部署。保留原環境 mode、資料庫、驗證與通知必要設定，勿把整個 CAT_PAY_ENABLED 關掉，勿更換在途交易所需的憑證。若新單已存在，不要回滾到無法處理該批通知的舊版。維持查單、補查與通知服務至全部在途單結清，勿刪除正式資料。

## 參考

- [綠界付款結果通知](https://developers.ecpay.com.tw/2878/) 和 [查詢訂單](https://developers.ecpay.com.tw/2890/)
- [綠界 ATM 取號通知](https://developers.ecpay.com.tw/2881/) 和 [門市電子地圖](https://developers.ecpay.com.tw/8795/)
- [Vercel 方案適用範圍](https://vercel.com/legal/terms)

## 接手核對與下一關

2026-12-31 唯讀核對，範圍為 Production ebc44fe 和 Preview 1c186ce。切換前須重新確認。

- 兩個部署均 READY。Hobby 方案保留，正式站只阻擋 /api/checkout 的 op=create。Preview 的 callback 與 map-return GET 回應 HTTP 200，尚無綠界 POST 或回傳驗收證據。Preview 未見完整特店、同源網址、CMS 開關及指定測試會員設定。未讀取密鑰值。
- Supabase PostgreSQL 17.12。cat_orders.orders、cat_cms.order_snapshots、studio_orders 均為 0 筆，另有 1 筆既有 hosted-test。已核對 active owner、工作階段 RPC、色票與 CMS 讀權限。公開 CMS revision 3 通過候選核價資料驗證，已啟用的 21 色均有獨立製作色號。未核實外部帳務或銀行撥款。
- cat_shop_private 及 public.pay_shop_* 尚不存在。候選 SQL blob 為 d7eb8fb93d6cbc872d5e7308a96fac0b062e880f。安裝前須核實相關 CI、近期可復原備份、既有表與授權摘要、命名空間未被使用及回退方式。資料庫與私有 Storage 物件分開確認。舊備份與本機校色匯出測試不能代替本次核對。安裝後比對原有資料與權限，核對新表空白、RLS、禁止直讀、RPC 僅限服務端，檢查失敗維持入口關閉。

### 外部 Stage 驗收紀錄

限指定分支和已核對的測試目標。先確認 CAT_ACCOUNT_ENABLED 與 CAT_ACCOUNT_ORIGIN 可供既有測試會員登入，後者必須與 CAT_CHECKOUT_ORIGIN 相同。核對 CAT_CMS_ENABLED、獨立測試特店、門市合約、測試會員和新資料層後才可啟用受控測試。保持正式環境與其他 Preview 的設定不變。

只在授權的同源 HTTPS、獨立測試特店及伺服器白名單完成設定後執行。每次記錄候選 SHA、時間、環境、遮罩後的單號、預期與實際結果。不保存密鑰、原始表單、查單憑證、收件資料或虛擬帳號。以下均待驗。

| 情境 | 判定依據 |
| --- | --- |
| 身分與選店 | 未指定會員不得建單。指定會員僅使用合成聯絡資料。依合約選取 7-ELEVEN，手機同一分頁回到原設計和規格，核對門市，未購買運單。 |
| 信用卡 | 顧客送出總額與工作室一致。瀏覽器先返回仍不得宣告已付款。檢查通知與查詢結果相符才記為待確認。重送只保留一次入帳。 |
| ATM | 取號只記等待付款。逾期不得再提供付款指示。模擬付款不入帳。若付款先於取號完成，後到的同筆取號不得重新開放轉帳。 |
| 暫停與補查 | 只停止建單，仍可查單、接收通知與 owner 補查。依[綠界查詢指引](https://developers.ecpay.com.tw/2890/)控制頻率，未查到保留原單，不連續重送。 |
| 工作室與通知 | owner 重新整理後核對作品、耳別、門市、金額、付款時間與綠界單號。非 owner 拒絕。Stage 不寄正式郵件、不放行製作。顧客先用原帳號查單。 |
| 實機與對帳 | iOS Safari 與 Android Chrome 分別驗收。小額實付、退款、撥款及正式開放另案明示核准，工作室接單與銀行對帳各自留證。 |

<a id="stage-20270101"></a>
## 目前狀態與下次操作（2027-01-01）

本節更新前述 1c186ce 舊快照。PR #71 的 5af8b8a0 全部 15 項檢查通過。現有資料庫已安裝 cat_shop_checkout_fulfilment 20261231151918，SQL Git blob 為 d7eb8fb93d6cbc872d5e7308a96fac0b062e880f。無須再次安裝或載入測試資料。仍維持正式防火牆、測試和正式建單關閉。

1. Owner 已指定現有已驗證的非工作室測試會員及 7-ELEVEN UNIMART（B2C）。核對仍只符合一名買家、一名 owner 才沿用。僅透過安全管道設定，文件不含帳號識別資料。已限 feature/checkout-fulfilment 的 Preview 預設 CAT_SHOP_TEST_USERS、CAT_LOGISTICS_TYPE、ECPAY_MODE 與 CAT_CHECKOUT_ORIGIN。已核對分支與固定 HTTPS 網址。未重新部署，保留付款、接單、CMS 和會員入口關閉。CAT_ACCOUNT_ORIGIN 會改變會員服務的可用性，待恢復受控測試後再配置。
2. 依 Owner 指示暫停外部測試。等獨立 Stage 特店設定完成且同意恢復受控測試，再限 feature/checkout-fulfilment 的 Preview，核對 Supabase 目標、受保護的特店設定、固定 HTTPS 分支網址、登入與白名單。保留註冊、郵件和製作關閉。不可挪用正式金鑰。
3. 物流限 UNIMART，IsCollection=N。先核對物流測試特店是否需要單獨設定。依[綠界門市電子地圖說明](https://developers.ecpay.com.tw/8795/)，Stage 使用固定門市，核對回傳及原分頁恢復。另驗正式地圖操作。B2C 本機模擬已通過。
4. 維持上述外部 Stage 驗收清單。Preview 未啟用時 GET 會回傳關閉狀態，無法據此確認回呼。核對指定會員、非白名單、[付款結果通知](https://developers.ecpay.com.tw/2878/)、[查詢](https://developers.ecpay.com.tw/2890/)、ATM 與原訂單。人工查單。任何正式交易、退款、製作、費用、公開營運或合併仍待另案批准。

## 官方 Stage 受控部署（2027-01-01）

更新上節第 2 點。已核准使用綠界官方測試帳號並限原分支部署。既有會員可登入，不開會員註冊或一般寫入。指定會員之外無法建單。外部選店已驗證官方 B2C 固定門市回傳與本機處理器相容。仍待指定會員在同源 Preview 完整測試。先核對是否已建立測試單，避免重送。

## PR #71 綠界實測與付款完成頁（2027-01-02）

本節更新前述待登入及待選店項目。僅限 feature/checkout-fulfilment 的 Preview。Owner 本次獲准暫時兼任合成買家。測試後已恢復原指定會員白名單並重新部署，同版臨時網址對建單能力查詢回 403。

| 79b798a4 外部 Stage | 觀察 |
|---|---|
| 信用卡 NT$880 付款頁逾期 | 綠界拒絕已過期訂單，商店仍等待付款確認，無付款時間。通過逾期拒付情境。未自動關單。 |
| 信用卡 NT$880 成功 | 回店顯示付款已確認，工作室同單為已付款待確認。左右耳一副耳夾，兩圖載入。資料層只有一次付款狀態轉換。 |
| ATM NT$450 取號 | 已收到取號資料。測試頁不提供可轉帳帳號，工作室同單待付款，單支右耳耳針，右耳圖載入。 |

三筆均以 UNIMART 同分頁回傳。未發信或放行製作。未做外部 ATM 繳款及到期、人工重送或交錯通知，保留隔離測試結果。會員完成頁將更新進度、訪客查詢和工作室聯絡收入「訂單協助」。待付款仍可直接更新，訪客保留存碼功能。清除時保留確認步驟。

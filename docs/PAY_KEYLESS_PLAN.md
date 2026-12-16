# PAY-KEYLESS｜Owner 核准的無金鑰優先順序（2026-12-16）
Owner：「把需要key才能操作的部分先列為之後完成的項目，把能夠以模擬操作代替的部分先完成，還有不需要金鑰的部分完成」。
本決策只重新排序已批准的綠界交易範圍；PAY_UI_BASELINE v1.0、SCOPE-B-01 其他 HOLD、ACC、既有手工訂製、正式站均不動。不將模擬付款/角色/狀態當作真實授權或製作權威。
## A｜無金鑰優先
- 已有候選：四步暖陶結帳、V4 快照、價格及配件契約、隔離 PostgreSQL 訂單、簽章/驗章純模組、隔離 HTTP、付款返回與查詢、避免重複付款。PAY-STAGE-UI runtime 9ceb0e89d33c07b56b7081e34e2c52d1960358af / 49696911165 4/4 jobs success，protocol 8/8、DB 1/1、Chromium/WebKit 四尺寸，官方 gateway 被攔截，非真實 stage。UI artifacts 16953597609、16953855773。
- 本批：cat-pay-mock.mjs 純 mock reducer，cat-pay-mock-store.mjs tab-local ledger，pay-mock.html + 暖陶 UI。結帳 mock=1 明示入口；客戶/金流/owner 模擬切換；信用卡成功/失敗、ATM 不可轉帳的合成取號/逾期、取消、延遲入帳 hold、對帳金額/交易參考、全額退款申請→核准→模擬確認、作品核對→模擬製作→品檢→出貨、收入/退款/淨額及異常總覽、歷史、下載原設計。快照、顏料及 render 保留；不保存收件人資料，不公開任何訂單，不創建正式付款或製作。僅 sessionStorage，不是正式持久化/登入授權，不跨分頁/裝置；全額退款、單訂單單款、測試價格、ATM 三天均為示意，非營運政策。
- 可立即本機體驗：在 feature/cat-ecpay-checkout checkout 後使用 Node 22 執行 node tests/pay-mock-harness.mjs，瀏覽 http://127.0.0.1:8767/；只綁 loopback，無 ECPay keys、無 DB、CSP 禁止 connect/form-action、合成作品。從原創作完成頁亦可用 ?checkout-preview=1&checkout-mock=1 opt-in；不以正式站網址宣稱已上線。首次完成付款後同 tab 回 dashboard 才可查看模擬歷史。
- 尚需無金鑰實作／驗收：正式候選的私有訂單與事件 schema、授權角色/顧客查詢或帳號持有權、rate limit、原子退款/對帳/取消/製作狀態與 immutable 金額、正式 adapter contract（以 synthetic fixture 驗證、無外部操作）、與既有 Studio 的實際受控整合、跨裝置/真機與完整回歸。模擬 UI 不等於這些 server security gates 完成；不可直接升級 mock storage 或 mock event 為正式資料。
## B｜後置：外部金流與啟用關卡（不阻塞 A）
1. 官方 ECPay stage 端到端、實際 HTTPS ReturnURL、ATM 取號 callback、交易查詢及退款介接，需受控入口；公開測試 merchant 不需要 owner 正式 key，仍延到 A 完成後，不自行建立 tunnel。
2. 個人賣家資格與信用卡/ATM 收款權限、正式商品價格/配送/交期/退款/隱私/發票、Vercel 商業使用及容量／成本；owner 核准與備份。
3. 正式 DB migration/權限/部署及回退閘門。正式 ECPAY_MERCHANT_ID / ECPAY_HASH_KEY / ECPAY_HASH_IV 僅 owner 填入 server env；不得傳聊天/前端/Repo/CI。環境、flags、callback canonical origin、交易查詢/退款權限另行核准；填 key 不自動啟用。
4. 真實交易、對帳、取消/退款、正式製作放行與最後集中真機驗收，須明確批准；禁止擅自真實扣款或建立真實訂單。


## PAY-REHEARSAL｜2026-12-16 開發先行、驗收集中後置
Owner：「先把驗收放到之後，先繼續往後開發」。本批不主動跑 CI、不等待/讀取回歸結果、不宣稱 PASS；既有自動 CI、測試及前一批失敗/修正歷史均保留，下一次集中驗收須以最終 runtime SHA 重跑。保留 PAY_UI_BASELINE 與 PAY_KEYLESS 順序、demo/mock/stage 互相隔離；無 ECPay 正式 key、外部請求、正式 DB/部署/flags/main/費用變更。
- 新增 `supabase/pay_rehearsal_candidate.sql`：僅 disposable 本機演練，非正式 migration。私有 schema、RLS、禁止 anon/authenticated/service_role 直接表存取，public invoker RPC 只供 server service role 呼叫，內部 definer 函式逐次驗合成 actor/guest capability。不可變 V4 snapshot/hash/價格，會員綁定與 guest 隔離、會員/owner 20筆分頁、provider 無原設計；append-only 事件、row lock、CAS revision、同事件 replay、付款/退款識別唯一，付款金額/ATM/取消/延遲入帳/對帳/退款/核對設計 hash/模擬製作品檢出貨。所有 state manufacturingReleased=false。三日 ATM 到期以 DB clock 判斷；立即模擬逾期沿用原 mock，持久化到期測試需隔離時鐘/fixture。政策仍為示意。
- `cat-pay-rehearsal.mjs` / `cat-pay-rehearsal-http.mjs`：server-side V4/價格契約、獨立 capability hash、固定 loopback origin/host、JSON/限量、局部 limiter、只允許 create/detail/list/apply；local REST adapter 僅 http://127.0.0.1:54321。無正式 route。`cat-pay-order-identity.mjs`：未掛載的真實會員/Studio owner 身份橋接，重用 verifiedAccountIdentity、已確認 email 與 active session、伺服器查 studio_members active owner；真實 DB 交易內再次核對 session/role、正式持有權及適用權限仍未整合，絕不將真實帳號與 synthetic actor 混用。
- `checkout-demo.html` / `cat-checkout-demo.js` 新增本機 127.0.0.1 明示 rehearsal=1，沿用四步 UI；合成收件資料、可選合成會員憑證，create 前保存原 request，失敗恢復同一 request；`pay-rehearsal.html` / client / UI 讀取 server 訂單、訪客查詢、會員與工作室清單、provider 指定單、事件操作與鎖定設計下載。角色由 DB 判定而不是切換選單。原 mock=1 獨立功能保留。仍須驗收 UI 初始化、跨角色隔離、異常/競態、REST RPC、私有 schema 權限及回歸。不是正式客戶端/正式管理後台。
- 本機入口 `tests/pay-rehearsal-harness.mjs`（僅綁 loopback 8768、禁止 form-action/外部連線）及 `tests/pay-rehearsal-actors.mjs`（僅生成合成 capability/SQL，禁止放 repo/CI）。之後在獨立 local Supabase 先由管理者安裝 candidate SQL（本批未執行），設定 PAY_DISPOSABLE_DB=1、PAY_REHEARSAL_LOCAL=1、PAY_REHEARSAL_DB_URL=http://127.0.0.1:54321、PAY_REHEARSAL_DB_SERVICE_KEY=本機服務端 key，執行 node tests/pay-rehearsal-harness.mjs；不需要 ECPay key。完全不需 DB 的舊 mock harness 8767 仍可用。
- 本批 runtime f980f8e0713dc40edeb7efd1f277fd6fa240282f：IMPLEMENTED_UNVERIFIED；未執行 SQL、未啟動 harness、未實測 UI/REST/Auth/CI、未建立正式資料。下一批繼續無金鑰正式候選：可信顏料/設計核驗、正式交易資料與 session/owner 權限契約、工作室既有介面接合、付款 adapter 與設定狀態頁，完成相關功能後一次集中安全/DB/browser驗收。外部綠界 stage、正式 key/migration/真實交易保持後置。


## PAY-AUTHORITY / STUDIO-PREVIEW｜2026-12-16 無金鑰連續開發
依 Owner「繼續」沿用前批開發先行、集中驗收後置。main 63b9764、PR29 draft；不手動執行或等待 CI，不安裝 SQL、不改正式環境/flags/金鑰、無實際收款或製作、其他 HOLD 保持。
- cat-pay-material.mjs：重用現有 V4 canonical/validateDesign 與 Studio studio_palette_versions/geometry；server 比對原設計公開色票與指定權威版本、拒絕不符/停用顏料及偽造實體 code，保留原設計 hash、render、配戴、數量、固定底材及三珍珠／耳設定；左右候選實體顏料、原版本與目前色票異動比對，manifest hash。包含被覆蓋筆畫，條紋衍生顏色暫保守列全部啟用顏料，非精確上色清單／實物可製作保證。人工核對須綁訂單、revision、designHash、manifestHash，並在權威 DB transaction 驗證後才有效；本批純契約不放行。
- cat-pay-order-candidate.mjs：獨立於 mock/rehearsal 的正式候選純契約，要求 server 端明確批准的候選價格/配送/付款政策及版本、可信色票、已驗 actor、收件格式；單訂單 guest HMAC、member ID、immutable design/material/price snapshot、分離私人收件資料、customer projection 去識別及金額。尚無 hosted handler/正式持久化 RPC/claim，未批准正式政策，未處理真實個資。cat-pay-work-packet.mjs 重算設計與顏料 hash，輸出只供預覽的製作交接包，不會寫 studio_orders、無正式製作授權。
- cat-pay-settings.mjs：僅顯示環境與金鑰是否存在、商店代號／HTTPS origin 格式、旗標請求狀態；productionAvailable 永遠 false，不輸出密鑰/商店代號內容、不提供 UI 寫入。cat-pay-provider.mjs：rehearsal synthetic adapter contract（注入 ledger）及 create/query/refund intent，stage/production fail closed；尚未接正式資料庫 ledger、付款查詢及退款外部 API。保留原 ECPay 協定模組與隔離 stage。
- studio.html 新增明示 ?pay-preview=1 且既有 owner 登入才可見「訂製與金流（候選）」分頁；cat-pay-studio-preview.mjs 以既有 api/session epoch、離頁/登出 reset 接合原工作室。api/studio.js 新增 pay-preview-status、pay-preview-material 只讀 POST，需 CAT_PAY_ADMIN_PREVIEW_ENABLED=1（未設定）、既有 active owner、verifiedAccountIdentity、CAT_CHECKOUT_ORIGIN 同源、cat_account_session_active、工作室 active owner 複核。只查設定或 Studio 權威色票，不寫正式訂單/製作單。原版面/一般入口不變；無原版本 UUID 時只比對現色票，不冒稱歷史來源已驗證。候選頁未部署/未以真實管理員登入測試。
- cat-pay-rehearsal-ui.mjs 顧客進度軌、異常暫停提示及單筆合成訪客查詢憑證下載（明示動作，不進網址）；仍是 local rehearsal，不是正式顧客訂單頁。
- tests/pay-authority-candidate.test.mjs 已編寫後續集中驗收用合成色票／竄改／政策／投影／核對／密鑰遮蔽／正式 adapter 關閉斷言，未執行。既有 CI/失敗證據不刪除；需最終 SHA 完整重驗，亦需補正式 RPC、權限、工作室瀏覽器與真機測試。
- 本批 runtime f398b1b86e28cc674f599c7eaddd5fc6391aef86 IMPLEMENTED_UNVERIFIED。下一批無金鑰優先：正式私有訂單、payment attempt/event/outbox/退款與對帳的原子持久化候選及 DB session/owner 授權，將顧客/工作室正式工作台連到同一權威服務；不可把合成角色/付款直接提升為真實授權。官方 stage、HTTPS 付款通知、實際 ECPay 金鑰、正式 migration/啟用後置。


## PAY-UI-BASELINE v1.1｜視覺封存（2026-12-16）
Owner 明確要求保留歷次模擬畫面，供後續視覺驗收對照。已將 5 張獨立 SVG 圖稿及逐 ID 狀態／驗收規則封存至 `docs/pay-ui-baseline/v1.1/README.md`，固定封存 SHA `e043a8ace997df24b3e981baa59692ef9a3032c5`。涵蓋四步結帳、購買流程、付款結果、三角色無金鑰及互動狀態、Studio 訂製與金流、製作資料卡、顧客進度。依原對話文案、元件、SVG 造型、色彩及狀態重建；不是原 ChatGPT 像素截圖，也不是網站實測截圖；版距、字型 fallback、符號及靜態快照為重建選擇，示意資料不等於正式政策。保留原 v1.0 `docs/PAY_UI_BASELINE.md`、歷史 CI 與所有 runtime，不覆寫參考稿。後續按對應 ID 保存最終 SHA、實機／瀏覽器、viewport、fixture、actual 截圖及差異，實際證據與設計圖分開，重大偏離須 owner 核准。此批僅文件／視覺封存，未進行 UI 或功能驗收，未更改正式站、金流、DB、費用與其他 HOLD。


## PAY-TX｜2026-12-16 正式交易資料庫候選／原子交易管理
Owner 明確批准本批無金鑰繼續開發、集中驗收後置。新增 `supabase/pay_transaction_candidate.sql`（非 migration、未安裝）、`cat-pay-transaction-service.mjs`（server-only 未掛載、本機 RPC）及 `docs/PAY_TRANSACTION_CANDIDATE.md`。九張私有候選表、RLS/最小權限、可信 policy/色票與不可變訂單快照、私人收件拆表、訪客 HMAC/一次歸戶、DB session/active owner 複核、會員/owner 分頁、owner summary、原子建單+attempt+held outbox、row lock/CAS/event journal、獨立 synthetic evidence/receipt、付款/退款唯一引用、取消後與 ATM 到期後入帳 hold、全額退款申請/核准/確認、雙 hash 核對及 held work_preview。候選只接受合成收件資料及 SIM 交易，manufacturingReleased=false，無正式交易、實際製作或 outbox dispatcher。單一付款嘗試、全額退款為現階段示意限制；正式 provider 查詢/關閉/退款及正式政策仍未核准。`tests/pay-transaction-fixture.sql`、`tests/pay-transaction-postgres.test.mjs` 已撰寫未執行，僅 disposable PostgreSQL/stub，尚需真實本機 Supabase Auth/RLS/REST 與完整集中驗收。runtime `c5c5c31a664cd2496815de7b085021e3ebdd7cdd`，測試候選 `998fdf11a06e4af1c6d41d3b56e84636cd3c284d`，IMPLEMENTED_UNVERIFIED。未手動啟動或等待 CI、未安裝 SQL、未部署、未更改 main/flags/金鑰/費用/其他 HOLD，PAY-UI-BASELINE v1.1 原稿保持不變。下一批接合顧客及既有 Studio 權威服務、製作交接與金流證據介接層；實際 ECPay stage/正式金鑰/正式 migration/啟用後置。


## PAY-TX-UI｜2026-12-16 顧客／Studio 權威工作台接合候選
Owner「繼續」：維持無金鑰開發、集中驗收後置。新增 loopback-only `cat-pay-transaction-http.mjs`、`cat-pay-tx-client.mjs`、`pay-tx.html`/page/workbench/CSS；四步結帳明示 tx=1 接同一權威候選交易服務；訪客單筆查詢與憑證、會員清單/歸戶、owner 統計/清單/詳情/原設計參考及顏料/事件、狀態操作、已核對的只讀製作交接包。使用本機測試 JWT 經 Supabase Auth 與 DB session/owner 複核，不存 JWT，不轉移正式 Studio token；正式 Studio 只補本機工作台入口，hosted UI/API 尚未接通。新增獨立本機 harness 8769 與 CLI 合成金流事件入口，未執行。詳細 `docs/PAY_TX_UI_CANDIDATE.md`。runtime 600621d1ad6480a9068ea312701d42289a9de033，IMPLEMENTED_UNVERIFIED；未安裝 SQL、未啟動、未進行本批驗收，無正式 DB/金流/製作/部署/main/費用/其他 HOLD 變更。圖稿 v1.1 不改，獨立 renderer 仍需核對。下一批繼續製作交接原子權威與 provider evidence 契約、正式接合閘門；外部交易、正式 key、正式 migration/啟用及集中驗收後置。


## PAY-RELEASE-EVIDENCE｜2026-12-16
延續 Owner 無金鑰開發、集中驗收後置。詳見 docs/PAY_RELEASE_EVIDENCE.md。runtime fc95362709fc17844e0e13521ee32b46af6bff0f，IMPLEMENTED_UNVERIFIED。交易候選新增私有 work_authorizations、owner 原子 authorize_work/CAS/雙 hash/合成入帳證據；製作步驟必須有效演練授權，退款或對帳異常同交易撤銷授權及 held work_preview，禁止自動重啟。始終 manufacturingReleased=false，不寫正式製作單。工作台新增授權狀態及動作；離線 ECPay ReturnURL 與 QueryTradeInfo 驗章/雙證據比對模組（無 transport/ACK/DB 寫入，不能入帳）。信用卡授權不等於實際撥款、官方 DoAction 不支援測試環境，真實退款及外部付款權威後置。已準備 DB/離線證據測試，未執行；SQL 未安裝，未部署，正式 main/DB/金鑰/費用/其他 HOLD 不變，PAY-UI-BASELINE v1.1 不改。下一批收尾無金鑰本機使用、正式介面候選及啟用前置契約；保留集中驗收與正式核准。


## PAY-KEYLESS-CLOSEOUT｜2026-12-16
Owner「繼續」：無金鑰整合收尾。runtime 196af66f73679af264bc0e997842393064676d52 IMPLEMENTED_UNVERIFIED。新增 local Auth password grant + server-memory session/HttpOnly capability、三合成帳號白名單、會員/owner DB 複核、登出及跨頁；結帳/工作台不再手貼 JWT，原請求與所有 authenticated API 綁定已驗 actor，跨帳號拒絕。owner queue RPC 與 summary 共用 predicate，統計卡/待對帳/退款待辦/異常可篩選分頁。新增 guarded fixture SQL generator（只產生文字、不執行）及 docs/PAY_KEYLESS_CLOSEOUT.md 本機手冊/正式啟用阻擋清單。新 fixture 僅全新本機 Supabase，不能代替正式 authority schema；正式 Studio/ACC/外部 provider persistence/正式 release/部署仍未接通，不能說只差 key。未跑 CI/SQL/實機、未建帳號、未部署，正式 main/DB/金鑰/費用/其他 HOLD/視覺基準不動。集中驗收仍後置，保留全部既有證據。


## PAY-HOSTED-CANDIDATE｜2026-12-16 正式介接候選及集中驗收準備
Owner「繼續」；延續無金鑰、集中驗收後置。runtime（含待驗收 workflow）ff7bd578fa8a3b2ca0e1a0c9dda02a4c510b2cd2，IMPLEMENTED_UNVERIFIED。
- api/checkout.js 與 cat-pay-hosted-boundary.mjs：實際部署入口只有 GET capabilities，固定 enabled/checkout/memberOrders/guestOrders/studioOrders/externalPayments/manufacturingReleased=false，所有 POST 及 callback 均拒絕。環境旗標或金鑰不能解除硬性禁用。未部署。另有未掛載、注入式 hosted read-only boundary，沿用 ACC HTTPS origin / 已驗身份與 account-context HMAC，owner 經既有 identity bridge；只允許查自己的訂單、owner 佇列/統計，嚴格投影及分頁，拒絕 candidate/SIM namespace。真實 readService/DB 權限仍未實作或安裝；注入式契約不是正式資料權威。
- account.html/client 新增預設隱藏「查看我的訂單」，僅既有 member 身份及 capability 同時可用才出現；orders.html/client/css 準備正式會員唯讀清單、詳情、進度與跨分頁身份變更清除，當前顯示未開放。未接真實結帳或正式寫入。Studio preview 新增讀取正式停用狀態，不提供正式交易操作。Vercel 設定只增加候選 API bundling/私人頁 headers，未部署或更動 env。
- cat-pay-ecpay-transport-candidate.mjs：離線注入 fixture transport，生成已簽章的 QueryTradeInfo request 並交叉核對通知與查詢；不使用預設 fetch、不得正式模式、結果永不入帳/放行。正式 provider transport、實際證據持久化與原子入帳、真實收件、正式製作釋放及退款仍未完成，不等於只差 key。
- tests/pay-hosted-boundary.test.mjs 及 .github/workflows/pay-consolidated-candidate.yml 已撰寫未執行；僅 manual workflow_dispatch，分組 syntax/offline contracts 與 disposable PostgreSQL。GitHub 要求 workflow 在 default branch 才能 dispatch；現階段可由 Codex 在隔離 checkout 執行同等命令，或集中驗收時另核准 CI 路徑，不為觸發而合併 main。既有 stage/browser workflow、未驗收/失敗紀錄保持；仍須完整 local Auth/REST、兩引擎/真機、V01–V09 圖稿、既有功能回歸及安全驗收。未啟動任何測試或 CI。
- 本批結束後凍結非必要無金鑰功能開發，集中驗收以實際缺口修正為主，勿無限增加候選層。正式政策、外部證據及正式寫入/授權需獨立實作與驗收；正式 key、正式交易/DB/migration/部署需 owner 核准。Supabase API grants/RLS 官方文件已查閱，changelog.md 無法讀取，後續補核對。main、正式 DB、費用、其他 HOLD、UI v1.1 不變。

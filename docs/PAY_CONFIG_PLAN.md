# PAY-CFG 01–06｜金流設定與正式營運整備 v1.0
2026-12-17 Asia/Taipei。Owner 回覆「可以」，承接金流後台提案，批准開發 CFG-01～06；不是批准真實扣款/退款/製作放行、增加費用或解除其他 HOLD。沿用 PAY_KEYLESS_PLAN 的無正式金鑰優先與集中驗收。基準 main 546eef2035572b382c96c96712aaaabe405358fa，PR36 9/9，正式 MVP-06 deployed smoke 50032281308 success；main 13/14，獨立 renderer 50032281342/job154232862337 renderer_failed，維持 HOLD。
## 01｜金鑰儲存與權限
- 現有正式 Supabase 唯讀 metadata 確認 supabase_vault 0.3.2，vault.create_secret(text,text,text,uuid) returns uuid，前三個以外參數有 default；anon/authenticated 無 decrypted_secrets SELECT，service_role 有 SELECT。不得直接將 plaintext ECPay key 寫入 Vault 供既有廣權 service role 讀取。採 server AES-256-GCM 加密、隨機 96-bit nonce、128-bit tag、AAD 綁 CAT-STUDIO/schema/mode/version/keyId，再以 Vault 儲存密文封裝；不改既有 Vault grants 或其他 secrets。一次性 server-only CAT_PAY_CONFIG_MASTER_KEY_V1 由安全隨機來源建立、32 bytes base64url，不經聊天、Repo、CI、前端或日誌；先驗證備份及主金鑰回復、輪替與歷史訂單版本可用性。現有金鑰不讀取、不遷移。資料庫與伺服器同時遭入侵仍是風險，不宣稱絕對安全。
- docs/pay-config/pay-config-candidate.sql 是未安裝的候選，不是 migration。兩環境獨立指標、immutable credential revisions / policy drafts、操作者與時間、CAS、每環境每小時最多10個新版本/上限1000、RLS/private schema、無直接 table grants（含 service_role），service_role-only public invoker wrappers，private definer recheck active confirmed owner + live session，mutations 5 分鐘內新登入 session；後續 HTTP adapter 必須驗證 exact token 的 provider identity、近期 password amr、exact HTTPS Origin/Host、CSRF、body size、rate/錯誤遮蔽。現階段無 secret read RPC，未掛正式 API；未保存真實資料。禁止自動清除舊版本或將 stage/production credentials 互用。
## 02｜後台介面
- 現有 Studio Owner 專用金流設定，測試/正式分頁、三個完整 replacement 欄位（HashKey/IV password input），只顯示已設定/版本/時間，從不回填完整值。儲存須近期重新登入，離開/登出/錯誤後清空欄位，不 localStorage/sessionStorage/url/log。服務端加密後 RPC 只傳封裝，response 僅白名單 safe projection；禁止 raw error/body/credential logging。重新載入後核對版本；CAS 衝突明確重新讀取，不 blind retry 或覆寫。實際 API mount 另需 exact frozen-backend diff 核對；安全測試通過才部署、安裝、啟用設定功能。
## 03｜商品與配送政策
- 以 immutable stage/production draft versions 儲存 unitPrice, homeShipping, freeShippingThreshold (null=無門檻), maxQuantity, leadDaysMin/Max, atmExpiryDays, paymentMethods (Credit/ATM)。技術驗證界限不是營運政策；不 seed/採用 NT$800/80 或任何正式價格。正式報價必須 server-owned active approved policy snapshot，不直接把草稿變成 live policy；退款、取消、發票、配送、個資/保存期限、交期由 Owner 核准；舊訂單不可重算。
## 04｜ECPay 官方 stage
- 官方公開測試 merchant，獨立 stage-only adapter / canonical HTTPS callback / 驗章、金額、交易號、付款方式、SimulatePaid 排除、重送/亂序/查詢、ATM 取號與到期。現有 stage loopback fixture 不是官方實際交易證據；必須受控公開入口及濫用防護，不擅自公開整個 local stack 或解除保護。正式退款 DoAction 的實際交易需另行核准，不冒稱 stage 支援。官方文件 https://developers.ecpay.com.tw/2864/ /2856/ /2878/；Supabase Vault https://supabase.com/docs/guides/database/vault，2026-12-17 查閱 changelog。
## 05｜正式交易接合與啟用
- 正式 /api/checkout.js 目前硬關閉，provider production adapter 未啟用；將完整 server order authority、可信 price/pigment/design/recipient snapshots、private order/payment/attempt/events、可靠 callback/query evidence、對帳與 held work handoff 接合。憑證版本/環境/政策綁定每次付款，輪替不得讓未完成舊單無法驗章。區分付款授權/請款/撥款，製作授權獨立。正式設定保存不開金流，正式啟用獨立 owner reauth + readiness + 明確核准，緊急關閉只阻新單而不停止既有 callback/query。收款資格、商業使用條款/成本、備份與回退先確認；無未授權新增費用。
## 06｜集中驗收與啟用
- disposable real Vault + Auth/REST role/grant/expiry/revocation/parallel CAS/invalid payload/no plaintext、雙引擎 mobile/desktop Owner UI/no leak、stage actual callback/query/ATM negative/replay、production data preservation, backup/recovery, hosted read-only verification；真實小額付款/退款/正式收款及製作須 Owner 明確獨立核准。全部通過才切換正式入口，demo 保留獨立。其他 HOLD 不變。
## 本批進度（IMPLEMENTED_UNVERIFIED）
- cat-pay-config-candidate.mjs：credentials/政策嚴格驗證、AES-GCM envelope、mode/version/key binding、redacted hard-off status。
- docs/pay-config/pay-config-candidate.sql：只接受加密封裝、Vault+版本、policy drafts、角色/近期 session/CAS/權限。
- tests/pay-config-candidate.test.mjs、tests/pay-config-local-qa.mjs，接入既有集中 CI offline 與 real local Supabase；合成資料，未執行，不宣稱 PASS。
- CFG02 後台/API 尚未掛接；CFG03 僅資料層；CFG04–06 待實作。無 production schema/flags/secrets/fees/payment change，不需要 Owner 現在提供金鑰。下一步按 CI 修正資料層，完成 gated settings API/Studio UI + 雙瀏覽器再集中驗收。


### CFG01 PASS、CFG02/03 接合候選（2026-12-17）
8d13082 集中 CI 50040924799 5/5 success；offline 26/26、Chromium 154262565972/WebKit 154262566085 均實際 isolated Vault/Auth/REST PASS（加密封裝、獨立環境、版本/CAS、無明文、近期 owner/撤權及政策驗證），ARE 修正有效。新候選新增獨立 api/pay-config.js（default off，固定 blob 379eb13a879530dc798cd0e7184dbf090859df4f、保留其餘 frozen gate），cat-pay-config-handler.mjs（production flag、exact HTTPS origin/host、verified provider token/live session、近期 password AMR、DB transaction 再驗 owner、body 4KB、safe projection、封裝後才 RPC、無 key read/enable/provider）、cat-pay-config-studio.mjs（studio.html?pay-config=1 exact opt-in Owner panel，普通/hosted test view 不變；測試/正式分離、完整三項 replacement、政策草稿、送出/錯誤/換頁/logout/pagehide 清空、readback/version conflict 不自動重送）；offline handler synthetic fetch 與雙引擎隔離 UI fixture 已加入集中 CI，尚未執行至最新 SHA。UI 尚未顯示 saved_at；正式部署/備份/主金鑰/實際 HTTP Auth/安全上線及官方 stage/正式金流均後置。無正式 SQL、flag、master/真實 ECPay key、費用或 HOLD 變動；CFG02/03 尚未宣告完成，先驗收本候選。正式付款 API 硬關閉。

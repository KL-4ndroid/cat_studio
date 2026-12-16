# PAY-RELEASE-EVIDENCE｜製作交接原子授權及外部金流證據契約
2026-12-16。Owner「繼續」：承接 PAY-TX-UI，維持無 ECPay key、集中驗收後置、PAY-UI-BASELINE v1.1 不改。PR29 draft，runtime fc95362709fc17844e0e13521ee32b46af6bff0f；IMPLEMENTED_UNVERIFIED。
## 本批候選實作
- 在原 pay_transaction_candidate.sql（非 migration、未安裝）增加第十張私有 work_authorizations 表，RLS、撤銷直接表權限。訂單 work_authorization=none/authorized/revoked；既有 owner session/active owner 複核及 row lock/CAS/eventId 同交易處理 authorize_work。只有已核對原 design/manifest hash、合成入帳全額、對帳相符、無退款、原 review、held work_preview、synthetic paid event 齊全才可建立一次演練授權；製作/品檢/出貨皆需有效授權。退款申請、異常對帳或非 paid 狀態在同一交易撤銷授權及 held work_preview；未出貨轉 held，不自動重啟、不覆蓋已出貨歷史。所有資料仍 candidate、manufacturingReleased=false，不建立 studio_orders，不 dispatch outbox，不代表實際製作放行。原只讀工作資料包仍是預覽，非授權憑證。
- cat-pay-transaction-service.mjs 及 cat-pay-tx-workbench.mjs 接入 owner authorize_work 與雙 hash，呈現尚未授權／僅演練授權／已撤銷，無前端角色升級。保留原始 UI 基準，不重新設計。尚未掛載正式 Studio 路由。
- cat-pay-ecpay-evidence.mjs：純離線模組，重用 CheckMacValue，解析 form-urlencoded、拒絕重複欄位與格式錯誤、核對環境/商店/訂單/金額/付款方式，SimulatePaid=1 只忽略，不入帳；QueryTradeInfo/V5 參數生成與簽章、查詢回應驗章，兩證據核對 provider trade、付款時間、付款細項；任何結果皆 canPersistPayment=false、manufacturingReleased=false；無 fetch、無 callback ACK、無憑證硬編碼、無 DB adapter。未連接 candidate SIM ledger，不能將 offline evidence 或合成交易提升為真實付款。需由可信 server transport 真實查詢後另行持久化與原子驗證。未收到通知的 query-only 恢復、ATM 取號證據、完整付款方式代碼、查詢限流/重試、時間正規化仍待外部介接驗收。
## 金流權威邊界
綠界全方位 ReturnURL 通知與查詢訂單資料必須核對；ACK 代表收件而非付款。信用卡成功授權不等於銀行請款或實際撥款；正式製作政策須由 owner 確認接受何種付款／請款狀態。不得把 TradeStatus=1 自動當成已撥款或製作授權。信用卡退款先查單筆明細、依授權／關帳狀態選擇動作；官方說明 DoAction 不支援測試環境，故保留合成退款測試，正式信用卡退款與 ATM 實際退款另行核准；不自動送退款、查詢或外部交易。
來源（2026-12-16 查閱）：https://developers.ecpay.com.tw/2878/ 、https://developers.ecpay.com.tw/2890/ 、https://developers.ecpay.com.tw/2885/ 。Supabase functions https://supabase.com/docs/guides/database/functions 已查閱；changelog.md 無法取得，部署前重查。
## 驗收後置
已編寫 tests/pay-ecpay-evidence.test.mjs 並擴充 tests/pay-transaction-postgres.test.mjs：權限、授權前不可製作、重複授權單一記錄、退款撤銷及 outbox 撤銷、驗章與雙證據不一致。未執行任何 CI、SQL、測試、harness 或正式操作。須再補製作/退款競態、對帳異常競態、真實 Auth/RLS/RPC、交易保留/清理、正式 UI/真機、供應商證據持久化、正式啟用閘門，按最終 SHA 集中驗收。正式 main、資料庫、費用、其他 HOLD、視覺封存均不改。
## 下一批
無金鑰優先：完成安全的本機 fixture 安裝與啟動手冊、顧客登入/訂單 UI 及 Studio 整合候選收尾、交易查詢與退款待辦的操作入口與正式啟用前置清單。正式金流的真實 transport、外部證據權威資料庫、正式製作單釋放、部署與真實交易仍需另外的正式啟用核准，不以本批合成授權取代。無新增付費服務或排程。

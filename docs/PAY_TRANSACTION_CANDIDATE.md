# PAY-TX｜正式交易資料庫候選與原子交易管理
日期：2026-12-16。Owner 核准本批直接開發、不需要綠界 key、不因個別 CI 停止；集中驗收後置。
前置基準：main 63b97648f9d98ad69dabfc8ec8a35a134fa699d5，PR #29，候選 61f2dc2faceb64a4708c2e801d22eed046a2aa24；PAY-UI-BASELINE v1.1 固定圖稿不改。
## 範圍與權威
此為未安裝、未驗收的「正式交易結構候選」，不是已啟用的正式交易。SQL 檔不在 migrations 目錄，無實際 DB 執行；只接受候選模式、合成收件資料與 SIM 付款/退款識別，manufacturing_released 永遠 false。獨立於 demo/mock/rehearsal/stage，不遷移或提升任何舊模擬交易。原工作室製作單及既有顧客資料不變。
- cat_pay_tx_private：policies、orders、recipients、attempts、events、refunds、outbox、reviews、provider_receipts 共九張候選表；RLS、撤銷 public/anon/authenticated/service_role 直接表存取；僅 server service role 可呼叫指定 public SECURITY INVOKER RPC → 私有 SECURITY DEFINER 權威函式，search_path 固定。一般瀏覽器不得持有 service role。真實 session/owner 權威重用既有 auth.users/auth.sessions/cat_account_session_active/studio_members；在交易內鎖定並複核。既有 hosted auth 欄位、鎖、RLS、RPC 兼容性尚待集中驗收。
- 建單：DB 讀取可信版本化 policy 與 studio_palette_versions，server 重用 V4/material/price/HMAC 契約，DB 再核價、核對權威色票與 geometry，固定設計/顏料/金額/收件快照，拆出私人資料；同一交易建立訂單、付款嘗試、held payment_intent。requestId 去重，原內容/權限不符拒絕；同版政策除 active 狀態以外不可修改，無預置正式核准政策。
- 身份：訪客以單筆訂單 HMAC 查詢；會員綁定既有 userId；claim 須會員有效 session + 該筆訪客憑證，row lock/CAS，單一歸戶，歸戶後舊訪客權限失效。會員/owner 清單以 20 筆 keyset 分頁。顧客投影無收件資料/實體材料代碼/憑證；owner 詳情可見設計與可信材料資料。owner_summary 供封存 V07 四卡及入帳、退款、淨額統計，權限獨立核對。
- 交易：row lock + revision + append-only event + 同 eventId 內容一致性；付款／退款來源識別唯一；付款結果、訂單狀態、事件及 outbox 原子更新；獨立 synthetic_evidence 確認 order/trade/method，receipt 去重（重複通知同經濟事件不增加入帳）。普通 user_event 禁止 provider kind；無外部 callback。
- 取消與退款：未付款可取消，但不假設外部付款已關閉；已取消或 ATM 到期後的入帳記 late_paid/held；對帳不符不放行；全額退款請求、owner 核准及 held refund_intent 同交易；合成退款證據原子確認，已退款不得重複扣款；退款核准不等於退款完成。對帳目前只接受合成比對，正式對帳須獨立取得 provider 查詢證據。
- 製作：paid + matched + no refund 才可核對原 designHash/manifestHash，review 與 held work_preview 同交易；演練製作/品檢/出貨狀態可記錄，但不寫 studio_orders、不 dispatch outbox、不放行實際製作。所有 held 訊息由未來另行核准的權威 dispatch 流程處理。無排程或額外服務。
- cat-pay-transaction-service.mjs：未掛載的 server service、訪客 HMAC、已驗身份上下文、白名單事件、候選 RPC adapter；只允許 127.0.0.1:54321 的本機 REST，不接受 hosted URL；合成 provider recorder 分開，不接收實際綠界 key、卡號、真實入帳或真實個資。
## 目前刻意收斂
單筆訂單只保留一次付款嘗試（直到綠界查詢／關閉與重試語義實際驗收）；全額退款為演練政策，不承諾正式售價、退款期限或多次/部分退款；事件上限 1000，清理/保留政策未核准；候選 held outbox 沒有執行器。服務尚未接上正式顧客/Studio 訂單 UI，原模擬與持久化演練維持原樣。真實付款證據、正式 policy、實際收件資料、正式製作交接與 release gate 不得用此合成流程代替。
## 集中驗收待辦（本批不執行）
tests/pay-transaction-fixture.sql 與 tests/pay-transaction-postgres.test.mjs 為已撰寫未執行的測試。僅使用全新本機 cat_pay_tx_test DB、標準 anon/authenticated/service_role 角色及合成 authority stubs；先由測試環境建角色，再安裝 fixture、candidate SQL，於明示 PAY_DISPOSABLE_DB=1、PGHOST=127.0.0.1、PGDATABASE=cat_pay_tx_test 的環境執行 Node test。不得用正式 DB。斷言包括並發建單、四表一致性、隱私、歸戶競爭、重複回呼、衝突回滾、對帳/退款/held outbox、失效身份及 owner summary。之後另在 disposable Supabase 驗證真實 auth/session/role/RLS、REST RPC、併發與鎖、SQL advisors、UI 回歸及實機。須檢查未執行測試/SQL 的所有問題，不以 stub 代替真實 Supabase。
## 下一批
無金鑰：接合受控顧客訂單與 Studio 權威清單/詳情/統計，完成製作交接、支付 adapter 真實證據介面但仍封鎖外部、補齊安全與集中驗收。PAY-UI-BASELINE v1.1 的 V07–V09 比對後置。官方 stage HTTPS、真實 ECPay 金鑰/回呼/退款/正式 migration/啟用仍後置。
參考 Supabase 官方 Data API grants/RLS 與 database functions 指南：https://supabase.com/docs/guides/api/securing-your-api 、https://supabase.com/docs/guides/database/functions 。changelog.md 本批讀取未成功；部署前需補核對最新變更。

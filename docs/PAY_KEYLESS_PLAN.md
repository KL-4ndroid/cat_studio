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

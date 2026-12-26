# 金流只換金鑰上線清單（步驟1-4 已本地完成，2026-12-26）

## 已完成（本地，旗標關閉）
1. 統一路徑 `cat-pay-unified.mjs`：Stage/正式同一套程式，`ECPAY_MODE` 切換網域，預設關閉。
2. 訂單持久化介面＋記憶體實作（冪等建單、付款標記去重、狀態推進）；正式 SQL 候選 `orders-formal-candidate.sql` 未套用。
3. 退款/取消 DoAction 欄位與簽章、查詢對帳欄位（Stage 邏輯，transport 注入，測試不連網）。
4. Email 介面：預設模擬紀錄；設 `CAT_EMAIL_API_KEY` 後走 HTTP API 真寄，模板沿用訂單流程。

## 上線時 Owner 只需做（步驟5-6）
1. Vercel 環境變數填：`ECPAY_MERCHANT_ID`、`ECPAY_HASH_KEY`、`ECPAY_HASH_IV`（正式商店）、`CAT_CHECKOUT_ORIGIN=https://catstudio-ivory.vercel.app`、`ECPAY_MODE=production`、`CAT_EMAIL_API_KEY`。
2. 授權套用訂單 SQL＋掛載 api/checkout 路由（目前仍 hard-off）。
3. 最後開 `CAT_PAY_ENABLED=1` 重新部署。
4. 小額真實交易＋退款實測，通過即正式上線。

## 仍缺（非程式）
主金鑰 B3-C2（Owner 產生離線備份）、退款/發票政策定版、ECPay 正式商店申請。

# CAT-CMS 正式版啟用（準備完成，尚未啟用）

2026-12-25 準備。程式已整合正式登入與正式 Supabase CMS 讀寫路徑，
但**正式 DB 未套用、金流未開、未 push/部署**。三個開關全開才生效：
正式 DB bundle 套用 ＋ Vercel 環境變數 `CAT_CMS_ENABLED=1` ＋ 部署本版。

## 程式路徑（本版 V5.38）
- 前台（https 正式站）：`cat-cms-wiring.mjs` formal 模式讀 `/api/config`
  套用已發布文案；未啟用時回內建預設，畫面不變。
- 後台 studio.html：CMS 面板共用既有正式工作室登入（管理者），
  經 `/api/cms` 存草稿/發布/預覽/還原；員工與未登入被拒（403/401）。
  瀏覽器不持有 Supabase URL/金鑰；server 用既有
  `SUPABASE_URL` / `SUPABASE_ANON_KEY` / `SUPABASE_SERVICE_ROLE_KEY`。
- 本地/區網模式不變（本地 Supabase + 本地 owner 帳號）。

## 正式 DB 套用步驟（需 Owner 明確授權後才執行）
1. 套用前唯讀核對：正式專案為 Cat-studio、現有表筆數、無 `cat_cms`
   schema 衝突；確認回退方式（關 `CAT_CMS_ENABLED` 即回內建文案，
   不需刪表）。
2. 在 Supabase SQL Editor（或 migration）一次執行
   `docs/cat-cms/cms-formal-bundle.sql`（單一交易、僅新增 `cat_cms`
   schema 與 7 支 `cms_*` RPC，不改既有表/資料）。
   - 修正候選版兩個問題：payload 白名單補 `commerce/palette/media`；
     owner 判定改用既有 `studio_members` active owner（同正式登入）。
3. 執行 bundle 尾端唯讀驗證查詢：`config_active` 一列 revision=0、
   7 支 RPC 存在、`cat_cms` 表 RLS 全開。
4. 負向驗證：anon 只能讀 `cms_public_config`（草稿不外洩）；
   非 owner authenticated 呼叫 admin RPC 被拒。
5. Vercel 設定 `CAT_CMS_ENABLED=1`（Production），部署本版。
6. 正式驗收：studio 登入管理者 → CMS 面板「載入 CMS」→ 改 CTA
   存草稿（前台不變）→ 發布 → 約 60 秒前台更新 → 還原上一版。
   手機同流程實看。未通過前不宣稱 PASS。
7. 回退：`CAT_CMS_ENABLED` 改 0 或移除並重新部署，前台立即回內建
   文案；DB 資料保留不刪，之後可再啟用。

## 金流啟用前置清單（PAY-05/06，仍 NO-GO，逐項需 Owner 授權）
- [ ] B3-C2：Owner 本人產生正式 master key 並離線備份（agent 不經手）
- [ ] B3-C3：Vault/Auth/REST 真實驗收（Chromium + WebKit）
- [ ] 正式 ECPay 商店申請/審核、正式 MerchantID/HashKey/HashIV
      由 Owner 填入 Vercel Sensitive 環境變數（不進 repo/聊天）
- [ ] 正式政策文案定稿：退款、取消、訂製無七天鑑賞期、發票方式
- [ ] PAY-05：正式小額真實交易 + 退款實測、對帳、製造放行流程
- [ ] PAY-06：正式啟用決策與開關（旗標逐批授權）
- [ ] 關閉 Stage/Hosted 測試入口與 allowlist，避免與正式混淆
- [ ] 客服/出貨 SOP：付款通知、ATM 待付款提醒、異常訂單處理
- 以上完成前：正式結帳維持模擬/私訊訂製，不收款、不建正式訂單。

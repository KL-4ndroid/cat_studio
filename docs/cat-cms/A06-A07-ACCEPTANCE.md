# CAT-CMS A06/A07 真實驗收步驟（Owner PC，本地）

狀態：驗收腳本準備完成，**真實驗收尚未執行，不得標 PASS**。正式操作 0：
不 push、不部署、不改正式 DB、不動金流/金鑰、不解 HOLD（B/C/D、PAY-05/06 維持）。
前置已完成（2026-12-25 Owner PC）：`npx supabase start` 成功
（Studio http://127.0.0.1:54323、API http://127.0.0.1:54321）、
`cms-a-candidate.sql` 與 `cms-a-rpc-candidate.sql` 已套用本地
（RPC：CREATE TABLE/FUNCTION×9/REVOKE/GRANT，無 ERROR）、
本地 Owner 帳號已登記 `cat_cms.owners`（`INSERT 0 1`）。
注意：本地金鑰是 Supabase 共用預設值，只能本地用；不要再貼到聊天或 commit。

## Owner 操作（PowerShell，D:\cat-studio-local，依序）

已完成：套用 RPC、建本地 Owner 帳號、登記 owners（`INSERT 0 1`）。剩下：

1. 同步新檔到 `D:\cat-studio-local`（Muse 傳送）：
   `scripts/cat-cms-a06-a07-acceptance.mjs`、`cat-cms-core.mjs`、`cat-cms-local.mjs`。
   （腳本 import 後兩者；三檔都要在，路徑不可改。）
2. （建議）另建一個非 owner 本地帳號：http://127.0.0.1:54323 →
   Authentication → Add user，不要登記 owners。沒建也可以跑，該項標 NOT_RUN。
3. 設定環境變數並執行。密碼/金鑰只填在自己 PowerShell，不要貼回聊天：
   ```powershell
   cd D:\cat-studio-local
   npx supabase status
   $env:CAT_CMS_LOCAL_URL='http://127.0.0.1:54321'
   $env:CAT_CMS_PUBLISHABLE_KEY='<status 顯示的 Publishable key>'
   $env:CAT_CMS_OWNER_EMAIL='<本地 owner email>'
   $env:CAT_CMS_OWNER_PASSWORD='<本地 owner 密碼>'
   # 選填，非 owner 負向測試：
   $env:CAT_CMS_NONOWNER_EMAIL='<非 owner email>'
   $env:CAT_CMS_NONOWNER_PASSWORD='<非 owner 密碼>'
   node scripts/cat-cms-a06-a07-acceptance.mjs
   ```
   腳本只准 loopback，非本地 URL 直接拒絕；不印密碼/token/金鑰。
   它會真的改本地 CMS：必要時先發布 baseline、存測試草稿、發布、
   同 requestId 重送、還原上一版（revision/history 會增加，
   最後 public CTA 回到起始值）。只動本地，不碰正式站。
4. 跑完清除環境變數，把完整輸出貼回（不要貼密碼/金鑰）：
   ```powershell
   Remove-Item Env:CAT_CMS_PUBLISHABLE_KEY,Env:CAT_CMS_OWNER_PASSWORD,Env:CAT_CMS_NONOWNER_PASSWORD -ErrorAction SilentlyContinue
   ```
   預期結尾 `PASS=… FAIL=0 NOT_RUN=…`。有 FAIL 就停，把輸出貼回，不要自行改正式站。

## A06 驗收矩陣（腳本自動跑 A06-1～7、A07-1～2，依輸出判讀，未跑 = NOT_RUN）
- A06-1 owner 登入後 cms_admin_state 回 revision/active/draft/history。
- A06-2 改 home.cta 存草稿 → public 仍舊值（草稿不公開）。
- A06-3 發布（二次確認、requestId）→ public 變新值、revision +1、history 有紀錄。
- A06-4 同 requestId 重送 → idempotent，不重複發布。
- A06-5 舊 baseRevision 存草稿 → cas 拒絕。
- A06-6 還原舊 release → 產生新 revision，內容回舊值。
- A06-7 非 owner 帳號 admin_state/save/publish → forbidden；anon 寫入 → 拒絕。
- A06-8 登出/ token 過期 → 寫入拒絕。

## A07 驗收矩陣
- A07-1 owner preview 看到草稿值且 draft=true；public 同時仍舊值。
- A07-2 非 owner / anon preview → forbidden。
- A07-3 預覽回應 no-store/noindex（接線層 PREVIEW_HEADERS，瀏覽器實測才算）。
- A07-4 桌機/手機預覽版面（需接線進頁面後實機，現 NOT_RUN）。

## 本地接線（已準備，未接進 V5 頁面）
- `cat-cms-local.mjs`：只允許 127.0.0.1/localhost，非本地 URL 直接拒絕；
  rpc 包裝 publicConfig/adminState/preview/saveDraft/discardDraft/publishDraft/restore，
  送出前先跑 validateCms，publish 自動帶 checksum。
- 尚未接線 index.html/studio.html/checkout（避免未驗證動 V5 畫面）；
  RPC 真實驗收通過後再接，屆時 bump ?v= 並桌機/手機實看。
- 離線測試 `node tests/cat-cms.test.mjs` 含 local client 守門測試；
  離線 PASS 不等於 A06/A07 真實 PASS。

## 停止條件
任一步 ERROR、出現正式專案 URL/金鑰、或要改正式 DB → 立即停並回報。

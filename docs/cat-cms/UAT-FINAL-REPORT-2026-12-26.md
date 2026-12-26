# CAT-CMS UAT-01～04 最終驗收報告

- 日期：2026-12-26（Asia/Taipei）
- 專案：KL-4ndroid/cat_studio（CAT LAB，catstudio-ivory.vercel.app）
- 正式站版本：V5.44（PR #68，main `8be69fa`）
- 本地待部署：V5.45（購物車導覽改名「我的貓咪」）
- 金流：未開啟，正式交易 NO-GO；全程未建立真實交易、未改正式價格

## 總結判定

**PARTIAL PASS（可作為穩定基準，剩餘項目見「未結案」）**

| 階段 | 範圍 | 結果 | 版本 |
|---|---|---|---|
| UAT-01 | Owner 登入唯讀驗收 | PASS（修復後） | V5.41 |
| UAT-02 | CMS 草稿／發布／快取／還原 | PARTIAL PASS → 缺口已修 | V5.42–V5.43 |
| UAT-03 | 價格一致性／角色隔離／登出 | PARTIAL PASS → 缺口已修 | V5.43 |
| UAT-04 | 手機流程與版面 | FAIL → 修復後功能 PASS（桌機寬度證據） | V5.44 |

## 前置修復（審查 R01／API 500）

- R01 工作室變數宣告被插入破壞（`selected` 等未宣告、strict mode 初始化中斷）：確認真缺陷，V5.40 修復並部署，迴歸斷言已加入測試。
- API 500：CJS wrapper（PR #63）有效，正式 `/api/config` 200、未登入管理 API 401。
- 正式 CMS 資料庫已套用（`cat_cms` schema＋7 支 RPC，初始 revision 0），`CAT_CMS_ENABLED=1`。
- CI 失敗判定為既有 candidate／smoke workflow 問題，非 CMS 引入；完整 job log 根因 NOT_RUN。

## UAT-01｜Owner 登入唯讀驗收

- 首跑 FAIL：「載入 CMS」錯誤 `Cannot read properties of null (reading 'home')`。根因：revision 0 無發布版本時 `admin-state` 回 `active:null, draft:null`，前端直接讀 `cfg.home`。
- 修復 V5.41：`editableCmsConfig()` 以 `CMS_DEFAULTS` 補齊 null／缺欄位，草稿優先；載入、編輯、預覽三處共用。
- 重跑 PASS：Owner 登入、一般後台、製作單（0 張）、CMS 面板、載入成功（revision=0 history=0）、欄位預設值完整（眉標／主標／副標／價格行／CTA／結帳標籤／訂購須知／商業規則 450・880・運費 0・出貨 3–7 天／條款 v1）、登出清除會話。

## UAT-02｜CMS 內容生命週期

- 首跑卡住：發布使用原生 `confirm()`，自動化無法接受；前台未被改動，僅留預設值草稿。
- 修復 V5.42：改頁內二次確認列（發布 → 確定發布／取消），防重複點擊，取消零副作用。
- 重跑結果：
  - 不改內容發布基準版：revision 0→1 PASS（建立可還原基準，解決「revision 0 無 release 可還原」邊界）。
  - CTA 改「開始畫你的貓咪」存草稿：前台仍舊 CTA，草稿不影響前台 PASS。
  - 發布 revision 2：約 60 秒後第一次載入仍舊內容，重新載入後新 CTA PASS（快取 `max-age=60, stale-while-revalidate=300`，非即時保證）。
  - 還原：當時後台無還原按鈕，以手動改回發布 revision 3，前台恢復「開始畫貓咪」。
- 缺口修復 V5.43：後台新增「版本還原」區（歷史下拉＋頁內二次確認），接 `cms_restore`；還原直接建立新 revision 並生效，不需再按發布（UAT-04 曾誤讀為「只還原草稿」，查 SQL 與接線確認為誤判；注意現有草稿不受還原影響，之後發布會蓋掉還原結果）。
- 正式 CMS 現況：revision 3，CTA「開始畫貓咪」，價格 450／880／運費 0。

## UAT-03｜商業規則與安全性

- 角色隔離 PASS：匿名 401、Staff 403 `owner_only`、Owner 200。
- 價格一致性首跑 FAIL（R02 確認）：CMS 商業規則與訂單快照邏輯正確（本地改 500／900／運費 60 報價與快照、過期偵測皆正確），但結帳頁硬編碼 450／880／運費 0，不讀 CMS。
- 登出清除 PARTIAL（R03 部分確認）：token／角色清除、後端拒絕未授權，但 CMS 面板欄位殘留。
- 修復 V5.43 並正式驗證 PASS：結帳金額改讀 CMS（`window.__catCmsCommerce`＋`cat-cms-config` 事件重算，無 CMS 時 fallback 450／880／0）；登出發 `cat-studio-logout` 清除面板欄位／歷史／確認列／狀態；還原 UI 上線。正式站驗證：還原選單（revision 3／2／1）、登出後欄位清空、結帳一副 NT$880／單支 NT$450 免運與 CMS 一致。

## UAT-04｜手機流程與版面

- 首跑 FAIL（手機）：Hero 動畫後黑塊、CTA／選單間歇無反應；訂購須知找不到繼續結帳按鈕；畫室中央標籤空白；studio 版號 V5.0.4。
- 根因分析：兩項真缺陷、兩項設計不一致、一項誤判。
  - Hero 黑屏（真缺陷 P1）：影片 `canplay` 後淡入蓋住海報，卡住／黑幀無 fallback。
  - CTA 無反應（真缺陷 P1）：早期 handler 只記 `pendingStart`，主程式初始化未完成或出錯時點擊無效。
  - 中央標籤空白（真缺陷 P2）：選中白字疊淺粉底，對比不足，文字仍在。
  - studio 版號（真缺陷 P3）：標題寫死舊版，bump 未同步。
  - 結帳入口（設計不一致）：「開始模擬結帳」按鈕存在於訂購須知底部（UAT 未捲到底）；「購物車」連 account.html 為既定設計但名稱不符；hosted-test 需會員資格為刻意門禁。
  - 還原只還原草稿：誤判（見 UAT-02）。
- 修復 V5.44 並部署：影片 `stalled`／`waiting` 超過 2.5 秒或 `pause` 移除 `is-playing` 露海報，`playing` 淡入；CTA 早期 handler 2.5 秒未被主程式接手直接開畫室；刪除衝突白字規則（深梅字淺粉底）；studio 版號同步納入 bump。
- 重跑功能 PASS：Hero 等待 30 秒無黑屏、CTA 兩次進畫室、中央標籤「一起畫」可見、訂購須知捲到底見「開始模擬結帳 →」。
- 證據限制：重跑瀏覽器為 1920×959 桌機寬度，非手機尺寸；手機版面以 Owner 真機為準，手機真機完整回歸 NOT_RUN。

## V5.45 本地收尾（未部署）

- 導覽「購物車」改名「我的貓咪」：共用 header 9 頁（index／account／gallery／gallery-manage／gallery-resume／checkout-demo／order-result／orders／studio）＋index 動態連結＋CSS 註解；目的地仍 account.html（頁面標題本為「我的貓咪」），金流未開前不做購物車頁。
- 版本 bump 5.44→5.45（`?v=` 與標題同步），新增迴歸斷言。
- `node tests/cat-cms.test.mjs` PASS（含 V5.45 nav rename）。
- 未 push、未部署、未改正式 DB、未動金流；部署需 Owner 另行授權。

## 未結案／剩餘風險

1. 手機真機（iPhone Safari）完整回歸 NOT_RUN：Hero 長播、CTA、畫布雙指縮放、CMS 表單鍵盤／捲動。
2. 發布後快取非即時：約 60 秒＋重新載入才保證看到新版（R05 已實測行為，文案承諾需與此一致）。
3. R06 Service Role 文件與實作一致性、R07 API 錯誤資訊揭露、R08 開發文件狀態同步：尚無結案證據，建議補證據不重構。
4. R04 異常路徑（旗標開但 DB／RPC 故障時 UI 區分）未驗。
5. CI 既有失敗完整 log 根因 NOT_RUN。
6. 金流 NO-GO 不變：B3-C2 master key、B3-C3 Vault／Auth／REST、正式 ECPay 商店與金鑰、退款／取消／發票政策、PAY-05 小額真實交易＋退款、PAY-06 啟用決策、關閉 Stage／Hosted 入口，皆待 Owner 逐項授權。
7. Vercel Preview SSO 仍停用（Preview 公開），恢復需 Owner 核准。
8. 模擬訂單流程（V5.39）僅本地／區網啟用，正式網域不動作；設計師訂單台與 email 模板為模擬寄送，永不真寄。

## 判定建議

V5.44 可作為 CAT-CMS 正式穩定基準；V5.45 為低風險文案改名，授權後部署並手機快速回歸即可。正式結案前補：手機真機回歸、R06–R08 證據、R04 異常路徑。

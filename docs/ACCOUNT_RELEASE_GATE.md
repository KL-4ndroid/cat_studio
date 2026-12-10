# CAT-ACCOUNT ACC-07｜集中發布門檻（工作中，不是發布批准）
日期：2026-12-10 Asia/Taipei。來源：專案 CAT-ACCOUNT-PLAN-v1.0.md §4 ACC-07、§5 T01–T15、§7；AGENTS.md 範圍鎖定、原 GAL-08 gate。
候選：e61a4cf76086c613d42de87cb3be8a5876dd8158；PR #24 draft (stacked on B PR #23)，main be20399c2d2867057a10d7f0da538a3f3eae0295。B head ff0e84893713756be9e4a893cb1532b808289206。正式 wrapper claimReady/privateReady/memberReady 預設 false。
## CI
- B b3ef0da / [48545884880](https://github.com/KL-4ndroid/cat_studio/actions/runs/48545884880)：9/9 成功。保留原 failure 48544449351。
- C 330a986 / [48551099530](https://github.com/KL-4ndroid/cat_studio/actions/runs/48551099530)：29/30 成功，唯一 UIUX-06 凍結清單漏列新增 wrapper，job 149168026361。account 149168025721 的會員發布／認領後舊碼拒絕與撤回 lifecycle 實際通過。
- C e61a4cf / [48551813596](https://github.com/KL-4ndroid/cat_studio/actions/runs/48551813596)：queued；不可把舊 SHA 結果視為最終 PASS。e61a4cf 僅修正 workflow 精確凍結 gate，仍需新 run 全部通過。
## T01–T15（隔離證據與未解除門檻分列）
| ID | 已有隔離證據（B / C 首輪） | 最終門檻 |
|---|---|---|
| T01 | visitor 原 Gallery share、管理碼、MVP／Cozy regression | 修正版完整 CI；真機 |
| T02 | 真 local Auth Mailpit 驗證／登入／刷新／登出 | hosted 真實寄達、真機 |
| T03 | local password recovery／PKCE replay／strict fields／rate | hosted 正負向、錯誤枚舉及郵件 |
| T04 | local role separation、RLS／直接 table/RPC deny、Studio 回歸 | 同 SHA 完整 CI、hosted REST/Storage/全角色 |
| T05 | 真 DB V4 round-trip、CAS、第二會話及雙引擎 | 實際跨裝置 |
| T06 | A/C 真 claim、retry、foreign deny | hosted 受控認領 |
| T07 | A 真 DB races、claim vs rotate/withdraw/revise；private CAS/quota | 最終完整 race/HTTP 證據仍需核對 |
| T08 | A 全16舊 guest RPC；C post-B legacy HTTP read/withdraw/image denial | hosted 舊客戶端與所有適用 HTTP/RPC |
| T09 | 真 DB member atomic binding/retained ID/replay、缺圖補傳 fixture | hosted E2E |
| T10 | C 真 loopback Auth/DB/Storage 與 Gallery handler：分離 approval/publish、原圖重用、舊公開版本、warm image/list/featured withdrawal | protected hosted E2E，禁止公開測試作品 |
| T11 | local retry journal、CAS、quota、UI session clear | 真機離線/跨頁；跨會話不確定結果先查清單 |
| T12 | Chromium/WebKit 320/390/橫向/桌面及 Cozy | iOS Safari、Android Chrome、desktop 實際可得裝置 |
| T13 | B/C gallery ECO、產品/Studio 多數成功 | C 修正版全套、hosted 資源與 no-store 核對 |
| T14 | 真 local flags-off member retained read/withdraw、legacy denial、transaction rollback | 安全 ownership-aware rollback 與 hosted flags/舊碼續存，不得回舊 API |
| T15 | 現行 B catalog 13/13；Account baseline 16/16；production READY old main；env metadata | fresh backup/restore、identity/secret continuity、SMTP、合規、explicit Owner 授權 |
所有 T 項尚未取得完整 hosted/owner 證據，不標最終 PASS。ACC-07 IN_PROGRESS，正式啟用 BLOCKED。HOLD 不列分母，不恢復、不宣稱通過。
## 正式唯讀查核
Supabase Cat-studio ACTIVE_HEALTHY / ap-southeast-1 PG17.12.0.002；會員 schema 未安裝；A baseline 16/16 無 mismatch、inventory16，Gallery RLS off 0。原 v1 catalog 10/12（exact sets 不含 manual additions）；現行 B manual catalog 13/13 PASS。未改動任何 DB。Vercel production READY old main (deployment dpl_CMn3njEisH5yhhwqBft7GjUpMnd4)，metadata regions iad1 與 repo sin1 需獨立實際 function region 驗證。Project protection all_except_custom_domains。僅查 env 名稱/targets：未見 CAT_ACCOUNT_*；共用及 B 特定 GALLERY_MANAGEMENT_SECRET entry，不讀 secret、不假定相同；team 方案未返回。查 project name 曾 404，正確 ID 已找到。正式 Auth/SMTP/redirect/rate 未取得設定/寄達證據；不啟用。
官方現行參考：https://vercel.com/docs/plans/hobby （Hobby 非商業個人用途）；https://supabase.com/docs/guides/auth/auth-smtp （default SMTP 限制）；https://supabase.com/docs/guides/auth/rate-limits （built-in 2/h）。不得擅自升級或購買。
## 安全發布與停止順序（待批准，非本輪操作）
1. exact C CI 全綠；固定候選 SHA、CLI artifact 三 migration 內容與 digest，獨立 pre/postflight、完整隔離重建；核對原 GAL-08 10 項不得降低。候選 migration 順序 A → private → member；未把 review SQL 直接套到正式資料庫。
2. 確認實際 protected candidate、既有 DB/secret 連續性、可用最低備份及復原；先確保所有 new signup/claim/save/intake/public OFF；取得 migration/設定及受控測試批准。不得使用真顧客、不得公開測試作品或建立新付費環境。
3. 原 B/ACC 合併關係須保留且 Owner 明確決定 default-off staged merge；不得跳過 GAL-08。未核准不開正式 Auth/signup/SMTP、不部署或 merge。
4. 在受保護環境完成 hosted HTTP/REST/Storage roles、真信箱；依 §5.1 只交付一次 Owner 實機包（A/B 測試帳號、訪客認領、跨裝置收藏、故事/owner核驗、撤回、忘記密碼、網路/直橫）；候選與測試入口確認後才發包，不先要求 Owner 測正式站。僅回報 PASS/FAIL/BLOCKED、SHA、時間、裝置/OS/browser、非敏感 ID，不傳 token/密碼/管理碼。
5. 正式開啟另需完整 T01–T15 和商業合規、SMTP、明確授權。事故時停新 signup/claim/save/intake/publish/public，保留 owner/guest/member 合法撤回；認領不得恢復舊管理碼，保留原資料、不得 DROP/TRUNCATE/覆蓋回復；沒有已驗證 ownership-aware rollback 則停危險路徑並受控撤回。現有候選 wrapper 全 false；安全 release-ready wrapper 及 rollback 必須按後續 approved gate 驗證，不能直接啟用。

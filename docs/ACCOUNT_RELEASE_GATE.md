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


## CAT-ACCOUNT ACC-07｜第二輪完整結果與部署入口必要修正（2026-12-10 Asia/Taipei）
C e61a4cf76086c613d42de87cb3be8a5876dd8158 / run 48551813596 首次 29/30，原 UIUX-06 exact frozen gate PASS job 149170519760；唯一 failure 149170519432 舊 gallery-local-stack.mjs:364，獨立 worker preview_claim/render_input OK、render FAILED renderer_failed、preview_fail OK，state retry vs done。未證明精確根因；前一輪同測試成功，會員/Studio/其餘產品全部成功。只對同一 SHA 失敗 job 重跑，不修改斷言、不改 worker、不恢復 HOLD。第二次 job 149177787657 實際 success，render/put/read/preview_complete 全 OK，Storage loss→exact byte recovery、10000 metadata ECO、B manual lifecycle 全 PASS；同 SHA 30/30 success。保留首輪失敗，不能宣稱已消除 renderer flake。
e61a4cf account job 149170519208：22+11 Node PASS；真 local private/member/claim/publish/withdraw PASS；CLI 20261210130312_cat_account.sql、20261210130317_cat_account_private.sql、20261210130318_cat_account_member.sql；artifact 16407134786 zip sha256:4343596e30c34a9c144e24007b7c5cd775c5a417ff073fb0119458f9e78600fd（未過期）。此 artifact 不是已安裝正式 migration。
必要 ACC-06/07 缺口：先前正式 api/account.js 固定 claimReady/privateReady/memberReady false，隔離測試才 true，故無法作為實際會員部署或安全回退。844e55ada62f0706849fe822928d67c00a60ba0e 增 makeDeployedAccountHandler 工廠並接上真 wrapper：既有必要 CAT_ACCOUNT_ORIGIN 配置作為初始安裝邊界（僅全部 migration/安全發布批准後設定；不是停用開關），未配置 default OFF，非法 origin fail closed；配置完成保留 verified member read/withdraw、私有讀取、login/recovery，即使 CAT_ACCOUNT_ENABLED=0，新 signup/claim/save/import/update/submit/image/story 停止；正常旗標不刪 origin/provider keys，維持 ownership SQL，禁止回舊 API。未增加獨立 readiness flag 或付費服務。初始配置不能取代 hosted schema preflight/批准。Node 補 unconfigured/invalid origin 與 configured disabled；真 isolated account-member-local 改用實際部署工廠、停用後有效未認領 guest read/withdraw、已認領舊碼仍拒絕、停止 signup/claim。原 assertions 保留。147a30d5f7f7bec41696ec4f3c01fd8908262c5d 更新唯一 reviewed wrapper blob bcaeeacda6a97a69b065ecd67db4f38bd258520c，原凍結 diff 檢查不放寬，觸發全套 C run 48554498753（已 queued）；新 runtime 仍 IMPLEMENTED_UNVERIFIED，不把舊 SHA 30/30 搬為新 PASS。
ACC-07 IN_PROGRESS，正式啟用 BLOCKED。下一步只核對 48554498753 完整結果，完成 exact candidate／hosted gate 及一次 Owner 包；如無受保護候選、mail 或授權則記錄 BLOCKED。主分支 be20399c2d2867057a10d7f0da538a3f3eae0295、B PR23 ff0e84893713756be9e4a893cb1532b808289206、ACC draft PR24 不合併。正式 DB/SMTP/Auth/flags/部署、費用及 HOLD 未變更。無須目前 Owner 重新實機驗收。

## 最低必要安裝／停止手冊（待核准，不是已執行）
- 初始未配置時保留 CAT_ACCOUNT_ORIGIN 未設、CAT_ACCOUNT_ENABLED=0、CAT_ACCOUNT_SIGNUP_ENABLED=0。全域 Supabase signup 仍需獨立查證；不得以 UI/應用旗標取代 provider 安全設定。現行部署目前未見 CAT_ACCOUNT_*；不要為測試先寫正式 env。
- exact candidate 通過後，下載其 CI CLI-generated artifact；核對 artifact SHA-256（ZIP）以及每個 SQL 的 SHA-256 與該候選 docs/ACCOUNT_DB_CANDIDATE.sql、ACCOUNT_PRIVATE_CANDIDATE.sql、ACCOUNT_MEMBER_CANDIDATE.sql 完全一致，按 CLI 實際時間順序 A→private→member。保留現有 ledger、備份與所有資料；不手造 timestamp 或以舊 artifact 代替新候選證據。現有 SQL review 檔不可直接視為正式安裝。
- 正式安裝前取得必要授權及可驗證最新 DB＋私有 Storage bytes 備份/復原證據，現行 B manual catalog 13/13、16 legacy RPC baseline exact、Auth sessions/grants/region/identity/secret continuity 再查；安裝時維持所有新 intake/public/publish OFF。每階段事務完整成功才下一階段；任一步失敗立即停止，不使用破壞性 rollback。安裝後核對四張新表（cat_account_items/claim_events/private_requests/submission_requests）、FK/unique、RLS 與 browser deny、service-only public invoker RPC、private internal 函式窄授權、16 legacy guard、Studio grants/既有行數/公開狀態不變。由隔離真實重建與受控合成 E2E 證明，不使用顧客資料。
- 只有核准之已完整安裝/驗證的 ownership-aware 候選可配置 canonical CAT_ACCOUNT_ORIGIN（HTTPS exact origin，無路徑／尾斜線，callback /account.html）。配置後先維持 CAT_ACCOUNT_ENABLED=0、CAT_ACCOUNT_SIGNUP_ENABLED=0；本次新 factory 會保留會員 read/withdraw/login/recovery，需完整新 SHA CI 確認。受保護 hosted 測試另需批准、正確 Supabase 設定/可用 SMTP、restricted test accounts，不能公開測試作品。首次真認領前確定同一 ownership-aware 候選的安全停止操作已驗證並保留可回退部署。
- 緊急停止新 intake：CAT_ACCOUNT_ENABLED=0、CAT_ACCOUNT_SIGNUP_ENABLED=0；按事件停止 GALLERY_SUBMISSIONS_ENABLED、GALLERY_PUBLISH_ENABLED、GALLERY_PUBLIC_ENABLED（0），保留 GALLERY_MANAGEMENT_ENABLED=1 供未認領 guest 合法撤回；保留 CAT_ACCOUNT_ORIGIN、SUPABASE_URL/keys、GALLERY_MANAGEMENT_SECRET、全部 ownership schema/guard，不能移除配置當停止開關。若需更廣泛停用，先準備受控撤回路徑及 Owner 授權。事故中不得回到舊 main/不理解 ownership 的 API，不解除綁定、不旋轉既有 key、不刪作品；保留已驗收的 ownership-aware 版本。此處的 flags 是應用停止契約，不是全域 Auth signup 設定。
- 最終人工操作包依原計畫 §5.1 只交一次，須有可用、受保護且 exact SHA 的測試入口。將各 T01～T15 真實證據標示 PASS/FAIL/BLOCKED；如果 CI 通過但 SMTP/商業合規/備份/密鑰/Owner授權仍缺，維持正式發布 BLOCKED。


## CAT-ACCOUNT ACC-07｜完整程式候選凍結／正式環境 gate（2026-12-10 Asia/Taipei）
最終技術候選 147a30d5f7f7bec41696ec4f3c01fd8908262c5d / run 48554498753：30/30 job success，無 failure/cancelled；account 149179945065 的 24+11 Node assertions PASS/0 fail/skip；真 local Auth/Mailpit、16 legacy RPC deny、兩帳號 claim/race/rate、private V4 round-trip/CAS/quota、member/Studio lifecycle、post-B guest HTTP denial 均 PASS。真實部署 factory 新測試 PASS（未配置 default-off、非法配置 fail closed、configured intake pause 保留已認領會員管理/撤回、未認領 guest 撤回、舊憑證不復活），原 UIUX-06 149179944756 exact wrapper blob + frozen backend PASS。前輪 renderer_failed 歷史保留；本輪完整 Gallery job SUCCESS，未改 HOLD。147a30d→db201b8 僅九個 Markdown 文件差異，runtime/workflow 不變。技術候選凍結，不額外加功能或無理由重跑 CI；ACC-01～06 核心隔離門檻完成，正式 end-to-end 仍 IMPLEMENTED_UNVERIFIED，ACC-07 IN_PROGRESS、商業啟用 BLOCKED。
已實際下載 CI artifact 16409054389（cat-account-cli-migration-candidate.zip），ZIP SHA256 bafae9b2973df038ce434c4599c3915f2ab96a5e76df175174d027dbe1862fc7 與 Actions metadata 相符。ZIP 正好三個 CLI 產生的 SQL，無金鑰或客戶資料；各檔 Git blob SHA1 與 147a30d5f7f7bec41696ec4f3c01fd8908262c5d review SQL 一致，CI 也逐一做內容比對並於真隔離 stack 安裝。順序與 SHA256：
- 20261210131836_cat_account.sql（41340 bytes）2512bc464326377bbe1ac57c888bb90a37fd0766334c15b8b415ad54cd63611f；blob d69233c5a708b0e163c9eec1c28efcc36803d044。
- 20261210131842_cat_account_private.sql（8592 bytes）697d1c018020895f8a8b1856d4bebdcd6872f6fcf414d41347310a708cd07；blob 7c3a408e5703c4464e2b9d0dd359afc4a5b0ba67。
- 20261210131843_cat_account_member.sql（25696 bytes）9b4b6bcf7f6a42297675552d26f3fb24d3752ae1b7e3641ddfb4aa7b8ea752a0；blob 419e08222bc51e47766ba04e38bfe2070e0a13af。
Vercel 依 project/team/commit 唯讀查到 exact candidate 自動 Preview dpl_Ar9Zr4RGdyCbGLdBYkqWKhcVnXck READY, target preview, https://catstudio-3r0tqw5a0-masons-projects-1db534c5.vercel.app，commit 147a30d；不採用移動 branch alias 作為最終驗收。db201b8 文件版亦自動 Preview READY，但不移轉 CI 到新 SHA。既有 project SSO protection 設定先前已查 all_except_custom_domains；未實測本次 Preview HTTP protection、未驗證實際 function region/secret continuity。連接器 web_fetch 可能建立可繞過驗證的臨時 share link，未呼叫、不降低保護；不主動部署。正式主分支仍 be20399c2d2867057a10d7f0da538a3f3eae0295，B PR23 ff0e84893713756be9e4a893cb1532b808289206，ACC PR24 draft/unmerged。尚無正式 migration/SMTP/signup/flag/費用/合併授權或操作。
下一關須核准受控環境驗收準備（非發布核准）：先完成實際 DB/私有 Storage 最低備份與最新唯讀 preflight、確認既有 Preview 綁定 DB/管理密鑰延續及不公開、不增費、owner/staff/全域 Auth 影響；查明可用 SMTP、redirect、限流及商業方案。確認各條件後才另依明確授權安裝固定三份 migrations，維持新 intake/public/publish OFF、設定受保護 Preview 專用 canonical origin，驗證現行 schema 與 owner/guest/member 全角色／HTTP／真信箱；無適當安全入口或免費可用 SMTP、備份或合規則 BLOCKED，不擅自調整全域 Auth、正式 flags、付費方案或繞過保護。原 §5.1 一次 Owner 操作包僅在真正可用測試入口確認後交付；此次不要求在舊正式站重複測試。最後依 T01–T15 及 assessReleaseB 十項門檻與 Owner 明確發布決策，default-off 合併/staged 驗收後另核准啟用，之後停止 ACC 擴張。

# 永久交接基準 — HANDOVER-01 Rev.1

## SCOPE-B-01｜Owner 核准 B：輕量創作平台／範圍鎖定（2026-12-09，最高優先現行決策）
使用者明確指示：「採用B方案，並且確保不再額外增加其他多餘的任務，當前被暫置的任務都維持暫置，不能再額外插入進來，除非我同意。」
- 執行白名單：先將已立項 CAT GALLERY 收斂為純設計輕量藝廊；保留免登入創作、既有收藏／PNG／JSON／人工訂製、既有工作室及官方19款。藝廊僅保留明確投稿同意、作品名/選填故事與匿名或暱稱、私有原始設計、單張靜態設計圖、owner 人工核對審核及獨立發布、列表/詳情/分享、管理與撤回。沿用現有功能，避免重構。
- GAL-07c-3b/3c 自動渲染 Docker/scheduler/常駐主機改為 HOLD；複作、超過一般 inline 容量的大型投稿、完整跨專案災難復原演練改為 HOLD（保留基本備份/可復原性核對及已完成局部復原證據）。相關功能旗標保持 OFF，不承諾已支持大檔。保留所有程式、SQL、歷史、CI 證據及資料；不刪或降級安全機制。
- 其他已暫置的全部維持 HOLD，包括 V23-02c/3D、V5.7/COM-01～06、V5.6/STUDIO PRODUCTION、C07/V2.7、V2.6、V2.8、V2.9、V5.8、進階材質配件、歷史分支清理。先前提議 GAL-09/10/11、LAB-JOURNAL、個人色票、花紋變形或其他新功能不因選擇 B 自動立項；如原本暫置仍暫置，不將「優先改善繪圖」解讀成授權全部 UX 新功能。B 完成後只優先處理已授權且有實際證據的既有繪圖操作問題；新功能、範圍擴張、HOLD 恢復須 owner 明確同意。未經批准不得新增中間里程碑、額外工具、套件、重構、付費主機或自動化工作。
- 保留 Cozy Craft 唯一顧客外觀、2D、固定底材 #E9D9C8、已批准 NPR 自然/純色與珍珠開關、不擅改顧客筆畫或顏色、不恢復 AI、3D、公開實體照片或交易。
- 以下歷史計畫仍保留查閱；如與 SCOPE-B-01 衝突，以本節為準。不得把歷史待辦、CI 的已暫置模組紅燈或新建議自動排入現行工作。保留失敗證據，不把 HOLD 說成 PASS；現行啟用路徑的安全與回歸仍必須通過。任何真正阻礙現行範圍的新增工作先說明影響，超出白名單需取得同意，不自行插入。

### B 方案唯一現行順序（沿用原 GAL 任務編號，不另立新專案）
1. GAL-07c-3（B 簡化）：先核對既有 API、Studio 預覽與客戶端圖檔輸出，採顧客端產圖＋owner 以可信工作室端原始設計獨立預覽人工比對的最小方案。只有已核驗身份的 active owner 能批准，圖片需由 server 驗證 raster bytes/尺寸/大小、重新編碼為 WebP 去 metadata，私有儲存並 read-back/hash。人工核對結果必須與指定 immutable design/revision、render settings、media hash 和 owner 操作綁定；核對與明確發布分離，版本變更/撤回/錯配/無有效核驗即拒絕。區分人工核對與自動 renderer proof，不冒稱自動一致性，不假造原 worker 的 pin/proof，不直接繞過原核驗 RPC。只做必要相容變更；若必須追加 schema migration，先檢查既有結構與備份並另取得安裝批准。無獨立自動渲染主機、Docker 修復、排程或額外付費服務。
2. GAL-07c-4（B 簡化）：使用既有 owner 授權 Cat-studio 雲端開發 DB（不恢復舊 Preview），先在隔離 CI 檢查核心權限/媒體/負向及 rollback，再以受控合成資料做實際 HTTP/Storage 核心旅程；公開前基本備份及復原可用性、憑證、最小權限、速率、內容審核與撤回必須確認；僅小規模，不開 large/remix。無公開測試作品或真實顧客資料，未核准不改正式 flags。
3. GAL-07d + GAL-08（B 集中驗收／發布）：一次集中手機 iOS Safari/Android Chrome 及電腦驗收，範圍僅 B 及既有核心；測試投稿→人工核對→審核→明確發布→瀏覽→撤回、失敗與權限保護。必要 consent/retention/容量與停止機制、基本備份、現行 CI 全通過；明確 owner 最終發布批准後才逐步啟用；緊急停公開/投稿仍保留安全撤回。已 HOLD 的功能不列為 B 開放條件，也不宣稱其已通過。完成 B 後停止自動擴張；繪圖既有問題依使用者授權處理，未授權新任務不開始。

### 截止 2026-12-09 的保留基準
- 本次文件批基於實查 main f23dd25192a2a4b916ad66da70bdee84f6dbd2e3，既有產品24/24及七套CI通過（48199128953 等）。三次容器候選的失敗證據保留於 feature/cat-gallery e4cf2a963d5ad574677f664cb7930aa9d4f697e4；最近 48217457974 / job148008870395 失敗：OS隔離及 user namespace probe PASS，standalone/full Chromium launch_sandbox FAIL；其他五套CI SUCCESS。不可推定已找到根因，不合併此三個未驗收 commit，舊分支凍結，不刪除、不重置、不繼續其 Docker 修復。後續 B 實作從最新穩定 main 另行取最小候選，不搬入未通過的容器候選。不得更改舊測試讓其顯示綠燈。
- 真實 DB 已安裝 gallery_schema_v1（20261209003151），8表、27 RPC、12/12 catalog、rollback 合成流程 PASS；既有 Studio 20表保留。此前回滾後 Gallery 作品/版本/事件/佇列/證明/圖片均為零；本輪未重新查 DB、不宣稱新狀態。不重裝、不刪 schema、不改現有資料、金鑰、環境、開關或部署。原有雲端開發授權不等同公開發布批准。
- 這次只更新永久規範、決策、計畫、驗收、架構及交接紀錄；B 尚未實作、未發布。舊路線的完整自動渲染閘門不適用於未啟用的自動 worker，但人工路線必須經重新設計與驗證，不能以文件決策或改旗標代替。

2026-12-07（台灣）｜文件基準；7/7 合併後觸發 CI 已通過（含重跑），全站未觸發套件另驗。
- Repo KL-4ndroid/cat_studio；main 實查 1631baed0a32f1b5cf489ec17797f01e63dd59f5；tree 3a8bdc257d42fb2977f6c922781fbe77e8e4551c。PR #19 COLOR-FINAL 已 merged，head d1b9b65830e240a716cd335e262a4f4fe100698b，2026-12-07 10:37 台灣時間合併。正式 URL https://catstudio-ivory.vercel.app/（交接提供；本輪未核對部署 SHA/正式實機）。
- 合併後 push 7 套完整 job logs 已讀：catalog 47736860205 / 146358813568 SUCCESS；cloud API 47736860155 / 146358813832 SUCCESS；COLOR 47736860192 / 146358813623 SUCCESS（6 組 owner 色差/19款/製作快照 390/1280）；display photo 47736860206 / 146358813647 SUCCESS（320/390/1280）；calibration 47736860138 / 146358813889 SUCCESS；disposable Supabase 47736860148 / 146358814036 SUCCESS；STUDIO physical candidate 47736860107 / 146358813553 FAILURE。
- 失敗：tests/studio-physical-quick-browser.mjs:26:385，owner 登入後等待 #physicalList button 數為 19，30 秒逾時；在此之前三尺寸 quick swatch、照片、校正、owner/staff 入口 PASS。後續 boundaries/session/correspondence 未執行，不能聲稱通過。初步根因待查，不能歸因 Vercel。同 SHA attempt 2 已 SUCCESS，job 146368169881 完整 logs 已讀，19-card owner flow、boundary/session/photo correspondence 全 PASS；首次逾時原因未確認，保留間歇性風險。
- Supabase：Cat-studio 正式 bbcnzswbsjbssdtjjitt（20 migration 紀錄，最後 20261206053009 studio_v152_display_source_publish_guard）；cat-studio-preview avciiiwqvgzmxeeohvkm（17 紀錄，最後 20261206012305 同名）。均 ACTIVE_HEALTHY；兩者 20 張 public.studio_* 表 RLS=true；studio-physical-private public=false。preview 未在 migration ledger 列出 v50/v501/photos/service grants（基礎表存在），不表示缺少 SQL 或已完整同構；須比較 grants/schema，不補跑舊 migration。未讀個別顧客資料、未改 DB。
- Repo 結構：index.html、studio.html、api/studio.js、cat-* JS/MJS、supabase/ SQL、tests/、.github/workflows/、assets/、inspiration-assets/。本輪 root 8 份永久文件候選，沿用原詳細文件；runtime/flags/SQL 不改。
- 下一批 HANDOVER-02 / COM-01 前置：檢查首次間歇性逾時，補齊未觸發的顧客/視覺/效能等全站回歸與 schema parity；必要時最小修復且保留斷言。此次文件-only diff 8 檔、所有相對 Markdown 連結已核對，原 runtime 完全相同。真機 iOS/Android、正式部署 SHA、QDM 商店方案及測試權限尚待確認。
- 交接文件的 commit 由 git log 取得；不要在同一 commit 自填自身 hash。新對話必須重新核對遠端。

## HANDOVER-02 候選（2026-12-07）
- 重新實查 main 1631baed、PR #20 head 85f2f4e、可合併無衝突。正式與 preview 唯讀 catalog fingerprint：154/154 一致（20 tables × 欄位、約束、索引、RLS、table grants、column grants，32 RPC 定義/owner/有效 EXECUTE，1 studio storage policy，1 bucket 設定）；不是資料內容或全 DB parity。未寫 DB。
- 可能的間歇性根因：studio.html 的全域 run busy guard 在登入初始 production load 期間會忽略已顯示的導航點擊。候選讓 nav 在 run 持鎖時 disabled + aria-busy，finally 恢復；保留既有 guard、資料、角色控制。測試刻意 hold orders fixture、確認鎖定與釋放後 19 cards；未修改 timeout/既有斷言。
- 新 handover-regression.yml 以 reusable workflow_call 串 23 套原有隔離測試（cross-engine 2 jobs），不複製測試；原本 push/manual 觸發、jobs 不變。三套 hosted smoke 屬部署驗收分開處理。CI 尚待實際結果，不將觸發視作通過。正式交易仍 HOLD。

## HANDOVER-FINAL 回歸修復（2026-12-07）
- main 1631baed 不變；PR #20 候選 96eae7ed。full isolated CI 47746371227 同 SHA 24 jobs：22 success、2 failure，已讀全部24份 job logs。新增登入導覽延遲測試及19-card全旅程 PASS（146388990116）；release gate、Chromium/WebKit NPR/UX 及 48 筆壓測均 PASS；COLOR 17 unit + 6 browser、API 35 unit、visual V2.2 50+25 與 presentation 75 PASS。
- UIUX-01 146388989596：9/9 在 3D 隱藏按鈕逾時，舊 fixture mode=true 使用無參數根入口；現行根入口有意採 MVP 2D。修正 fixture 明確使用 ?ui=legacy&preview=visual-v24，新增非 MVP 斷言，原 9 尺寸、3D/耳針/耳夾、資料與下載流程斷言不變，公開入口仍由 release/MVP tests 保護。
- disposable stack 146388989974：本機 supabase start 失敗，未進入 schema / E2E；原 log 清除，無法確認精確原因。保留 pin CLI v2.79.0/checksum、localhost 安全閘門、全部 schema/tests；新增最多兩次 local start、失敗分類（不印 CLI raw log 或密鑰）、容器狀態診斷、清理後重試，第二次失敗仍 fail closed。未修改正式/preview DB。
- 更新 aggregate 在交接分支 tests/** 變更時觸發，保留23套。修正 commit CI 尚待，PR #20 不合併。無顧客 runtime / 顏料 / SQL / QDM / 正式部署設定修改。

## HANDOVER-FINAL-02 驗收封存（2026-12-07）
候選 a7582bcf9f901ba63654fcd2165daa2cd870d257，完整隔離 CI #47750974304 attempt 1：24/24 success，0 fail/skip；24份完整 job logs 已取回核對。UIUX-01 146403475395 9/9；UIUX-02 146403475299 9/9；disposable Supabase 146403475408 首次啟動即成功，完整 Auth/REST/Storage、原始檔、19作品、歷史、CAS、palette 與 PHOTO-06/CAL-PHOTO PASS；STUDIO 146403475401 延遲登入導航及 19 cards PASS；MVP Chromium 146403475292 / WebKit 146403475162 自然/純色、48 strokes、下載、行動觸控模擬 PASS；release gate 146403475378 PASS；performance 146403475465 12 samples PASS；COLOR 146403475329 17 unit + 6 browser PASS；visual V2.2 146403474898 50+25 technical rows、75 presentation PASS；SQL 146403475435、API 146403475720 35 unit PASS。初次 local startup 精確原因未知；新重試分支本輪未觸發，不宣稱已驗其故障路徑。三套 hosted smoke、正式部署 SHA、實機與人工材質審查尚未驗；歷史 3D technical pass 不表示公開 3D 上線。
PR #20 準備合併：封存 commit 僅變更四份 Markdown，不改已驗收 runtime/tests/workflows/SQL/assets；合併後以 GitHub PR merged SHA、main tree 與 CI 核對為準。COM-01 是下一批；正式交易與 DB 寫入仍 HOLD。不得以本文件預先宣稱 merge 或 deploy 完成。

## PRE-COMMERCE 清理查核（2026-12-07）
PR #20 已於 2026-12-07 13:46 台灣時間合併；main 6c1885df8670ad0338effdff044d13985de1f659，tree e5d8f7f53611434d0e436a1d6f0beefced1ea34a 與封存 head 52df10c 完全一致。合併後 23/23 workflows、24/24 jobs SUCCESS；全部 24 份完整 job logs 已取回核對。Chromium job 的 WebKit-only 安裝步驟為預期 skip，非測試跳過。主 CI 仍保留 hosted smoke/實機未驗的限制。
目前開放 PR 0；19 個非 main 分支均已逐一 compare：ahead_by=0 且 merge base 等於分支 head，所有 commit 已存在 main；PR #5/#6/#10/#11/#12 雖為 closed-unmerged，對應分支 tip 也已是 main 祖先。下面為刪除候選，並非已刪除；目前 GitHub connector 不提供 DELETE refs，不能假稱清理完成。執行實際刪除前重新確認 tip、main ancestry、開放 PR 及保護規則，不 force/reset，不刪歷史或資料。COM-01 暫停至分支實際清理完畢或使用者明確同意保留。
| 分支 | 查核時 tip | main 之外 commit 數 |
|---|---|---:|
| `feature/cat-lab-v45` | `fbc739a4b5868c20b773bb50f4eee753c7b9b583` | 0 |
| `feature/catlab-share-production-check` | `e926e1058e2403d3013ca8534c3885a53f4f5447` | 0 |
| `feature/cloud-v50` | `ae204660b968b7b04c442c94df79af30da01558b` | 0 |
| `feature/color-final` | `d1b9b65830e240a716cd335e262a4f4fe100698b` | 0 |
| `feature/handover-01` | `52df10c639e998cc19c2665fd9a87b27d5d6dec1` | 0 |
| `feature/mobile-canvas-v46` | `b69915f5732fa7af135d80f3413c98bb4b5ab05b` | 0 |
| `feature/mobile-canvas-v53` | `43bc667a3152d6050443ca1aab9f78a0fcc5a19f` | 0 |
| `feature/mobile-ux-v462` | `f7a6941563607c48136debcf45819ea7e0204341` | 0 |
| `feature/npr-final` | `3641da2df06c141f58e79e53dfbbae584ede1ef4` | 0 |
| `feature/pair-preview-v55` | `3ae85976ccba7c28f7e8381c0acb8fbf72e4d19e` | 0 |
| `feature/photo-presets-v54` | `68f56b2a9b0f0831be0b2d1130c1b443218b7e77` | 0 |
| `feature/release-final-entry` | `dc291e2f149aaa85cc450d02ca3b8f9cc3424ad2` | 0 |
| `feature/render-v2` | `2f174cb488f66e4699e13c3f40bf28fdc5deed08` | 0 |
| `feature/studio-504-photo-composition` | `899d80539df12935b9825f280889efea59e17466` | 0 |
| `feature/studio-manager-v44` | `e527d1fe07612847afe0355c7148c7d52e0d1b7a` | 0 |
| `feature/studio-v47` | `feb390531d0fc7aed6f5893fee26603e420d305b` | 0 |
| `feature/ux-final` | `1c42ae9b246914abcb0008726c93aec1f4e91057` | 0 |
| `feature/3d-product-preview` | `b0fc9b6b916d79b42ec4802ec081336c1956bf9e` | 0 |
| `fix/3d-16k-gold-hardware` | `79c471627e8dd5804b46eded1990fb9fc5704380` | 0 |

保留 main、全部 Git 歷史、PR、測試紀錄、素材、正式/測試資料庫及設定。不刪部署或 artifact。

## GAL-00｜CAT GALLERY 立項
2026-12-07；核對 main f4603092e153022f1befbe25d2c5f303ed983d3d、0 open PR、20分支（19 歷史分支仍在）。使用者批准作品藝廊構想及計畫，其他未完成工作 HOLD。新增 GALLERY_PLAN.md Rev.1：免購買/免會員、故事、公開 opt-in、審核、同作品後補照片、管理權/撤回/授權及獨立交易邊界。GAL-01 下一批，先確認遠端及詳細資料契約；未啟用 flags/DB，未清理舊 refs。前一階段完整回歸證據仍為 6c1885d，純文件不另宣稱新 CI。

## GAL-01 候選（2026-12-07）
已核對實際 V4 120 ops/ear、8192 points/op、100 palette、64MB import 與舊 API 950KB；新增獨立 cat-gallery-contract.mjs、tests/gallery-contract.test.mjs、gallery-contract.yml、docs/GALLERY_CONTRACT_V1.md。採 V4 原樣快照、獨立 metadata/render/consent、work-scoped HMAC 管理碼、CAS 與公開投影純函式。大型上傳/可信重現圖片與 DB/Auth/Storage 尚未實作；禁止用純函式測試宣稱端對端完成。候選 feature/cat-gallery，CI 待核對。其他 HOLD、正式資料未改。

## GAL-01 純契約驗收紀錄
GAL-01 候選 699b3dc1f0ee0a15aeca72a826bc2d633a0b379f，CI #47773050096 / job 146473741372 SUCCESS，完整 job log 已取回核對：15 tests、15 pass、0 fail/cancelled/skipped/todo。PR #21 draft，mergeable=true，base ad22108dd1c3a3153c60d4440e6254d4ba20efdf。純契約層驗收完成；無 API/DB/UI、正式 flags、真實媒體核對或大型 upload 驗收，不將 oracle 當實際 Auth/RLS/Storage。原 24 jobs 待整合前重跑，保留 Draft。
下一批 GAL-02：隔離 additive schema、服務端授權/冪等與 CAS、媒體驗證及投影、預設 OFF；不改正式資料庫，不恢復其他 HOLD 工作。

## GAL-02a 候選（2026-12-07）
新增 gallery_schema_v1.sql 候選（五張獨立 RLS 表、私有 gallery bucket、四個 service-only security invoker RPC）、同 request 冪等/管理 hash/CAS/審核與發布分離、獨立撤回與 rate gate；只有 verified media proof + 存在私有物件才能發布。新增 isolated local-stack 真實 Auth/REST/Storage 測試，CLI pin v2.79.0，CI 生成 disposable migration，不安裝 hosted。測試 proof 是合成 fixture，不代表實際 renderer correspondence。GAL-02a 待 CI，GAL-02b API/真實 media verifier/大型上傳/旗標尚未實作；無正式 DB 或 runtime 改動。參見 docs/GALLERY_DB_V1.md。

## GAL-02b-1｜API 候選
GAL-02a 71b9326 CI 47782525231/job146504688906 SUCCESS，5/5 groups（完整 logs 已讀），契約 CI 47782525303/job146504688821 15/15。新增 api/gallery.js / cat-gallery-api.mjs：分離 server flags default OFF、固定同源 JSON POST、guest HMAC、owner Auth + RPC membership、inline submit/revise/manage-read/withdraw/revoke、detail/current media hash read，公開 publish 仍無 HTTP handler；只讀公開媒體再次檢查當前版本。新增 service-only manage_read/public_media RPC；修訂每日20及試用總量1000候選上限。隔離 CI 擴充實際 handler 測試，合成 proof 僅 fixture；大型 staged upload、可信 renderer proof、完整 list、媒體上傳/照片與正式配置尚未實作，GAL-02 未完成。正式 main/DB/flags 不動。

## GAL-02b-2｜純設計藝廊決策與候選驗收（2026-12-07）
使用者批准取消藝廊實體照片、製作中／訂單展示、照片及製作狀態授權，改為私有 V4 JSON＋單張雙耳 WebP＋故事。此決策優先於上述歷史規格，官方19款實照、校色與製作資料不變。候選 189be871d7b08c31267285becdaa18bab6318510 修復前一輪 CI 47784291192 SQL delimiter 失敗，移除 gallery-only photo/stage 欄位與 API，新增 WebP encoder（1024×512 quality90，僅驗 raster bytes）、同作品相同 designHash+render 的核驗證據重用、版本與撤回圖片保護。CI 47815385191/job146616136573 完整 log 19/19 PASS、0 fail/skipped；隔離 CI 47815385212 尚待確認。大型 JSON staging、可信 renderer correspondence、19款實際視覺與列表效能仍待驗收；不開 publish route，不啟用正式 flags/DB，PR21 draft，main 不動。GAL-06 改為 WebP 重用、品質及效能驗收；其他 HOLD 不變。

## GAL-02b-3｜大型 JSON 安全傳輸候選
上一批 189be87 CI 47815385212/job146616137026 完整 log SUCCESS、7/7 groups；19/19 contract CI 47815385191 已確認。新增 private gallery_stages/gallery_stage_chunks 與 service-only invoker RPC，512000 bytes/chunk、950001–64065536 bytes raw submission、SHA256 per chunk/full, 24h TTL、每來源3次/day、128131072 bytes pending reservation cap；大檔旗標 GALLERY_LARGE_UPLOAD_ENABLED default OFF。只清除臨時未完成/已提交 chunk bytes，不刪正式作品；完整 V4 驗證、原 request/credential/CAS 交易式提交、重送同 receipt。新增真實 loopback >950KB V4 測試、負向與 unit bounds；64MB 極限/hosted request/DB memory/timeout 尚未驗證，不能宣稱正式支援；實際可信預渲染 proof 尚未實作，publish route 保持關閉。純設計 WebP、官方19圖鑑與所有 HOLD 不變。新 CI 待核對。
## GAL-02b-4a｜原始渲染器可信重現候選
81d6a82 上輪 CI 47816872996/job146621169362 SUCCESS，完整 log 8/8 groups；47816872956/job146621169725 20/20。已盤點 index.html NPR Canvas、paintCatDisplay/designArtwork/shareDesignArtwork，calibration renderer 不等同顧客 NPR。新增 cat-gallery-render-bridge.js + cat-gallery-render-runner.mjs 與 gallery-render.yml；只由 pinned local checkout 注入 closure，沒有改 index.html、公開路由或顧客 UI；隔離瀏覽器使用實際原始渲染器，JSON 先完整驗證，temporarily bind palette/geometry/state/display and restore finally，不接受任意 SVG 或 URL。19 個官方原始 2D recipe（不是現行雲端校正版或實拍）× Chromium/WebKit，單張 1024×512 WebP、像素差/透明度/非空/鼻子、同 engine 可重現、雙耳、NPR/flat/pearls、原稿/localStorage 不變。CI 待驗證；本批不是正式可信服務部署、未新增 proof writer、publish API 仍禁用。後續 GAL-02b-4b 要將已驗的固定 renderer 版本與 server-side owner verification、private WebP 寫入及 CAS proof transaction 綁定；實際 64MB/hosted limits、19款目視、真機留待驗收。其他 HOLD、正式資料不動。

## GAL-02b-4b｜可信 worker 與發布候選
6f746ee CI 47818055214 Chromium job146625171868 / WebKit job146625171277 SUCCESS，各19/19 + deterministic/asymmetric/NPR/pearls/原稿；WebP 11586–16110 bytes、MAE .8411–.9597；隔離 CI 47818054884/job146625169862 8/8 PASS，完整 logs 已核對。新增 cat-gallery-render-core.mjs（原已測渲染 primitive 抽出）、cat-gallery-render-worker.mjs（server-only orchestrator）、service-only render_input/render_commit/publish_verified RPC、proof renderer_sha，owner 審核後才讀取 snapshot，CAS/原始 hash/私有 WebP bytes read-back、pin 符合才可獨立 owner publish；新增 GALLERY_PUBLISH_ENABLED default OFF 與 GALLERY_RENDERER_SHA。無公開 proof upload API、無正式 worker service 或 secrets。隔離 CI 以真實 original renderer + Supabase Storage/Auth/RPC/HTTP 驗證候選；實際部署可信 worker 的完整 checkout/asset/engine pin、執行資源限制、job lease/retry/orphan cleanup、owner 操作、目視與 hosted/64MB 邊界仍是發布閘門。不能以 CI fixture proof 取代正式核驗，正式 DB/main/flags 不動。CI 待核對。

GAL-02b-4b 候選複核：9baf9ca SQL JS replacement 的 `$'` 展開 suffix，重複 11 個舊 RPC。重新從已驗收 6f746ee SQL 使用 callback replacement 建構，確認 14 個唯一 RPC / 28 delimiters / 單一 begin/commit；新增回歸，並使真實 worker 測試使用官方原始花色（避免空白未上色自然紋理斷言）。前一候選不可合併，最新 CI 另核對。

## GAL-03a｜顧客分享入口、公開同意與傳輸候選
GAL-02 最終 cdea378：contract CI 47826273801/job146653313921 21/21；local CI 47826274075/job146653314287 9/9 groups，actual original renderer→private WebP→proof→owner pinned publication→withdraw PASS；render CI 47826064531/jobs146652588126/146652588508 各19/19及額外測試 PASS，完整 logs 已核對。GAL-02 隔離核心通過，正式 worker/資源/64MB/hosted/真機仍是 release gate。GAL-03a 僅 MVP 完成頁新增隱藏 section + caps gate、故事/匿名/公開同意及複作預設 off、capture without syncPair、備份管理碼確認後才送、in-memory immutable request/credential、inline/staged 自動分流、同頁續傳/重送/狀態與回饋、保留原收藏與下載。未完成跨重載 resume、作品查詢/撤回/修訂管理入口（GAL-03b）、真正 public feed/owner studio/正式部署；不把 browser mock 當 hosted/真 DB E2E。新增 unit transport 和雙引擎 mock browser 測試，CI 待確認。無實體照片、正式 main/DB/flags 不動，其他 HOLD。

## GAL-03b-1｜私人管理碼查詢、撤回及故事修訂候選
GAL-03a c88fa0f 完整 log：contract 47861931350/job146778026024 25/25；share 47861931445/jobs146778026544,146778027147 雙引擎 PASS；local 47861931372/job146778026582 9/9；render 47861931343/jobs146778027476,146778027614 各19/19＋額外；calibration 47861931347/job146778026771 SUCCESS。新增獨立 gallery-manage.html、管理碼記憶體-only、重新查詢、狀態/故事、撤回/複作撤回確認、重新審核與重試；入口 finish/collection 且 management flag 獨立 intake，關閉投稿仍可撤回。POST revise-story 只接文字與明確 consent、service-only metadata_input 取既有 immutable V4/render、credential/CAS/request replay，無 client raw design upload、同 work/pin 重用 WebP。新版不覆寫舊公開版本，撤回立即阻擋公開。新增真實 DB metadata/replay/cross-auth/reuse/withdraw 和雙引擎 mock browser 管理驗收；CI 待查。跨重載未完成投稿的原始資料復原與管理碼 rotation 另列 GAL-03b-2；管理已提交作品跨裝置不等同未提交續傳。未改正式 DB/flags/main，其他 HOLD，正式 worker/真機/hosted 仍 release gate。Supabase Data API grant/RLS 官方文件 2026-11-19 核對；changelog.md 本輪不可讀，沿用既有 pin 與 service-role 方案，2027 legacy key 遷移列發布前風險，不修改正式金鑰。

## GAL-03b-2｜安全恢復與管理碼更新候選（2026-12-08）
2e5c617 階段驗收：contract 47869182389/job146803647089 26/26，browser 47869182293/jobs146803647016,146803647531 SUCCESS，local 47869044300/job146803146920 10/10 groups，renderer 47868911555 雙引擎各19/19，calibration 47868911545 SUCCESS，完整日誌核對。6062d08 新增 .catgallery 手動下載備份（原始投稿 bytes、publicId、SHA256，不含 token）與獨立恢復頁：校驗檔案、ID、雜湊、再次明確同意後重送同 request，未完成投稿跨重載須先保存備份及管理碼，不自動存憑證或設計於 browser storage；hash 只驗完整性，不代表身份。e082d0d 新增 service-only rotation RPC/CAS/event、舊碼＋新高熵碼先備份、lost receipt replay 需新碼；撤銷舊碼含 stage read/write/receipt，已公開作品不變，暫停投稿仍可更新及撤回。新增 old stage credential deny 真實回歸；新 CI 待確認。過期暫存、未備份原稿或輪替前未提交修訂不能保證恢復；無舊碼不可自助找回管理權。正式 main/DB/flags 不動，正式 worker/64MB/hosted/真機為 release gate，其他 HOLD；GAL-03 最終驗收後接 GAL-04。

## GAL-04a｜STUDIO owner-only 故事藝廊清單候選
GAL-03b-2 最終 73ac0d8：contract 47870897498/job146809747162 27/27；local 47870897453/job146809746907 12/12 groups，old stage credential deny、rotation replay、private artwork unchanged；browser 47870693373/jobs146809014143,146809013556 PASS 各3組，完整日誌已核對。GAL-03 隔離階段完成；hosted/真機/極限資料量仍 release gate。32cbb0e 加入 service-only owner_list/owner_detail RPC、active owner DB 檢查、20筆清單/offset、20版文字歷史/40事件、CAS detail、無 raw V4/management hash；既有 studio.html 新增 gallery view 和原 sessionEpoch/token/run/nav/logout 整合，不另登入。04a read-only，不開審核/發布/精選按鈕；04b 須先建立受控設計預覽、審核及發布 readiness/操作；history 超限顯示/完整歷史分頁待後續。DB/UI 候選 CI 待核對，未改正式 DB/flags/main，其他 HOLD。

## GAL-04b｜私人設計預覽與審核發布候選（2026-12-08）
GAL-04a ccb7a47：contract CI 47880061824/job146842061077 27/27、local 47880061858/job146842061791 13/13 groups、Studio 47880061839/job146842061055 SUCCESS，完整 logs 已查。3c023ab 加入 service-only gallery_preview_requests、owner_preview/review_verified RPC、原可信 render worker 可依 active owner 明確預覽請求在 approve 前取 immutable V4 並寫 private WebP proof；同作品相同 design/render/pin 可重用；owner-preview-image 驗 hash/RIFF/current CAS/role，POST no-store 不公開 key；approve 需 ready proof，publish 仍獨立 approved CAS + pinned proof，feature owner-only。舊候選 approve route 在配置 renderer SHA 時拒絕（無 pin 的舊隔離 fixture 仍保留；正式啟用前應移除 legacy approve 路徑）。1879c47 Studio 既有登入內 preview request/status/image Blob URL 清理、確認對話、approve/reject/publish/hide/feature、失敗重新整理；實際服務 job scheduler/lease/worker deployment、pin 全環境、queue cleanup、完整歷史分頁仍待完成。新增 DB pre-review/未批准禁止 publish/角色/精選 CAS、browser mock ready preview、取消審核、明確發布測試。CI 待確認；正式 main/DB/flags 不動，其他 HOLD。下一批優先補完 worker job execution/retry/queue 與歷史分頁，再進 GAL-05。

## GAL-04c｜有界渲染任務與租約候選（2026-12-08）
GAL-04b b0805a7：CI 47883538600/job146854379583 14/14 groups、47883538601/job146854379185 STUDIO SUCCESS、47883290268/job146853501792 27/27，完整日誌已核對。249b9a0 增加 preview queue state/attempts/renderer pin/lease/backoff，service-only claim（SKIP LOCKED，最新 seq/版號、未撤回、active owner、未拒絕）、complete（work→queue lock、有效 lease/時間、原 proof commit 交易原子完成）、fail（30×attempt 秒退避，3次上限）；processGalleryPreview 每次領取一件，使用既有可信原始 renderer adapter，失敗僅回固定狀態，不記錄顧客資料；owner UI 顯示 running/failed，明確重試。移除舊 HTTP approve/reject bypass，即使 pin 未配置也不可繞過 owner-review；原隔離 synthetic proof fixture 改 service-only transition，保留原權限測試並補未核驗拒絕。CI 真實 queue claim、lease 過期、退避、原始渲染、3次上限、撤回跳過；以隔離 SQL 時鐘欄位模擬逾時，不等待3分鐘。正式 scheduler/hosted process adapter、hard process timeout、immutable full asset/browser fingerprint、資源限制、孤立圖片回收及 pin 變更/歷史 proof 保留政策仍為 release gate，無正式部署。舊 service-only render_commit 為內部可信 primitive，queue worker 使用 fenced complete；禁止將 service role 提供客戶端。GAL-04d 完整歷史分頁後再 GAL-05。CI 待確認，main/正式 DB/flags 不動，其他 HOLD。

## GAL-04d｜完整版本及操作歷史候選（2026-12-08）
GAL-04c 249b9a0：contract 47887814404/job146869566007 27/27、local 47887814463/job146869566854 15/15 groups（含租約獨占、backoff、expired fencing、原始 renderer）、Studio 47887814305/job146869568377 SUCCESS。56e7fc2 contract 47888076502/job146870505559 27/27，local 47888076516/job146870505901 FAILURE before schema/tests，兩次 startup diagnostic port_conflict；三次 retry cap、legacy HTTP route removal 等最後追加未完成驗收，不視作 PASS。本輪 4199290 新增 service-only owner_history RPC/API：active owner + selected work seq CAS，exclusive integer keyset before，revisions 20/page、events 40/page、白名單文字投影、不回 raw design、credential、actor、storage key；Studio 保留 first page 並可逐頁載入更早紀錄，嚴格驗證排序/游標、session/view/generation 防舊回應，stale/unauthorized 清除 detail，離開/登出清除所有資料。新增 isolated fixture 23 revisions/52 events、最舊頁/權限/錯誤游標/舊 seq，browser mock 對應完整歷史與 reset；測試等待原 nav busy 結束。CI 待查，正式 worker execution/scheduler/hosted/資源限制/64MB/孤立 media cleanup 等 release gate 不變。未變更正式 main/DB/flags，其他 HOLD。已核對 Supabase Data API securing-your-api 的 grants/RLS 原則，changelog.md 此輪不可讀；不升級 CLI。下一步：核對本輪 CI，若成功 GAL-04 隔離驗收完成，接 GAL-05 public feed/gallery UI。

## GAL-05a｜公開藝廊列表、詳情及入口候選（2026-12-08）
GAL-04 最終 cba5600：contract 47889457919/job146875403964 27/27；local 47889457912/job146875404154 17/17 groups，另 47889277637/job146874767029 SUCCESS；Studio 47889457842/job146875403683 SUCCESS，完整 logs 已核對。此前 port_conflict 已通過完整重驗，不省略三次重試上限/完整歷史；GAL-04 隔離驗收完成，worker 正式部署仍 HOLD。b20ef70 新增 gallery_public_list service-only RPC、GET list public flag、12/page、精確 timestamp+UUID keyset、all/featured；沿用 existing public_detail whitelist（列表除 story），拒絕無 proof/未 approve/未發布與撤回，no-store、direct anon RPC deny。CI 47890970784/job146880796308 SUCCESS 18/18 groups，25件已發布＋3件無效 synthetic fixtures，重複時間戳、分頁、精選、撤回、安全，contract 47890970850/job146880796786 27/27。bed852f 新增 gallery.html、cat-gallery-public.css/mjs、公開詳情/分享 URL、手機2欄桌面3欄、lazy WebP、固定 aspect ratio、空/錯誤/關閉旗標、literal text/no raw JSON，隱藏→重新驗證；既有 footer/完成/收藏入口依 publicRead 顯示，另開頁避免中斷創作。新增 Chromium/WebKit 320/375/390/430/768/1280 viewport mock 測試及 25作品/分頁/精選/撤回/安全，補真 WebP decode、缺圖、弱網與空狀態；最新 CI 待查。暫時 noindex、未開複作（GAL-05b 安全投影及確認/撤回閘門）及大規模 100/1000、9尺寸/真機/目視（GAL-06/07），不加入照片/訂單/3D/AI。正式 main/DB/flags 不動；changelog.md 無法讀取，已核對官方 Data API grants/RLS 文件 https://supabase.com/docs/guides/api/securing-your-api，維持 service-only 權限與 CLI pin。其他 HOLD。

## COZY-10｜發布與實驗分流（D08，2026-12-08）
main 4c2b27072b42605d9bdca661faafda216f14ce2d；候選來源 ee8f05a59aa85809c9faa3720c17356ea9da66a0，PR22 draft/mergeable，PR21 獨立。同 SHA aggregate #47996126376 23/24 PASS，job147239780676 frozen visual Render SUCCESS，strict HOLD FAIL 67/75；Cozy #47996126345 Chromium job147239779101 PASS、WebKit job147239779394 desktop natural swatch range=0/coverage=0 FAIL（前幾輪 PASS，根因未定），已要求同 SHA 重跑。最新候選僅 workflow/docs 分流，不改 runtime。新 aggregate product scope 保留所有原產品閘門、study完整性/core/未發布；獨立 held-coat-study strict run 保留原75/75閘門。新 CI 待查，產品失敗不豁免。下一批查遠端最新 SHA / jobs / artifacts / PR21 overlap，成功才發布。真機、hosted、正式照片、BANBAN 素材仍未驗；不寫正式 DB/flags/交易、不解除材質 HOLD。

## GAL-SYNC-01｜2026-12-08｜Cozy Craft 已合併，作品牆重新對齊
正式 main 07759d9388866bb1ad9a7478eb7bc126d11520dd，PR22 已合併，tree 1972190c572e82b7228f73071ad5d54e9b0c24af 等於驗收候選 5e756c6；產品 #47997156258 24/24、Cozy #47997156238 2/2 PASS；main push 12套中11 PASS、visual #48000580049 唯一 strict HOLD failure。V23-02c 67/75 未發布；D08 生效。Gallery 來源 eacdc3f6c2c6123002d6026c053fef8533ed2699（共同基準 ad22108dd1c3a3153c60d4440e6254d4ba20efdf），前次 contract #47891682387、share #47891682431、isolated DB #47891682140 SUCCESS；不將舊 SHA 結果冒充整合後驗收。保留 gallery 48 個非重疊 blob、四份 append 歷史完整及 PROJECT_PLAN 的 GAL 最新修訂，合併 index 三處原 gallery patch 至 main，保留 Cozy 全部邏輯。雙 parent merge 只更新 feature/cat-gallery，PR21 draft；無正式 DB/migration/flag/交易/發布寫入。整合後 CI 尚待核對；須再次驗收產品/Cozy/作品牆，舊 release freeze gate 對新 gallery API/SQL 的適用範圍須獨立審核，不得放寬既有資料或渲染門檻。下一批 GAL-SYNC-02/03、COZY-06，之後 GAL-05b。真機、worker/scheduler、正式照片/公開授權仍未驗。

## GAL-SYNC-03｜整合後產品與藝廊完整驗收（2026-12-08）
已核對 1a22f7f294b45a69a9391c799923e1b014e81410：main 07759d9388866bb1ad9a7478eb7bc126d11520dd 不變，PR21 draft/mergeable=true/behind=0。七套觸發 CI 全 SUCCESS：contract #48002579053、DB #48002578914、renderer #48002578904、share/public #48002578948、physical API #48002579081、catalog #48002578894、calibration #48002578978。這是同步後第一批證據，非全站24 jobs。唯讀 compare 既有 backend 僅新增 api/gallery.js + supabase/gallery_schema_v1.sql（均 A）；既有 studio API、原 migration、physical modules、依賴不改。UIUX-06 新增精確雙路徑 add-only 檢查，以已驗收 main 07759d9388866bb1ad9a7478eb7bc126d11520dd 鎖定其他 backend bytes，原歷史 diff 門檻僅排除這兩個具名新增檔，無 wildcard、無放寬 frozen renderer/assets，藝廊權限另由原真實隔離 DB/contract gate 驗證（已有 default flags OFF 測試）。啟動同 SHA 產品24 jobs、Cozy 2 jobs、gallery integration 6 jobs；Cozy 額外 mock capabilities OFF、禁止 POST、完成/收藏頁無公開/管理/投稿入口。未修改產品 runtime/SQL/flags、無正式資料庫寫入。新候選仍待 CI；V23-02c 獨立 HOLD、COMMERCE HOLD、真機/hosted/worker正式部署未驗。下一批先處理任何產品/藝廊失敗，再 COZY-06。

## COZY-06a｜原創手作藝廊視覺候選（2026-12-08）
基準 8281fd8079a1ad60896eac35df5634abff687b82：產品 #48003754020 24/24、Cozy #48003753455 2/2、藝廊 #48003753469 6/6，全32 jobs SUCCESS；main 07759d9388866bb1ad9a7478eb7bc126d11520dd、PR21 draft/mergeable。此輪僅 CSS 與測試/證據/文件：公開藝廊採共用奶油白#F7F3EC、象牙#FFFDF9、栗棕#78614B、sage#DDE8D9/#36503A；列表卡片、精選、閱讀頁、空/錯誤狀態、44px 操作及清楚焦點。保持原始 WebP 1024x512、2:1 contain、原 artwork 背景 #f5f1e8、手機2欄桌面3欄、lazy/page/filter/撤回與 noindex/CSP 原樣。公開/私人頁固定同一品牌視覺，不讀取或覆蓋工作台偏好；投稿只在 html.cat-cozy.cat-mvp 套用，Classic 原樣；私人管理/恢復保留管理碼與撤回警示、不做資料動畫。無新增依賴、音效或外部資產。Gallery browser 兩引擎六尺寸原 gates 保留，新增實際卡片色/圓角/2:1/contain/原畫布背景、控制44px、Classic/Cozy×enabled/off 四情境投稿，保留完整同意/重送/零 storage 改動；新增 CJK fonts + synthetic fixture screenshots（不截管理碼或備份內容）。仍待最新 CI 與人工目視，截圖為合成純色 WebP fixture 非顧客作品。正式 DB/公開 flags/worker/交易不改，不合併。下一批檢查證據與 CI、修正必要問題，再 GAL-05b/06。V23-02c/COMMERCE HOLD。

## COZY-06b｜原始設計圖目視證據（2026-12-08）
基準 bee0ea58f54186cd9e496cf122ceb2b1a1631d8c：6 套 push CI 全 SUCCESS（產品 #48017951837、Cozy #48017951843、整合 #48017951854、share #48017951919、contract #48017951872、DB #48017951959）；原圖渲染與 share 雙引擎皆通過。已下載整合 artifacts 16149460204 / 16149151201，30 張原截圖；純色 WebP 與 XSS 字串只能驗證版型/安全，不能判斷作品展示。保留原全部測試，新增同引擎原始 renderer 19款產出後，以官方 01/02/03/05/11/19 六款 WebP 進入隔離藝廊 GET fixture，明確標註工作室測試花色，檢查同 SHA/引擎、不同媒體、1024×512、2:1 contain、9尺寸（含橫向）、零 overflow、無外部請求/POST/storage/3D/renderer 資源；輸出 18 張 feed/detail 全頁截圖及 report 每引擎。無 runtime/顏料/DB/flags 變更；尚待最新 CI 及實際截圖人工複核，並非顧客作品/實體照片/真機驗收。PR21 保持 draft，main 不動。下一批核對證據後進 GAL-05b，V23-02c/COMMERCE HOLD。

## GAL-05b-1｜繪圖用途複作投影候選（2026-12-08）
COZY-06b 已完成自動化：67b85c10550a4e59459aa8dd86f9821fa41132d8 產品 #48032102714 24/24、Cozy #48032102674 2/2、gallery #48032102720 6/6、share #48032102748 2/2 SUCCESS。下載 artifacts16153888387/16154796990，各9個 report PASS、零overflow，36張原始 renderer WebP 的 feed/detail；目視核對兩引擎320/390/844/1280共16張代表圖，版面/色彩/雙耳比例無明顯裁切；WebKit字體較細，仍待真機/人工可讀性。非顧客作品或實體照。main 07759d9，PR21 draft/mergeable。
GAL-05b-1 僅純 server-side contract 候選，remixProjection(work,expectedRevision) 要求可信來源、指定當前公開版、approved、公開同意、複作同意且未撤回；重新檢查 designHash/contentHash，輸出獨立 CAT-GALLERY-REMIX-V1 envelope，來源只含公開ID/版次/名稱/暱稱；保留畫筆/擦除/座標/幾何/左右耳/自然顏料/珍珠及顯示色順序與啟用狀態，所有色票 ID 重映射為局部 remix-color-xxx，名稱通用化，無製作 code/私人耳名/故事/管理憑證/原始 hash。保留整個顯示色票的 HEX 及順序是因虎斑 nearestColor 依 palette 決定，不公開原 ID。原作不改；測試未發布/撤回/過期版/未同意/待審新版/hash錯配/私有欄位/深拷貝，兩引擎 original renderer 新增3組同引擎 WebP hash相等（自然/純色、不同左右耳、虎斑、無珍珠）。純函式 oracle 尚非 DB 授權，正式 HTTP/RPC/限流/大型 payload 安全/即時撤回 recheck/新草稿確認及持久來源標示未實作，不能開放複作；下一批需先驗收再接 service-only projection。未修改產品 runtime、既有 SQL、正式 DB/flags、交易或顏料。新 CI 待查。V23-02c/COMMERCE HOLD。

## GAL-05b-2a｜伺服器指定版本複作授權（2026-12-08）
88b039e756678dde6f569ff0c988935e8417c20e contract #48034838411 SUCCESS、original renderer #48034838081 Chromium147368851587 / WebKit147368851910 SUCCESS，其他全站回歸首次查仍執行中。main 07759d9、PR21 draft。Supabase changelog 及 Data API security docs 已核對，沿用 service-only grants、security invoker、固定 search_path、既有 RLS；無依賴升級或正式 DB 操作。未安裝的 candidate gallery_schema_v1.sql 加兩個 RPC；HTTP GET remix 要 GALLERY_PUBLIC_ENABLED=1 和獨立 GALLERY_REMIX_ENABLED=1（預設關）、精確 id/revision/欄位、30次/小時獨立 HMAC IP bucket（Vercel IP 信任待 hosted 驗證、缺失共用桶），不可用作品也計次；DB 900000 bytes、API 950000 bytes 上限，超限暫不支援，no-store，回傳前 recheck 相同公開版本/內容 hash/授權/證據。無 capabilities/UI/正式旗標寫入。最後 recheck 後至傳輸之間的競態及已下載副本不能追回。隔離 CI 新增 flags off/錯版/多欄位/anon/auth RPC denial/限流與重置、原始 renderer hash相等、pending新版/發布新版/撤回與撤銷複作。新 CI 待查；大型複作、全域防濫用、hosted IP、前端安全確認/持久 attribution 仍待，禁止正式啟用。V23-02c/COMMERCE HOLD。


## COZY-ONLY-01｜唯一顧客外觀（2026-12-08，owner 決策 D09）
正式採用 Cozy Craft 作為 CAT LAB 顧客 MVP 唯一外觀；D09 覆蓋 D08 的 Classic 預設/可選外觀條款，但保留產品與 V23-02c 嚴格 HOLD 分流。基準 aac3830eff06c85787a61f0ea2abd02190e42cda 的產品 #48045927120、Cozy #48045927099、Contract #48045927106（31/31）、DB #48045927291、整合 #48045927315 全 SUCCESS。候選移除外觀選單及偏好讀寫，舊 theme=classic 仍進入 Cozy，CSS 載入失敗保持創作可用並顯示提示；工程 legacy/共用基礎 CSS 不刪。調整 Cozy、MVP、Gallery 投稿測試的外觀假設，保留繪圖/undo/下載/收藏/授權測試。維持 feature/cat-gallery PR21 draft，正式 main/DB/flags 不動；新 SHA 完整 CI 待驗，通過後接 GAL-05b-3。V23-02c/COMMERCE HOLD。


## GAL-BASE-MERGE / GAL-05b-3a｜2026-12-08
owner 明確要求先合併已驗證部分。main 07759d9388866bb1ad9a7478eb7bc126d11520dd → aac3830eff06c85787a61f0ea2abd02190e42cda 非強制 fast-forward，36 commits、產品 #48045927120 24/24、Cozy #48045927099、contract #48045927106、DB #48045927291、整合 #48045927315 SUCCESS；正式 DB/flags 不改。PR21 保留 e62386a 上的 3 個 Cozy-only commits，R2 完整驗收尚未完成，未納入 main。為不變更畫布 runtime，先獨立實作 GAL-05b-3a browser-safe drawing-only validator/GET transport：精確來源 UUID/版次、嚴格欄位及 remap palette、同耳一致、geometry/筆畫界限、原始外觀資料、950000 bytes streaming cap、no-store/omit credentials/15s abort；與伺服器 projection 對照並測試錯版、私有欄位、撤回/限流、超限。僅新模組與契約測試/文件，尚未接到公開 CTA 或 editor；原 R2 CI 保留，不以新 SHA 取代舊發布基準。待新 CI 驗收與 Cozy-only R2 gate，後續 GAL-05b-3b 草稿保護及持久來源。V23-02c/COMMERCE HOLD。


## COZY-ONLY RELEASE / GAL-05b-3b-1｜本機草稿安全交易（2026-12-08）
main 已由 aac3830 非強制 fast-forward 至 e62386a，8 套 CI SUCCESS（產品 #48072268400 24/24、Cozy #48072268755 2/2、整合 #48072268289 6/6），D09 已合併；正式 DB/flags 不改，未主動部署。308dab2 contract #48073034434 34/34 PASS、整合 #48073034474 及 DB #48073034451 SUCCESS，產品/Cozy 初次查仍執行中。新增純 browser module cat-gallery-remix-draft.mjs：獨立 UUID、嚴格 attribution whitelist、與製作 code 分離之收藏識別、先備份 current 至獨立收藏再寫 pair、已有 archive 不改、容量/配額/多分頁 storage 快照變更 fail closed；第二次寫失敗保留 active 和已存備份，不做危險 rollback。新增 contract tests。仍未接 UI/editor，尚待 CI；本機儲存 CAS 是 best-effort，非跨分頁 ACID。下一步 GAL-05b-3b-2 接合 editor/render/收藏/恢復，再 3c CTA，旗標預設關。V23-02c/COMMERCE HOLD。


## GAL-05b-3b-2 / 3c｜畫布接合與複作入口候選（2026-12-08）
3a 308dab2 5 套 CI 全綠，已 fast-forward main；3b-1 1e401fd contract35/36，重試測試固定 UUID 與已成功保留之備份碰撞（預期安全拒絕），改用不同測試 UUID、加保存後快照檢查，保留撞號保護。候選：公開 detail CTA 需獨立 remix capabilities 與作者同意，僅 id/revision URL；editor 明確確認後 GET，保留 current/previous draft，先獨立收藏備份、快照檢查、成功才載入，取消/錯版/撤回/限流/容量不足不得覆寫。local attribution UUID 與製作 code 分離，persist pair/收藏/下載，還原原作者及 render、來源標示，正常原稿保持相容。複作再次投稿暫阻擋（公開 attribution 契約未支援），不改公開旗標、正式 DB、交易、3D、顏料渲染。多分頁 CAS best-effort，非 ACID。新候選尚待 contract、browser、全產品回歸；PR21 draft。GAL-06/07/08 尚待。V23-02c/COMMERCE HOLD。


## GAL-06a｜大量作品有界瀏覽候選（2026-12-08）
基準 f3aa580：3c 瀏覽器測試修復已提交、尚未全綠；為縮短開發時程獨立推進 GAL-06a。現有 API keyset 12件/頁不變，每批最多5頁/60個 DOM cards，下一批替換 DOM 而非累積；上一批以 cursor anchor 重新查詢，切換分類/背景回前景重置；網路錯誤保留當前批次與 cursor、重試同一頁，避免舊影像長期累積。仍 lazy/async WebP 1024×512/no-store/no persistent cache、不載 renderer/3D、無 API/schema/flags/既有畫布變更。新增 Chromium/WebKit 100/1000 synthetic 全頁遍歷、60 cap、順序/唯一、跨批次503重試、上一批及 filter reset、零 storage/renderer、記錄首批/總時間與 request counts；不是正式資料庫/行動裝置效能實測，仍需 CI 與 GAL-06b hosted/DB 觀測。PR21 draft，main 308dab2，未合併未啟用。


## GAL-06b｜真實隔離資料庫千件效能候選（2026-12-08）
a657e42 Gallery share #48082551044 2/2 PASS（Chromium147534213952 / WebKit147534213608；皆通過 3b/3c 取消、撤回、quota、備份、來源/appearance/收藏/export/reload；100/1000作品 60卡片上限、跨批重試/返回/分類 PASS），整合 #48082551256 6/6、Cozy #48082551072 2/2、contract #48082551259、DB #48082551221 SUCCESS。產品 #48082551211 22 PASS + 2 CANCELLED（MVP WebKit、UIUX-14），已要求 rerun failed jobs，非 FAIL；待補跑才合併此基準。GAL-06b 新增隔離 local-stack 1000有效+8無效 synthetic rows、所有1008小型fixture經真 Storage API 上傳（不寫 storage.objects），set-based transaction seed，完整 all/featured cursor、同時間戳 UUID順序、無重複/遺漏、無效證據/審核/私有排除、深分頁 detail parity、anon RPC deny，記錄 RPC wall p50/p95/max/總時間、seed/upload時間、keyset EXPLAIN ANALYZE BUFFERS JSON（非完整RPC內部plan）；CI artifact只測試資料及統計，不含真客資或密鑰。依 Supabase query optimization/Storage schema 官方文件，先量測現有 partial index，不盲加索引；changelog.md 本輪 web無法讀取，未引入新 Supabase feature/依賴或修改正式 schema。待 CI，真機/hosted/正式 flags/worker未驗、V23-02c/COMMERCE HOLD。main 308dab2。


## BASE-LOCK-01｜顧客底材鎖定（2026-12-08）
Owner 明確要求暫停修改貓咪底色，固定既有2D未上色底材 #E9D9C8（不是 cream 色票 #F6EFE0）。MVP 2D 顧客端隱藏/停用 v42Base、阻擋底色 slot/select 直接事件及照片採色換底色，保留畫筆/油漆/橡皮擦；重新開始回原底材，靈感轉盤改成固定底材上三個可編輯形狀筆畫。保留既有收藏、公開/複作與工作室提供的完整花色快照原貌，不進行批次重染；此為現有完整設計的相容例外，並非新換底色功能。legacy/工程/admin renderer不改，不改 schema/顏料/正式資料庫與公開flags。Cozy browser 新增 hidden/disabled、直接事件不改 draft、原始SVG fill與筆畫後底材驗證。尚待完整CI；基準 f917cd7，main 308dab2，GAL-06b 待驗證。V23-02c/COMMERCE HOLD。


## GAL-07b｜獨立可信渲染服務候選（2026-12-09）
main 已安全 fast-forward 308dab2→1fa7372，8套CI SUCCESS、產品#48091572642 24/24，讀回 exact SHA。GAL-06b #48091572342 1000作品/86 requests/P95 21ms，featured P95 13ms；底材 #E9D9C8、Cozy-only、複作保護已合併。新候選新增獨立 Linux worker CLI、實際 runtime/assets/browser/dependencies fingerprint、固定 origin/4 RPC service adapter、獨立子程序（75s kill、input/output limits、secret-free env、fresh browser、static asset hash/route deny、sandbox正式必須開）、單一序列 poll/既有 lease/retry、create-only/readback。新增隔離 Chromium process CI 與部署安全清單 docs/GALLERY_WORKER_SERVICE.md。尚未驗新CI、real preview transport、OS/container/cgroup/egress/hosted、真機/正式 scheduler/發布；未部署、未寫正式 DB、未開flags，V23-02c/COMMERCE HOLD。現有顧客runtime/schema不改。

GAL-07b 追加真實隔離端到端：固定 Playwright Chromium bundled browser，實際新子程序 + service transport 以僅 loopback 注入（fake HTTPS host映射至127.0.0.1），全流程真 queue/REST/Storage/private proof/pin/owner approve/publish/withdraw/no public read，單次空佇列 idle；不接正式 Supabase。縮小 fingerprint hash 檔案開啟併發至8，修正 file URL path、嚴格 UUIDv4 media key。待 CI。正式 host/sandbox/egress/cgroup/scheduler、restore、64MB實際極限及真機未驗，無正式變更。


## GAL-07b CI runner 修復（2026-12-09）
f0ae042 independent worker #48111843074 SUCCESS：實際 Chromium deterministic WebP、manifest tamper、child secret isolation、hard timeout/output limit、fixed transport/create-only retry、CLI default off PASS。產品 #48111843058、contract #48111843102、original renderer #48111843017 SUCCESS。DB #48111843110/job147638690990 FAIL 在安裝 Playwright Chromium，ubuntu-latest 已為 ubuntu26.04-x64，Playwright 1.51.1 不支援，未執行新增 E2E；固定既有 DB workflow runner 為已通過獨立 worker/原渲染 CI 的 ubuntu-24.04，不更換依賴、不跳過測試、不改 runtime/schema。新 CI 待驗；main 1fa7372 不動，正式 DB/flags/worker 尚未啟用。


## GAL-07b 隔離 fixture 網路修復（2026-12-09）
1e63a4e 的 DB #48116786109/job147656251579 已成功安裝固定 Chromium、通過前18組原有 Auth/RLS/Storage/大型上傳/撤回/複作/歷史/原渲染測試，於 tests/gallery-local-stack.mjs:331 新增獨立 worker fixture 的 submit 呼叫失敗。完整 stack trace 顯示 global fetch guard 預期 https://gallery-fixture.supabase.co，通用 rpc() 卻直接傳 http://127.0.0.1:54321。修正該 fixture 使用同一測試區段既有 workerRpc（fetchOrig 固定 loopback），增加 publicId/revision 斷言，不放寬 global guard，不改正式 transport/runtime/SQL、不跳過任何驗收；獨立 worker 實際 E2E 與後續1000作品仍須本次 CI 完整通過。main 1fa7372；正式 DB/flags 未變動。


## GAL-07b 空白底材／極細筆畫驗收修復（2026-12-09）
7c33be0 DB #48118861280/job147663654559 與 aggregate #48118861059/job147663655456 前18組 PASS，新增 fixture submit/queue 已過，獨立 worker 回 retry 而非 done。原始 renderer naturalPigment2D.fill 明確在 size<3 或未上色底材無可著色筆畫時不產生 pigment tile，舊 render-core 一律要求 natural=true 有 tile，blank fixture 合理不符合此錯誤假設；為有程式碼依據的可能根因，原 run 未暴露 child 失敗類別，不能聲稱已實驗確認。修正 expectsPigmentTile 依原 renderer 未上色條件及實際筆畫尺寸/shape area 門檻判斷，painted/flat 仍嚴格；不改 index.html/顏料/筆畫/底材或 SQL。新增獨立 Chromium blank/2px brush/tiny shape natural/flat hash equal、混合左右耳 natural/flat distinct；真實 E2E 保留 blank fixture，逐段記錄固定 RPC/render/put/read OK 或白名單錯誤碼，無顧客內容/憑證。新 CI 待驗，不將 retry 當 PASS。main 1fa7372 未變，正式 DB/flags 不動。


## GAL-07c-1｜雲端環境唯讀預檢（2026-12-09）
main/feature 同 6a3eb92，候選8套CI、產品24/24及main push 5/5已查。Vercel 專案 cat_studio，production READY deployment dpl_3BaKK3Mk7ZzXb6PgXYi9Pyg7uCSD 對應6a3eb92，正式 alias catstudio-ivory.vercel.app 指向相同 deployment。未主動 deploy/promote。環境變數只核對 key/target/branch metadata，未解密：production Supabase 三鍵存在；preview 三鍵僅 feature/render-v2 和 feature/cloud-v50；未見 GALLERY_*，hidden env 不可由清單斷言不存在。正式 Supabase 先前唯讀確認20 studio tables 全RLS、無gallery tables/RPC/bucket，當前 list_branches=[]；舊 cat-studio-preview ref avciiiwqvgzmxeeohvkm 無 permission，未恢復；不直接用正式DB測試，不建立可能計費的新branch/project。新增 tests/gallery-hosted-disabled.mjs 及 fixture test、workflow gallery-hosted-disabled.yml：固定正式HTTPS origin、5次GET、no redirects/no credentials/15s/16KB cap、六 capabilities 全false、四讀路由404及 no-store/security headers；push僅跑 fixture，手動 dispatch 才真實GET。web工具未能讀取 live API，未宣稱 hosted smoke PASS。後續需重新授權 preview 或核准獨立測試環境、immutable worker host、backup/restore、hosted合成E2E、集中真機；正式資料/flags不改。


## GAL-07c-1b｜正式公開端點唯讀實測（2026-12-09）
585d29c 已6套CI SUCCESS、產品#48127943791 24/24、預檢#48127943813 fixture PASS / public-read-only skipped，main已fast-forward 6a3eb92→585d29c 並讀回一致。web讀取正式 capabilities/list/detail 無法取得HTTP內容；GitHub connector沒有 workflow dispatch，改為僅此既有workflow指定path push及手動dispatch執行五次固定正式HTTPS公開GET（main與feature/cat-gallery），先通過fixture，不新增credentials、寫入、cron或部署指令。加入白名單分段HTTP/安全標頭/JSON/網路診斷，不記錄payload；fixture增加錯誤標頭、JSON、transport fail-closed，保留六flags全false及四讀路由404。CI待實測，尚非hosted PASS。此預發布測試正式啟用後須改用新release-specific gate，不能默默跳過。Preview access/worker host/backup restore仍待處理，不新增付費資源、不以正式DB測試。


## GAL-07c-2a｜雙層復原演練候選（2026-12-09）
fcf216c 6套CI PASS、product #48187841253 24/24、hosted #48187840895 兩jobs SUCCESS，正式 API live logs capabilities200、list/detail/design-image/remix 404，皆 no-store/security headers PASS；main 585d29c→fcf216c 並讀回確認。依 Supabase Database Backups / Delete Objects 官方文件（https://supabase.com/docs/guides/platform/backups、https://supabase.com/docs/guides/storage/management/delete-objects），DB備份不含 Storage實體內容，且禁止直接刪 Storage SQL metadata；changelog.md 本次 web 無法讀取，未變更 Supabase API/schema。新增既有真實 loopback CI 合成獨立作品復原演練：先備份獨立 worker WebP bytes/SHA 至0600 temp，僅對剛生成合成物件 Storage API delete，斷言 storage metadata missing、公眾 detail/image fail closed，再 create-only restore + readback exact bytes；撤回後備份五組實際作品 rows（works/revisions/events/proofs/preview_requests），同一 disposable DB 交易內按FK次序刪除/還原、SET CONSTRAINTS IMMEDIATE、逐列精確比對、管理憑證仍有效但公眾仍404，owner/Auth/rate/stages及其他作品不動。finally 清除暫存，備份內容不寫 log/artifact。此為單一合成作品局部復原演練，不是正式完整 DB/Storage 備份/PITR、跨專案還原或多作品/管理秘密/所有者 Auth restore；待CI。舊 Preview permission 尚無恢復，不新增雲端計費資源，不動正式資料或開關。


## GAL-07c/07d/08 快速批次（2026-12-09）
f58f353 isolated DB #48189447983 與 integrated/product等5套 SUCCESS，產品#48189448027 24/24；真實合成圖片遺失fail closed、Storage byte restore及撤回作品約束復原 PASS，1000作品 P95 20ms（隔離）。main已 fast-forward fcf216c→f58f353且讀回確認。新增 read-only supabase/gallery_release_preflight.sql 針對8表與精確RPC signatures、RLS、anon/auth table/column deny、service privileges、receipt column-only、security invoker/empty search_path、private bucket、restrictive storage policy、indexes/dependency；local-stack真實驗收 + 交易內注入 anon management_hash column grant 必須拒絕並rollback。另新增 offline preview target/evidence validator（prod ref/正式域名/mismatch/copied-data 拒絕，非實際 provider attest）及 release completeness gate（十項固定門檻、exact SHA、evidence/verifier 必填、pending/skipped/mismatch 拒絕）；docs/GALLERY_RELEASE_OPERATOR_PACKET.md 統一 GAL-07c/07d/08 操作與一次性真機驗收，保留 owner rollout、停用順序、資料復原後撤回 reconciliation。這批新CI待驗；沒有安裝 hosted preview、正式 migration、env、worker 或費用資源。必須恢復 preview access 或明確核准新隔離環境，再驗證完整 DB/Auth/Storage restore、OS 隔離與 hosted E2E、真機及正式 owner approval；不把 offline validator 或局部 recovery 視為發布核准。


## GAL-07c｜Owner 核准真實雲端開發環境（2026-12-09）
使用者明確授權不恢復舊 Preview，未正式對外開放，直接在 Cat-studio 實際 DB 繼續；不等同正式公開授權。Primary / bbcnzswbsjbssdtjjitt。main f58f353 的 supabase/gallery_schema_v1.sql 與候選621e3c5逐字相同、隔離真實DB #48194067177 PASS。確認20 studio tables全RLS、1 Auth user/1 owner member、0 storage objects、無Gallery schema，再以MCP apply_migration 安裝已驗SQL，ledger gallery_schema_v1 20261209003151 SUCCESS。正式 read-only gallery_release_preflight.sql 12/12 PASS，8表27RPC、private bucket、既有20表/1 Auth/1 member/0物件數量不變、gallery works/queue零。實際SQL set local role anon/authenticated table及RPC拒絕，service_role空list/detail/claim正常，rollback。無刪改既有資料、未改flags、未部署worker。完整雲端備份可用性未確認；局部復原演練仍非整庫復原。Supabase security advisors 既有Studio三個authenticated SECURITY DEFINER (studio_has_role/studio_set_photo/studio_update_order)及 leaked password protection disabled，需獨立審查，不擅自撤權。候選621e3c5 product #48194067187 23/24，凍結source白名單未含新唯讀audit SQL；Cozy #48194067265 WebKit context closed。精確允許第三個新增路徑，其他backend仍byte-identical；更新明確cloud-development offline evidence guard及發布門檻，preview guard保留原拒絕production。新CI待驗；正式公開、備份、worker OS隔離、實際HTTP/Storage E2E、真機仍待完成。

## GAL-07c-3/4｜真實雲端 rollback RPC 與無憑證容器候選（2026-12-09）
110d5ae 五套CI SUCCESS，#48197112400 WebKit browser crash 重跑後24/24；main f58f353→110d5ae已讀回。真實 Cat-studio DB 使用 service_role 於單一 rollback transaction 執行 tests/gallery-cloud-rollback.sql：空 Gallery guard、合成V4 submit/replay、錯憑證/非owner拒絕、queue/claim/double-claim/input hash、無proof禁止審核/發布、retry/backoff、revise/stale CAS/withdraw/immutable history 全PASS；獨立readback works/revisions/events/rate/queue/proofs/media全0。未執行HTTP或Storage實際上傳，未假造proof，未修改既有帳號/Studio。新增本地真實CI重演相同SQL。GAL-07c-3候選新增 cat-gallery-render-container.mjs、cat-gallery-render-isolated.mjs、ops/gallery-renderer.Dockerfile；正式CLI不再允許與持有service key的同UID直接render，必須固定本機image ID SHA、reviewed seccomp file/hash、docker daemon、獨立10001 UID、network none、read-only、cap-drop ALL、no-new-privileges、CPU/memory/PID、no mounts、no log driver、bounded stdin/stdout與timeout/force remove；cleanup failure latch停止後續claim；Chromium sandbox mandatory，容器內pin重算，無DB憑證傳入。新增mock argv/protocol/cleanup tests，既有實際browser/DB regression保留。Dockerfile需從git archive與獨立驗證的Playwright1.51.1 base digest build；未建立或部署實際image/host，尚未驗證Docker sandbox/egress/cgroups/replica pin，不可啟用worker或正式公眾flags。真實雲端完整HTTP/Storage、完整備份、實機、正式核准仍待完成。


## GAL-07c-3｜B 人工核驗基礎候選（2026-12-09）
以實查 main be20399c2d2867057a10d7f0da538a3f3eae0295 建立 feature/cat-gallery-b；舊 feature/cat-gallery 凍結不動。實際雲端開發 DB 唯讀確認 8 Gallery tables / 27 RPC、0 works / 0 auto proofs / 0 private objects，bucket private，尚無 manual_media 表；不讀真實顧客資料，未寫 DB。新增 supabase/gallery_manual_review.sql（候選而非已安裝 migration）：獨立人工媒體紀錄、RLS、service-only invoker RPC、revision/CAS/management hash/active owner 檢查，先 reserve immutable hash，再由 server 實際 Storage readback 後 mark stored；owner input 供獨立原始 V4 預覽，人工核對與 approve 原子綁定 design/content/render/media/actor/revision，不寫自動 renderer proof、不發布。新增 cat-gallery-manual-media.mjs：既有 sharp pin、1024×512 PNG/WebP、650000 raw bytes 上限（獨立 inline 圖片請求）、拒絕向量/動畫/錯尺寸/非 canonical base64，完整 decode/重新編碼 WebP quality90/去 metadata、create-only adapter/readback exact bytes。tests/gallery-manual-media.test.mjs 4 組候選測試（格式、負向、順序、重試/錯配）。實作 commit 5928757 / 2e2b9a0 / ecab9d5。尚未執行測試、未接 HTTP/customer export/owner independent preview/explicit manual publish/public projection，需同一 GAL-07c-3 批次補完並接入既有隔離 CI、更新 release catalog/frozen-path 精確檢查，再集中驗收；不新增任務編號，不將 mock 當 Storage/RLS 實測。備份可用性尚未核對，正式 migration 安裝須 owner 另批准。無 dependency/顏料/正式 flags/Vercel/正式 DB 改動；large/remix/worker 等 HOLD 維持。Supabase Data API grants/RLS 官方文件已核對，changelog.md 本輪無法讀取，沿用既有 API/依賴。


## GAL-07c-3｜B 端對端候選與集中驗收準備（2026-12-09）
延續 e2d89d2，完成候選人工發布/公開 list/detail/media RPC（不寫或重用自動 proof）、投稿圖傳輸及 30 次/小時 IP HMAC rate gate、active owner/角色/CAS/hash/Storage readback 及 review/publish 分離；manual flag GALLERY_MANUAL_REVIEW_ENABLED 預設 OFF，啟用時 large/remix 強制 OFF、舊 worker review/publish HTTP route 拒絕。沿用原 2D designArtwork，顧客凍結 V4/render 後生成 1024×512 raster，獨立 inline 圖片請求；V2 .catgallery 備份含同一圖片（不含 token），原 V1 格式保留。工作室獨立原稿圖候選採 opaque-origin sandbox iframe / CSP connect-src none / source+nonce 驗證、只傳 design/render 不傳 owner token、離開即清理，勾選人工比對後批准，發布另確認；故事修訂可重用同一私有 raster，但新 revision 不繼承核驗與審核。管理及撤回沿用原功能。仍須瀏覽器與真實隔離 DB/Storage 驗證；未證實 iframe 的兩引擎相容性、顏料目視一致或真實 hosted HTTP。原 CI 測試注入 anchor 保留，frozen gate 僅新增具名 additive SQL 路徑，舊斷言與已凍結分支不動。新增 tests/gallery-manual-local.mjs 實際 loopback API/Auth/Storage/角色/版本/核驗/發布/修訂/撤回負向，原有 catalog 驗完後才在 disposable stack 安裝候選 SQL；tests/gallery-manual-browser.mjs Chromium/WebKit 真 2D capture + mock HTTP + opaque preview + 審核/發布分離；原 media tests 接 contract。現有 Gallery integration workflow 集中呼叫原合約、DB、renderer、share/public、B 專屬產品24 jobs及Cozy雙引擎（不啟動 HOLD Docker/常駐 worker）。所有結果待實際 CI 確認。尚未核對雲端完整備份或新的正式 catalog/release evidence gate，未安裝 migration，未修改正式 flags、顧客資料、金鑰、Vercel，未公開。後續只處理本批 CI 失敗與 B 白名單內現行驗收，之後 GAL-07c-4/07d/08；不另立開發任務。舊正式 DB 8表27RPC/空資料的唯讀結果保留，不能宣稱 9表38RPC 已安裝。


## GAL-07c-3 B｜首輪集中 CI 與 fixture 修正（2026-12-09）
6288d4c / run 48238319495 完整 jobs 分頁核對 31/32 SUCCESS，唯一 FAIL database/local-stack job 148078840861。contract、原始 renderer Chromium/WebKit、顧客 share/manual compare Chromium/WebKit、Cozy 雙引擎及既有產品回歸皆成功。DB log 已通過舊 catalog、權限、Storage、原始 renderer、局部復原與 25 作品 feed；新 manual fixture submit 收 429 rate_limited（舊測試已用盡同一 192.0.2.42 模擬 IP 額度），其後 manual lifecycle 及 1000 作品測試未執行。56e5a2b 僅修改 tests/gallery-local-stack.mjs：新 fixture 使用獨立 RFC5737 192.0.2.43；舊 fixture IP、正式限額及所有原斷言不變。新集中 CI run 48239249029 已觸發，結果未取得。此非正式 API bug，不放寬安全限制，不宣稱 DB PASS。CI 完成前不合併、不安裝 SQL、不開 flags。GAL-07c-4 尚需 B 版精確 catalog audit（8+1 tables / 27+11 RPC）、備份確認、已授權雲端開發 DB 安裝前核准、真實 API/Storage E2E，與 B release gate 移除已 HOLD 的獨立 worker-host 必要條件（保留其舊紀錄、不得把其他發布門檻略過）。原先 B scope 不變，沒有新增任務或正式環境操作。


## GAL-07c-4 B｜候選發布門檻與唯讀 catalog（2026-12-09）
第二輪 56e5a2b / 48239249029 的 DB job 148081950137 SUCCESS，manual real loopback HTTP/Auth/Storage、immutable image、角色/CAS/hash、人工批准與獨立發布、故事修訂、撤回、無 auto proof PASS；原1000作品 feed P95 14ms (legacy fixture, 非 hosted/B scale)。其餘首次查閱30/32 PASS、2執行中，待最後確認。新增 B 專用 read-only catalog 9 tables / 38 RPC / 13 checks，保留原 v1 SQL；隔離 DB CI 新增驗證、service_role media_hash UPDATE 及 anon SELECT 漂移拒絕與 rollback。凍結 backend 白名單僅新增具名唯讀 audit，原限制不降級。assessReleaseB 明確 scope 且10項門檻，manual-review 取代已 HOLD worker-host，其餘皆保留，原 gate 不變；新增完整負向測試。更新 operator packet，D08 remix HOLD，D09 僅 inline，基本備份/回復確認仍必須。此次未寫正式資料庫、未安裝 migration、未更改 flags、未部署、未新增範圍。新的預檢與 evidence gate 仍待隔離 CI；正式備份可用性未確認。


## GAL-07c-4 B｜備份阻塞及一次性驗收交接（2026-12-09）
82328d2 / 48239843757 DB job 148083918316 SUCCESS，實際 logs 證實新增9表38RPC精確13項 catalog、欄位權限與 browser grant drift rollback、人工全旅程及原1000作品測試 PASS。完整 jobs 初查 32/32 成功、0 失敗，尚須讀取最終結果。Supabase provider read-only：Cat-studio Primary ref bbcnzswbsjbssdtjjitt，Free plan，所有 Storage objects 0，gallery works 0，現有8表、manual table absent；前次 v1 12/12及20 Studio全RLS 保留。現有 connector 無 backup list/dump，不能宣稱已備份；官方 Database Backups 指 Free 建議 CLI 邏輯備份，DB backup 不含實體 Storage bytes。官方 changelog.md 無法讀取；本次未實作新 Supabase API。更新 docs/GALLERY_RELEASE_OPERATOR_PACKET.md 單一 operator packet，既有私有環境備份/校驗、migration 核准、13/13 postflight、受限合成 HTTP/Storage、一次性 D01–D07/D09–D10、最後 release evidence；缺備份或受限實際端點則 BLOCKED，local handler + hosted backend 不能冒稱 hosted endpoint。沒有新增開發功能、費用、部署、資料庫寫入、憑證匯出、main 合併或 flag 修改。Free plan 不必升級，先完成安全本地備份；不重啟全量 DR 或其它 HOLD。


## GAL-07c-4 B｜既有 Vercel Preview 唯讀發現（2026-12-09）
最新完整 CI 48239843757 SUCCESS 32/32，測試 SHA 82328d271d2b3a2bd213e4e8b3b7687274480283；f91c614 與其差異經 compare 確認僅4份文件（PROJECT_PLAN/HANDOVER/DEVELOPMENT_LOG/operator packet），無 runtime 或 migration/CI 改動。Vercel provider 唯讀核對 project cat_studio，正式 alias catstudio-ivory.vercel.app 對應 READY dpl_AGvDNmf3MKRznxKrtuyL2UUY9oqL / main be20399c2d2867057a10d7f0da538a3f3eae0295；現有 B preview READY dpl_8WoXKFMWqcgtdzs5ksLExYFot5Uz / exact tested SHA 82328d2 / https://catstudio-ju1qczkrd-masons-projects-1db534c5.vercel.app。此為已存在的 Vercel Git 部署，不是恢復舊 Supabase Preview，也不是本次主動部署。專案 SSO protection all_except_custom_domains；部署級保護實際 HTTP 未證實，不能視為 restricted E2E PASS。只看 env key/target/gitBranch metadata（decrypt=false），可見 Supabase 三鍵僅 production、舊 feature/render-v2/cloud-v50 preview，未見 B branch 三鍵或 GALLERY_*；不可據此推定隱藏值不存在。未解密/讀取/轉移 secrets。public/preview capabilities GET 無法由 web 取回；本裝置 browser connector 需 originating browser context，故未完成 authenticated Dashboard/backup 或實際受限 HTTP。現有 preview 可供已授權 operator 檢查，若需綁定 B branch server env/重新 build 必須先備份、migration 核准及受限 access 驗證，並另行取得環境/部署核准，勿複製 production flags/keys 或廣開 public。現有 Free plan 備份阻塞不變；不新增功能、資源、費用或部署，不合併 main，不改資料/flags。下一步為一次性 operator packet，而非另立開發批次。

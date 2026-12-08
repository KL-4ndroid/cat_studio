# 永久交接基準 — HANDOVER-01 Rev.1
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

## COZY-10｜發布與實驗分流（D08，2026-12-08）
main 4c2b27072b42605d9bdca661faafda216f14ce2d；候選來源 ee8f05a59aa85809c9faa3720c17356ea9da66a0，PR22 draft/mergeable，PR21 獨立。同 SHA aggregate #47996126376 23/24 PASS，job147239780676 frozen visual Render SUCCESS，strict HOLD FAIL 67/75；Cozy #47996126345 Chromium job147239779101 PASS、WebKit job147239779394 desktop natural swatch range=0/coverage=0 FAIL（前幾輪 PASS，根因未定），已要求同 SHA 重跑。最新候選僅 workflow/docs 分流，不改 runtime。新 aggregate product scope 保留所有原產品閘門、study完整性/core/未發布；獨立 held-coat-study strict run 保留原75/75閘門。新 CI 待查，產品失敗不豁免。下一批查遠端最新 SHA / jobs / artifacts / PR21 overlap，成功才發布。真機、hosted、正式照片、BANBAN 素材仍未驗；不寫正式 DB/flags/交易、不解除材質 HOLD。

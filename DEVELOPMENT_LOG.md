# 開發日誌（append-only）
## LOG-0001 | 2026-12-07 | HANDOVER-01
輸入：main 1631baed0a32f1b5cf489ec17797f01e63dd59f5、PR #19 merged、tree 3a8bdc257d42fb2977f6c922781fbe77e8e4551c。
實際查核：7 套 push run / 完整 job logs 6 成功 1 失敗（見 HANDOVER）；失敗為 owner 19-card browser timeout，已要求 rerun，未確認結果。20/17 migration ledger 均 v152，兩環境 20 studio_* 表 RLS，private bucket；唯讀。
新增根目錄長期文件 8 份；既有 ROADMAP、UIUX、NPR、MVP、雲端 SQL 規格保持原樣並作為詳細來源；QDM 官方公開規格查核已完成第一輪，尚無商店授權驗證。未改 runtime、顏料、SQL、旗標、作品、照片、部署設定。文件 PR 需審查；全綠以前不得合併。下一批 CI-RECOVERY，再 COM-01；正式交易仍 HOLD。

### LOG-0001 補充驗收
同 SHA workflow 47736860107 attempt 2 / job 146368169881 SUCCESS，完整 owner 19-card、boundary/session/correspondence PASS。合併後觸發的 7/7 全綠；未改 runtime 或斷言。首次逾時根因未確認。文件 commit 33c907615b55423aea0ec3688c6af567dca1e321 / Draft PR #20，遠端比較 8 Markdown 新增、0 刪除，八份內容及相對連結核對無缺失；docs-only paths 未觸發 CI。其他未觸發全站回歸、實機及 schema parity 不宣稱通過。下一批 HANDOVER-02/COM-01 前置。

## LOG-0002 | 2026-12-07 | HANDOVER-02 候選
正式/preview 154 項 metadata fingerprint 全同；未讀寫業務資料。發現 global busy guard 會吞掉初始登入導覽點擊，候選同步鎖住 nav、finally 解鎖，新增 deferred orders fixture 確認；原斷言/逾時未改。23 套隔離 workflow 加 workflow_call；新 aggregate 同 SHA 啟動全站回歸，原 jobs 未改。三套 hosted smoke 獨立，不在本輪假稱已驗。CI 結果須下輪讀完整 logs，通過前 PR #20 不合併。無 migration、顧客 runtime、素材、顏料或交易設定變更。

## LOG-0003 | 2026-12-07 | HANDOVER-FINAL recovery
基準 96eae7ed74c5dddb09a5c98e6cc2f35546592b0e，aggregate 47746371227 完成22/24；24份完整 logs 已讀，登入競態新測試 PASS。失敗 job 146388989596（9個歷史 UIUX-01 journey 點擊隱藏3D）與 146388989974（local stack 尚未啟動）。改 fixture 至明確 legacy engineering route，增加非 MVP gate，不降低原有3D/硬體/作品斷言；local CLI pin 不改，僅 startup 兩次上限與無密鑰診斷，失敗仍阻擋。更新完整 gate 觸發；尚待新 SHA 完整回歸。無正式寫入、顧客 runtime/顏料或 SQL 變更。下一批核對全部 CI，通過才 merge PR #20。

## LOG-0004 | 2026-12-07 | HANDOVER-FINAL-02
候選 a7582bcf9f901ba63654fcd2165daa2cd870d257，完整隔離 CI #47750974304 attempt 1：24/24 success，0 fail/skip；24份完整 job logs 已取回核對。UIUX-01 146403475395 9/9；UIUX-02 146403475299 9/9；disposable Supabase 146403475408 首次啟動即成功，完整 Auth/REST/Storage、原始檔、19作品、歷史、CAS、palette 與 PHOTO-06/CAL-PHOTO PASS；STUDIO 146403475401 延遲登入導航及 19 cards PASS；MVP Chromium 146403475292 / WebKit 146403475162 自然/純色、48 strokes、下載、行動觸控模擬 PASS；release gate 146403475378 PASS；performance 146403475465 12 samples PASS；COLOR 146403475329 17 unit + 6 browser PASS；visual V2.2 146403474898 50+25 technical rows、75 presentation PASS；SQL 146403475435、API 146403475720 35 unit PASS。初次 local startup 精確原因未知；新重試分支本輪未觸發，不宣稱已驗其故障路徑。三套 hosted smoke、正式部署 SHA、實機與人工材質審查尚未驗；歷史 3D technical pass 不表示公開 3D 上線。
封存四份 Markdown，保持已驗收所有程式與測試不變；PR #20 待遠端合併核對。下一批 COM-01，無正式交易啟用。

## LOG-0005 | 2026-12-07 | PRE-COMMERCE
PR #20 已於 2026-12-07 13:46 台灣時間合併；main 6c1885df8670ad0338effdff044d13985de1f659，tree e5d8f7f53611434d0e436a1d6f0beefced1ea34a 與封存 head 52df10c 完全一致。合併後 23/23 workflows、24/24 jobs SUCCESS；全部 24 份完整 job logs 已取回核對。Chromium job 的 WebKit-only 安裝步驟為預期 skip，非測試跳過。主 CI 仍保留 hosted smoke/實機未驗的限制。
0 open PR；19/19 非 main 分支完整祖先比對，無獨有 commit，清單與原始 tip 封存 HANDOVER。未執行 DELETE refs（連線無此能力），未啟動 V5.7。此批僅四份 Markdown 記錄，為避免新增待清分支，採 expected SHA lease 直接提交 main；不變更 runtime/tests/workflows/SQL/assets。

## LOG-0006 | 2026-12-07 | GAL-00
基準 f4603092e153022f1befbe25d2c5f303ed983d3d，0 open PR，20 branches；唯讀盤點 index.html V4、完成頁、本機收藏、studio nav、API、官方圖鑑、v152、Vercel 與 aggregate。使用者同意公開藝廊構想，其他未完成任務 HOLD；新增 GALLERY_PLAN.md Rev.1 並同步永久文件。無 runtime/SQL/flags/素材/顧客資料變更；純文件直接 main lease，下一批 GAL-01。未完成分支刪除仍保留。

## LOG-0007 | 2026-12-07 | GAL-01 candidate

## GAL-01 候選（2026-12-07）
已核對實際 V4 120 ops/ear、8192 points/op、100 palette、64MB import 與舊 API 950KB；新增獨立 cat-gallery-contract.mjs、tests/gallery-contract.test.mjs、gallery-contract.yml、docs/GALLERY_CONTRACT_V1.md。採 V4 原樣快照、獨立 metadata/render/consent、work-scoped HMAC 管理碼、CAS 與公開投影純函式。大型上傳/可信重現圖片與 DB/Auth/Storage 尚未實作；禁止用純函式測試宣稱端對端完成。候選 feature/cat-gallery，CI 待核對。其他 HOLD、正式資料未改。

## GAL-01 純契約驗收紀錄
GAL-01 候選 699b3dc1f0ee0a15aeca72a826bc2d633a0b379f，CI #47773050096 / job 146473741372 SUCCESS，完整 job log 已取回核對：15 tests、15 pass、0 fail/cancelled/skipped/todo。PR #21 draft，mergeable=true，base ad22108dd1c3a3153c60d4440e6254d4ba20efdf。純契約層驗收完成；無 API/DB/UI、正式 flags、真實媒體核對或大型 upload 驗收，不將 oracle 當實際 Auth/RLS/Storage。原 24 jobs 待整合前重跑，保留 Draft。
下一批 GAL-02：隔離 additive schema、服務端授權/冪等與 CAS、媒體驗證及投影、預設 OFF；不改正式資料庫，不恢復其他 HOLD 工作。

## LOG-0008 | GAL-02a

## GAL-02a 候選（2026-12-07）
新增 gallery_schema_v1.sql 候選（五張獨立 RLS 表、私有 gallery bucket、四個 service-only security invoker RPC）、同 request 冪等/管理 hash/CAS/審核與發布分離、獨立撤回與 rate gate；只有 verified media proof + 存在私有物件才能發布。新增 isolated local-stack 真實 Auth/REST/Storage 測試，CLI pin v2.79.0，CI 生成 disposable migration，不安裝 hosted。測試 proof 是合成 fixture，不代表實際 renderer correspondence。GAL-02a 待 CI，GAL-02b API/真實 media verifier/大型上傳/旗標尚未實作；無正式 DB 或 runtime 改動。參見 docs/GALLERY_DB_V1.md。

## LOG-0009 | GAL-02b-1

## GAL-02b-1｜API 候選
GAL-02a 71b9326 CI 47782525231/job146504688906 SUCCESS，5/5 groups（完整 logs 已讀），契約 CI 47782525303/job146504688821 15/15。新增 api/gallery.js / cat-gallery-api.mjs：分離 server flags default OFF、固定同源 JSON POST、guest HMAC、owner Auth + RPC membership、inline submit/revise/manage-read/withdraw/revoke、detail/current media hash read，公開 publish 仍無 HTTP handler；只讀公開媒體再次檢查當前版本。新增 service-only manage_read/public_media RPC；修訂每日20及試用總量1000候選上限。隔離 CI 擴充實際 handler 測試，合成 proof 僅 fixture；大型 staged upload、可信 renderer proof、完整 list、媒體上傳/照片與正式配置尚未實作，GAL-02 未完成。正式 main/DB/flags 不動。

## LOG-0010 | GAL-02b-2

## GAL-02b-2｜純設計藝廊決策與候選驗收（2026-12-07）
使用者批准取消藝廊實體照片、製作中／訂單展示、照片及製作狀態授權，改為私有 V4 JSON＋單張雙耳 WebP＋故事。此決策優先於上述歷史規格，官方19款實照、校色與製作資料不變。候選 189be871d7b08c31267285becdaa18bab6318510 修復前一輪 CI 47784291192 SQL delimiter 失敗，移除 gallery-only photo/stage 欄位與 API，新增 WebP encoder（1024×512 quality90，僅驗 raster bytes）、同作品相同 designHash+render 的核驗證據重用、版本與撤回圖片保護。CI 47815385191/job146616136573 完整 log 19/19 PASS、0 fail/skipped；隔離 CI 47815385212 尚待確認。大型 JSON staging、可信 renderer correspondence、19款實際視覺與列表效能仍待驗收；不開 publish route，不啟用正式 flags/DB，PR21 draft，main 不動。GAL-06 改為 WebP 重用、品質及效能驗收；其他 HOLD 不變。

## LOG-0011 | GAL-02b-3

## GAL-02b-3｜大型 JSON 安全傳輸候選
上一批 189be87 CI 47815385212/job146616137026 完整 log SUCCESS、7/7 groups；19/19 contract CI 47815385191 已確認。新增 private gallery_stages/gallery_stage_chunks 與 service-only invoker RPC，512000 bytes/chunk、950001–64065536 bytes raw submission、SHA256 per chunk/full, 24h TTL、每來源3次/day、128131072 bytes pending reservation cap；大檔旗標 GALLERY_LARGE_UPLOAD_ENABLED default OFF。只清除臨時未完成/已提交 chunk bytes，不刪正式作品；完整 V4 驗證、原 request/credential/CAS 交易式提交、重送同 receipt。新增真實 loopback >950KB V4 測試、負向與 unit bounds；64MB 極限/hosted request/DB memory/timeout 尚未驗證，不能宣稱正式支援；實際可信預渲染 proof 尚未實作，publish route 保持關閉。純設計 WebP、官方19圖鑑與所有 HOLD 不變。新 CI 待核對。
## LOG-0012 | GAL-02b-4a

## GAL-02b-4a｜原始渲染器可信重現候選
81d6a82 上輪 CI 47816872996/job146621169362 SUCCESS，完整 log 8/8 groups；47816872956/job146621169725 20/20。已盤點 index.html NPR Canvas、paintCatDisplay/designArtwork/shareDesignArtwork，calibration renderer 不等同顧客 NPR。新增 cat-gallery-render-bridge.js + cat-gallery-render-runner.mjs 與 gallery-render.yml；只由 pinned local checkout 注入 closure，沒有改 index.html、公開路由或顧客 UI；隔離瀏覽器使用實際原始渲染器，JSON 先完整驗證，temporarily bind palette/geometry/state/display and restore finally，不接受任意 SVG 或 URL。19 個官方原始 2D recipe（不是現行雲端校正版或實拍）× Chromium/WebKit，單張 1024×512 WebP、像素差/透明度/非空/鼻子、同 engine 可重現、雙耳、NPR/flat/pearls、原稿/localStorage 不變。CI 待驗證；本批不是正式可信服務部署、未新增 proof writer、publish API 仍禁用。後續 GAL-02b-4b 要將已驗的固定 renderer 版本與 server-side owner verification、private WebP 寫入及 CAS proof transaction 綁定；實際 64MB/hosted limits、19款目視、真機留待驗收。其他 HOLD、正式資料不動。

## LOG-0013 | GAL-02b-4b

## GAL-02b-4b｜可信 worker 與發布候選
6f746ee CI 47818055214 Chromium job146625171868 / WebKit job146625171277 SUCCESS，各19/19 + deterministic/asymmetric/NPR/pearls/原稿；WebP 11586–16110 bytes、MAE .8411–.9597；隔離 CI 47818054884/job146625169862 8/8 PASS，完整 logs 已核對。新增 cat-gallery-render-core.mjs（原已測渲染 primitive 抽出）、cat-gallery-render-worker.mjs（server-only orchestrator）、service-only render_input/render_commit/publish_verified RPC、proof renderer_sha，owner 審核後才讀取 snapshot，CAS/原始 hash/私有 WebP bytes read-back、pin 符合才可獨立 owner publish；新增 GALLERY_PUBLISH_ENABLED default OFF 與 GALLERY_RENDERER_SHA。無公開 proof upload API、無正式 worker service 或 secrets。隔離 CI 以真實 original renderer + Supabase Storage/Auth/RPC/HTTP 驗證候選；實際部署可信 worker 的完整 checkout/asset/engine pin、執行資源限制、job lease/retry/orphan cleanup、owner 操作、目視與 hosted/64MB 邊界仍是發布閘門。不能以 CI fixture proof 取代正式核驗，正式 DB/main/flags 不動。CI 待核對。

GAL-02b-4b 候選複核：9baf9ca SQL JS replacement 的 `$'` 展開 suffix，重複 11 個舊 RPC。重新從已驗收 6f746ee SQL 使用 callback replacement 建構，確認 14 個唯一 RPC / 28 delimiters / 單一 begin/commit；新增回歸，並使真實 worker 測試使用官方原始花色（避免空白未上色自然紋理斷言）。前一候選不可合併，最新 CI 另核對。

## LOG-0014 | GAL-03a

## GAL-03a｜顧客分享入口、公開同意與傳輸候選
GAL-02 最終 cdea378：contract CI 47826273801/job146653313921 21/21；local CI 47826274075/job146653314287 9/9 groups，actual original renderer→private WebP→proof→owner pinned publication→withdraw PASS；render CI 47826064531/jobs146652588126/146652588508 各19/19及額外測試 PASS，完整 logs 已核對。GAL-02 隔離核心通過，正式 worker/資源/64MB/hosted/真機仍是 release gate。GAL-03a 僅 MVP 完成頁新增隱藏 section + caps gate、故事/匿名/公開同意及複作預設 off、capture without syncPair、備份管理碼確認後才送、in-memory immutable request/credential、inline/staged 自動分流、同頁續傳/重送/狀態與回饋、保留原收藏與下載。未完成跨重載 resume、作品查詢/撤回/修訂管理入口（GAL-03b）、真正 public feed/owner studio/正式部署；不把 browser mock 當 hosted/真 DB E2E。新增 unit transport 和雙引擎 mock browser 測試，CI 待確認。無實體照片、正式 main/DB/flags 不動，其他 HOLD。

## LOG-0015 | GAL-03b-1

## GAL-03b-1｜私人管理碼查詢、撤回及故事修訂候選
GAL-03a c88fa0f 完整 log：contract 47861931350/job146778026024 25/25；share 47861931445/jobs146778026544,146778027147 雙引擎 PASS；local 47861931372/job146778026582 9/9；render 47861931343/jobs146778027476,146778027614 各19/19＋額外；calibration 47861931347/job146778026771 SUCCESS。新增獨立 gallery-manage.html、管理碼記憶體-only、重新查詢、狀態/故事、撤回/複作撤回確認、重新審核與重試；入口 finish/collection 且 management flag 獨立 intake，關閉投稿仍可撤回。POST revise-story 只接文字與明確 consent、service-only metadata_input 取既有 immutable V4/render、credential/CAS/request replay，無 client raw design upload、同 work/pin 重用 WebP。新版不覆寫舊公開版本，撤回立即阻擋公開。新增真實 DB metadata/replay/cross-auth/reuse/withdraw 和雙引擎 mock browser 管理驗收；CI 待查。跨重載未完成投稿的原始資料復原與管理碼 rotation 另列 GAL-03b-2；管理已提交作品跨裝置不等同未提交續傳。未改正式 DB/flags/main，其他 HOLD，正式 worker/真機/hosted 仍 release gate。Supabase Data API grant/RLS 官方文件 2026-11-19 核對；changelog.md 本輪不可讀，沿用既有 pin 與 service-role 方案，2027 legacy key 遷移列發布前風險，不修改正式金鑰。

GAL-03b-1 複核：重新查詢／離開管理清除 pending 並解除文字欄位鎖定，避免 conflict 後再次編輯失效；增加瀏覽器 stale→refresh→edit 回歸。

GAL-03b-1 驗收修正：初版 Chromium job146802669626 在管理頁 CSP script-src 'self' 下 Playwright waitForFunction eval 被阻擋；改用文字 locator 等待實際可見狀態，保留 CSP、不加 unsafe-eval；原分享流程 PASS、契約26/26 PASS，管理 UI 待重新驗收。

## LOG-0016 | GAL-03b-2

## GAL-03b-2｜安全恢復與管理碼更新候選（2026-12-08）
2e5c617 階段驗收：contract 47869182389/job146803647089 26/26，browser 47869182293/jobs146803647016,146803647531 SUCCESS，local 47869044300/job146803146920 10/10 groups，renderer 47868911555 雙引擎各19/19，calibration 47868911545 SUCCESS，完整日誌核對。6062d08 新增 .catgallery 手動下載備份（原始投稿 bytes、publicId、SHA256，不含 token）與獨立恢復頁：校驗檔案、ID、雜湊、再次明確同意後重送同 request，未完成投稿跨重載須先保存備份及管理碼，不自動存憑證或設計於 browser storage；hash 只驗完整性，不代表身份。e082d0d 新增 service-only rotation RPC/CAS/event、舊碼＋新高熵碼先備份、lost receipt replay 需新碼；撤銷舊碼含 stage read/write/receipt，已公開作品不變，暫停投稿仍可更新及撤回。新增 old stage credential deny 真實回歸；新 CI 待確認。過期暫存、未備份原稿或輪替前未提交修訂不能保證恢復；無舊碼不可自助找回管理權。正式 main/DB/flags 不動，正式 worker/64MB/hosted/真機為 release gate，其他 HOLD；GAL-03 最終驗收後接 GAL-04。

## LOG-0017 | GAL-04a

## GAL-04a｜STUDIO owner-only 故事藝廊清單候選
GAL-03b-2 最終 73ac0d8：contract 47870897498/job146809747162 27/27；local 47870897453/job146809746907 12/12 groups，old stage credential deny、rotation replay、private artwork unchanged；browser 47870693373/jobs146809014143,146809013556 PASS 各3組，完整日誌已核對。GAL-03 隔離階段完成；hosted/真機/極限資料量仍 release gate。32cbb0e 加入 service-only owner_list/owner_detail RPC、active owner DB 檢查、20筆清單/offset、20版文字歷史/40事件、CAS detail、無 raw V4/management hash；既有 studio.html 新增 gallery view 和原 sessionEpoch/token/run/nav/logout 整合，不另登入。04a read-only，不開審核/發布/精選按鈕；04b 須先建立受控設計預覽、審核及發布 readiness/操作；history 超限顯示/完整歷史分頁待後續。DB/UI 候選 CI 待核對，未改正式 DB/flags/main，其他 HOLD。

## LOG-0018 | GAL-04b

## GAL-04b｜私人設計預覽與審核發布候選（2026-12-08）
GAL-04a ccb7a47：contract CI 47880061824/job146842061077 27/27、local 47880061858/job146842061791 13/13 groups、Studio 47880061839/job146842061055 SUCCESS，完整 logs 已查。3c023ab 加入 service-only gallery_preview_requests、owner_preview/review_verified RPC、原可信 render worker 可依 active owner 明確預覽請求在 approve 前取 immutable V4 並寫 private WebP proof；同作品相同 design/render/pin 可重用；owner-preview-image 驗 hash/RIFF/current CAS/role，POST no-store 不公開 key；approve 需 ready proof，publish 仍獨立 approved CAS + pinned proof，feature owner-only。舊候選 approve route 在配置 renderer SHA 時拒絕（無 pin 的舊隔離 fixture 仍保留；正式啟用前應移除 legacy approve 路徑）。1879c47 Studio 既有登入內 preview request/status/image Blob URL 清理、確認對話、approve/reject/publish/hide/feature、失敗重新整理；實際服務 job scheduler/lease/worker deployment、pin 全環境、queue cleanup、完整歷史分頁仍待完成。新增 DB pre-review/未批准禁止 publish/角色/精選 CAS、browser mock ready preview、取消審核、明確發布測試。CI 待確認；正式 main/DB/flags 不動，其他 HOLD。下一批優先補完 worker job execution/retry/queue 與歷史分頁，再進 GAL-05。

## LOG-0019 | GAL-04c

## GAL-04c｜有界渲染任務與租約候選（2026-12-08）
GAL-04b b0805a7：CI 47883538600/job146854379583 14/14 groups、47883538601/job146854379185 STUDIO SUCCESS、47883290268/job146853501792 27/27，完整日誌已核對。249b9a0 增加 preview queue state/attempts/renderer pin/lease/backoff，service-only claim（SKIP LOCKED，最新 seq/版號、未撤回、active owner、未拒絕）、complete（work→queue lock、有效 lease/時間、原 proof commit 交易原子完成）、fail（30×attempt 秒退避，3次上限）；processGalleryPreview 每次領取一件，使用既有可信原始 renderer adapter，失敗僅回固定狀態，不記錄顧客資料；owner UI 顯示 running/failed，明確重試。移除舊 HTTP approve/reject bypass，即使 pin 未配置也不可繞過 owner-review；原隔離 synthetic proof fixture 改 service-only transition，保留原權限測試並補未核驗拒絕。CI 真實 queue claim、lease 過期、退避、原始渲染、3次上限、撤回跳過；以隔離 SQL 時鐘欄位模擬逾時，不等待3分鐘。正式 scheduler/hosted process adapter、hard process timeout、immutable full asset/browser fingerprint、資源限制、孤立圖片回收及 pin 變更/歷史 proof 保留政策仍為 release gate，無正式部署。舊 service-only render_commit 為內部可信 primitive，queue worker 使用 fenced complete；禁止將 service role 提供客戶端。GAL-04d 完整歷史分頁後再 GAL-05。CI 待確認，main/正式 DB/flags 不動，其他 HOLD。

## LOG-0020 | GAL-04d

## GAL-04d｜完整版本及操作歷史候選（2026-12-08）
GAL-04c 249b9a0：contract 47887814404/job146869566007 27/27、local 47887814463/job146869566854 15/15 groups（含租約獨占、backoff、expired fencing、原始 renderer）、Studio 47887814305/job146869568377 SUCCESS。56e7fc2 contract 47888076502/job146870505559 27/27，local 47888076516/job146870505901 FAILURE before schema/tests，兩次 startup diagnostic port_conflict；三次 retry cap、legacy HTTP route removal 等最後追加未完成驗收，不視作 PASS。本輪 4199290 新增 service-only owner_history RPC/API：active owner + selected work seq CAS，exclusive integer keyset before，revisions 20/page、events 40/page、白名單文字投影、不回 raw design、credential、actor、storage key；Studio 保留 first page 並可逐頁載入更早紀錄，嚴格驗證排序/游標、session/view/generation 防舊回應，stale/unauthorized 清除 detail，離開/登出清除所有資料。新增 isolated fixture 23 revisions/52 events、最舊頁/權限/錯誤游標/舊 seq，browser mock 對應完整歷史與 reset；測試等待原 nav busy 結束。CI 待查，正式 worker execution/scheduler/hosted/資源限制/64MB/孤立 media cleanup 等 release gate 不變。未變更正式 main/DB/flags，其他 HOLD。已核對 Supabase Data API securing-your-api 的 grants/RLS 原則，changelog.md 此輪不可讀；不升級 CLI。下一步：核對本輪 CI，若成功 GAL-04 隔離驗收完成，接 GAL-05 public feed/gallery UI。

## LOG-0021 | GAL-05a

## GAL-05a｜公開藝廊列表、詳情及入口候選（2026-12-08）
GAL-04 最終 cba5600：contract 47889457919/job146875403964 27/27；local 47889457912/job146875404154 17/17 groups，另 47889277637/job146874767029 SUCCESS；Studio 47889457842/job146875403683 SUCCESS，完整 logs 已核對。此前 port_conflict 已通過完整重驗，不省略三次重試上限/完整歷史；GAL-04 隔離驗收完成，worker 正式部署仍 HOLD。b20ef70 新增 gallery_public_list service-only RPC、GET list public flag、12/page、精確 timestamp+UUID keyset、all/featured；沿用 existing public_detail whitelist（列表除 story），拒絕無 proof/未 approve/未發布與撤回，no-store、direct anon RPC deny。CI 47890970784/job146880796308 SUCCESS 18/18 groups，25件已發布＋3件無效 synthetic fixtures，重複時間戳、分頁、精選、撤回、安全，contract 47890970850/job146880796786 27/27。bed852f 新增 gallery.html、cat-gallery-public.css/mjs、公開詳情/分享 URL、手機2欄桌面3欄、lazy WebP、固定 aspect ratio、空/錯誤/關閉旗標、literal text/no raw JSON，隱藏→重新驗證；既有 footer/完成/收藏入口依 publicRead 顯示，另開頁避免中斷創作。新增 Chromium/WebKit 320/375/390/430/768/1280 viewport mock 測試及 25作品/分頁/精選/撤回/安全，補真 WebP decode、缺圖、弱網與空狀態；最新 CI 待查。暫時 noindex、未開複作（GAL-05b 安全投影及確認/撤回閘門）及大規模 100/1000、9尺寸/真機/目視（GAL-06/07），不加入照片/訂單/3D/AI。正式 main/DB/flags 不動；changelog.md 無法讀取，已核對官方 Data API grants/RLS 文件 https://supabase.com/docs/guides/api/securing-your-api，維持 service-only 權限與 CLI pin。其他 HOLD。

## LOG-COZY-10 | 2026-12-08 | COZY-10 product/experiment split
使用者批准 D08。來源 ee8f05a59aa85809c9faa3720c17356ea9da66a0，#47996126376 23/24 PASS；既有 frozen visual step PASS，V23-02c 67/75 FAIL。#47996126345 Chromium PASS；WebKit 1280 natural probe range=0/coverage=0，job147239779394 同 SHA 已要求重跑，不宣稱根因或通過。新增 product gate scope + separate strict HOLD workflow；原實驗門檻不改，產品仍核對完整75 study rows、core zero、releaseEligible=false。所有產品 gates 必須成功，最新候選待 CI，不合併 main。更新永久文件供交接，PR21 同檔/文件需後續協調。無 runtime/DB/pigment 變更。

## GAL-SYNC-01｜2026-12-08
Cozy Craft 已合併 main 07759d9388866bb1ad9a7478eb7bc126d11520dd；產品 CI #47997156258 24/24、Cozy #47997156238 2/2 PASS，main 合併後 11/12 workflows SUCCESS，唯一失敗為 D08 獨立 V23-02c HOLD。Gallery 原分支 eacdc3f6c2c6123002d6026c053fef8533ed2699，與 main 共同基準 ad22108d。保留雙方歷史及功能、正式公開/DB/flags 不啟用。整合後須重驗，不能以舊 CI 替代。V23-02c、COMMERCE 仍 HOLD。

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


## GAL-05b-2a-R1｜複作 RPC 語法與契約回歸修正（2026-12-08）
基準 c775b067d44fac6655d24b5ae536d200e8f7de8f。產品 #48035603122、Cozy #48035603079 SUCCESS；contract #48035603046、DB #48035603041、integration #48035603084 FAIL。contract 日誌確認單一 dollar body delimiter、25→27 函式數量；DB job147371450813 在候選 schema 安裝 syntax error at or near "$"（line 632），尚未執行資料庫功能測試。僅修正新增兩個 service-only RPC 的 $$ delimiters、64 hex bucket regex 結尾，更新固定契約 27 函式/54 delimiter 並明確檢查兩個名稱，不降低既有權限、限流、撤回或大小上限；沒有正式 DB/flag/main 變更。待新 SHA CI，通過才接 GAL-05b-3 顧客複作介面。V23-02c/COMMERCE HOLD。


## COZY-ONLY-01｜唯一顧客外觀（2026-12-08，owner 決策 D09）
正式採用 Cozy Craft 作為 CAT LAB 顧客 MVP 唯一外觀；D09 覆蓋 D08 的 Classic 預設/可選外觀條款，但保留產品與 V23-02c 嚴格 HOLD 分流。基準 aac3830eff06c85787a61f0ea2abd02190e42cda 的產品 #48045927120、Cozy #48045927099、Contract #48045927106（31/31）、DB #48045927291、整合 #48045927315 全 SUCCESS。候選移除外觀選單及偏好讀寫，舊 theme=classic 仍進入 Cozy，CSS 載入失敗保持創作可用並顯示提示；工程 legacy/共用基礎 CSS 不刪。調整 Cozy、MVP、Gallery 投稿測試的外觀假設，保留繪圖/undo/下載/收藏/授權測試。維持 feature/cat-gallery PR21 draft，正式 main/DB/flags 不動；新 SHA 完整 CI 待驗，通過後接 GAL-05b-3。V23-02c/COMMERCE HOLD。


## COZY-ONLY-01-R1｜草稿恢復驗收修正（2026-12-08）
基準 db84fa80447e2b25b2f81bdea7dc972bc9d7dbd7；Gallery integration #48064554274、contract #48064554243、DB #48064554347、original renderer #48064554210、calibration #48064554369、share #48064554230 SUCCESS。Cozy Chromium job147471038445 FAIL，完整 log 指向 tests/cozy-01-browser.mjs:110，reload 後 active canvas drawing=[]，原產品啟動機制將未收藏草稿保存至 mb-cat-v43-previous-draft 並開空白畫布，原測試錯把 reload 等同直接恢復。修正測試檢查完整 archive 左右耳/geometry/palette/title、實際點擊恢復後 pair 全等、收藏不變，補真實 CSS 8s timeout 及 archive guard。不更改 runtime 或草稿政策；新候選 CI 待驗，PR21 draft，main/DB/flags 不動。GAL-05b-3 接合盤查已記錄 PR21 comment 7517665700；待所有產品 gate 通過再改 runtime。V23-02c/COMMERCE HOLD。


## COZY-ONLY-01-R2｜緊湊完成頁首屏修復（2026-12-08）
R1 f44cd1d4ce65c1536a119eaed3bfc384c5ab4474 Cozy #48065239697 2/2 PASS（草稿 archive/恢復/CSS timeout）；產品 #48065239523 23/24，唯一 UIUX-06 job147473462797 FAIL，30/32 cases，320×568 MVP 收藏/分享在首屏外、844×390 MVP 珍珠/收藏/分享在首屏外。Cozy 提前訂製列＋NPR/珍珠堆疊使小視窗控制高度增大；修正只在 compact viewport 將訂製列放到主要操作之後（DOM/鍵盤順序一致），兩欄切換＋兩欄收藏分享、維持44px、保留正常尺寸訂製優先與提示，極小直向完成預覽略縮。原 UIUX-06 gate 不修改；Cozy test 新增 compact 四控首屏與正常尺寸訂製優先。無畫布/顏料/renderer/DB/flags 修改，PR21 draft，新 CI 待驗。GAL-05b-3 仍待全產品 gate；V23-02c/COMMERCE HOLD。


## GAL-BASE-MERGE / GAL-05b-3a｜2026-12-08
owner 明確要求先合併已驗證部分。main 07759d9388866bb1ad9a7478eb7bc126d11520dd → aac3830eff06c85787a61f0ea2abd02190e42cda 非強制 fast-forward，36 commits、產品 #48045927120 24/24、Cozy #48045927099、contract #48045927106、DB #48045927291、整合 #48045927315 SUCCESS；正式 DB/flags 不改。PR21 保留 e62386a 上的 3 個 Cozy-only commits，R2 完整驗收尚未完成，未納入 main。為不變更畫布 runtime，先獨立實作 GAL-05b-3a browser-safe drawing-only validator/GET transport：精確來源 UUID/版次、嚴格欄位及 remap palette、同耳一致、geometry/筆畫界限、原始外觀資料、950000 bytes streaming cap、no-store/omit credentials/15s abort；與伺服器 projection 對照並測試錯版、私有欄位、撤回/限流、超限。僅新模組與契約測試/文件，尚未接到公開 CTA 或 editor；原 R2 CI 保留，不以新 SHA 取代舊發布基準。待新 CI 驗收與 Cozy-only R2 gate，後續 GAL-05b-3b 草稿保護及持久來源。V23-02c/COMMERCE HOLD。


## COZY-ONLY RELEASE / GAL-05b-3b-1｜本機草稿安全交易（2026-12-08）
main 已由 aac3830 非強制 fast-forward 至 e62386a，8 套 CI SUCCESS（產品 #48072268400 24/24、Cozy #48072268755 2/2、整合 #48072268289 6/6），D09 已合併；正式 DB/flags 不改，未主動部署。308dab2 contract #48073034434 34/34 PASS、整合 #48073034474 及 DB #48073034451 SUCCESS，產品/Cozy 初次查仍執行中。新增純 browser module cat-gallery-remix-draft.mjs：獨立 UUID、嚴格 attribution whitelist、與製作 code 分離之收藏識別、先備份 current 至獨立收藏再寫 pair、已有 archive 不改、容量/配額/多分頁 storage 快照變更 fail closed；第二次寫失敗保留 active 和已存備份，不做危險 rollback。新增 contract tests。仍未接 UI/editor，尚待 CI；本機儲存 CAS 是 best-effort，非跨分頁 ACID。下一步 GAL-05b-3b-2 接合 editor/render/收藏/恢復，再 3c CTA，旗標預設關。V23-02c/COMMERCE HOLD。


## GAL-05b-3b-2 / 3c｜畫布接合與複作入口候選（2026-12-08）
3a 308dab2 5 套 CI 全綠，已 fast-forward main；3b-1 1e401fd contract35/36，重試測試固定 UUID 與已成功保留之備份碰撞（預期安全拒絕），改用不同測試 UUID、加保存後快照檢查，保留撞號保護。候選：公開 detail CTA 需獨立 remix capabilities 與作者同意，僅 id/revision URL；editor 明確確認後 GET，保留 current/previous draft，先獨立收藏備份、快照檢查、成功才載入，取消/錯版/撤回/限流/容量不足不得覆寫。local attribution UUID 與製作 code 分離，persist pair/收藏/下載，還原原作者及 render、來源標示，正常原稿保持相容。複作再次投稿暫阻擋（公開 attribution 契約未支援），不改公開旗標、正式 DB、交易、3D、顏料渲染。多分頁 CAS best-effort，非 ACID。新候選尚待 contract、browser、全產品回歸；PR21 draft。GAL-06/07/08 尚待。V23-02c/COMMERCE HOLD。


## GAL-05b-3c-R1｜雙引擎使用情境驗收候選
追加真實畫布操作、公開 CTA 兩旗標/作者授權、取消不 GET、不覆寫草稿、撤回拒絕、localStorage quota 拒絕、獨立備份、左右耳/來源/自然紋理與珍珠、收藏及 JSON 下載、重載及原 archive 保留。修正重試可重用內容/來源/render 完全一致的已備份收藏，收藏狀態比對內容編號/顯示模式，不以 identity 相同誤報已保存。新 CI 尚待；無 production flags/DB/部署。


## GAL-05b-3c-R2｜跨頁及 CSP 測試穩定性修復（2026-12-08）
8730b99 contract #48079559594 SUCCESS、DB #48079559470 SUCCESS、renderer #48079562558 SUCCESS；share Chromium job147523560429 在既有 public image waitForFunction 遇 CSP unsafe-eval 禁止，WebKit job147523561336 已通過既有 public 6尺寸後新 remix 測試第36行跨頁尚未完成即讀取 null editor。保留原 CSP，使用 locator evaluation + 有界輪詢驗證實際1024px解碼，跨頁等精確 URL + DOM loaded + editor/start 可用，成功驗收等 entry 隱藏再讀 storage。沒有降低既有功能門檻，尚待新 SHA CI；main 308dab2、公開 flags 未改。GAL-06 獨立批次可先規劃，不提前宣布完成。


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


## FINISH-B｜完成頁 UIUX 驗收修正（2026-12-10）
Owner 明確要求暫置 GAL-07c-4/07d 現有驗收，先完成剛批准之 B 方案 UIUX，再恢復一次性驗收。資料庫備份維持暫緩，未核准公開或 migration。基準 09e1313（runtime 82328d2 CI 48239843757 32/32 保留歷史，不可當新版本證據）。依已安裝 Jakub better-interface/layout/ui/writing/colors/accessibility/typography/motion 及 cat-lab-ui-quality：只調整 MVP 2D 完成頁，原 preview row 搬至作品下方、同列 compact switch、保留44px及原事件；訂製 CTA 改清楚說明並保留原 PNG/JSON 手工交接；收藏按鈕顯示未收藏/已收藏/更新/重試，成功 status 仍可供 AT 讀取，失敗/修訂提示可見，不變 save42；分享原 dialog 統合原卡片尺寸/下載/分享及獨立 JSON、既有藝廊表單（能力 flags 控制，未開不顯示），返回選項/忙碌時禁止關閉，私人管理碼、同意、重試及提交核心不改；導航輕量化。非 MVP/工程版保留。修改原測試的已變更 UI 路徑/位置並新增 DOM/可見狀態斷言；其餘資料、下載、授權、錯誤、first-screen、實機、兩引擎門檻不降級。集中 CI 待驗。不改畫布/色票/NPR/配件資料、schema/API、交易、HOLD、main、Vercel 設定、正式公開 flags；不得啟用備份或驗收直至本次修正合格。

## FINISH-B｜Owner UIUX 驗收與恢復原計畫（2026-12-10）
Owner 回報「目前UIUX通過我的測試，恢復原先驗收計畫，以及告訴我還有哪些驗收項目」。記錄為完成頁目視/操作 Owner PASS（未提供裝置、其他 D01–D10 詳細證據，非全實機 PASS）。e634540 / 48448606108 初查29/32 PASS、Cozy Chromium/WebKit FAIL、customer-regression in progress；獨立 calibration 48448606127 SUCCESS。兩引擎同一 844x390 first-screen regression：preview switches 44px、bottom 419–423 >390；保持原既有 touch/first-screen assertions，不縮小 artwork 或放寬測試。僅短橫向 <=500px 且 width>=600 恢復原 preview row 至 mainActions、matchMedia orientation changes；其餘正常桌面及直向依已驗收 FINISH-B 不改，測試確認 placement/unique controls。候選新 CI 待驗，不能沿用舊SHA通過證據。恢復 GAL-07c-4/07d/08 驗收安排（執行仍受安全門檻限制），不新增 UIUX 範圍。剩餘：最新32 jobs+calibration，migration 及13/13 hosted catalog、受限 B Preview env/HTTP/Auth/Storage、安全權限/版本/撤回、D01–D07/D09–D10 一次性真機、運作政策、明確 owner final release approval；D08 remix HOLD。備份仍暫緩且未核准略過安全門檻，需 owner 明確風險決策才可修改 actual DB；不自動安裝、設定 env、部署或合併。既有驗收證據保留，不推定 migration/env 已操作，請以 provider 現況核對。

## GAL-07c-4｜恢復驗收後的實際環境唯讀核對（2026-12-10）
Owner 完成頁 UIUX PASS，原計畫恢復。9a35151 短橫向修正後新整合 CI 48449496722、calibration 48449496693 待最終結果。實際 Supabase Cat-studio 只讀 catalog audit 13/13 PASS，manual table 已存在，原 Studio 20 tables、gallery works 1、gallery-private objects 1、manual_media 1且stored_at存在；verified 0、approve 0、publish 0、withdraw 0、auto proofs 0。不讀作品內容/管理碼，不假定既有作品為 synthetic，不刪除。ledger 僅見 gallery_schema_v1 20261209003151，manual migration ledger 未見（可能手動 SQL Editor 安裝，來源尚未確認）；不可重跑已安裝 SQL，須核對安裝來源並安全補記。Vercel env metadata decrypt=false：B branch 13 個所需 SUPABASE/GALLERY keys 均存在，同名一般 Preview keys 亦存在，production visible 僅 Supabase 三鍵、hiddenProductionEnvCount=0；值、實際 access protection、其他 preview 是否開啟尚未核實，不解密、不變更。B branch alias READY dpl_G3BYjXJXjYCiN5sNfGRgukqV1eVj / 9a35151；已存在自動部署，未主動部署。剩餘：確認無痕受保護、能力 flags與範圍、人工核驗/獨立發布/故事修訂/撤回及安全錯誤驗收，D01–D07/D09–D10 一次性實機（Owner 完成頁視覺已 PASS），DB ledger/備份（HOLD）、最後運作政策及發布核准。所有實際寫入、flags、main 保持不動。

## GAL-07c-4｜藝廊工作室核驗介面與 Preview 圖片修正（2026-12-10）
Owner 已登入工作室（先前缺 STUDIO_RATE_SECRET；本次不修改 env），回報待審核作品私人預覽不可用並明確批准此頁 UIUX 優化。基準 8d0d719，9a35151 整合 CI 48449496722 32/32 SUCCESS。實際雲端唯讀聚合確認 1 work/1 stored/1 metadata+object match/1 eligible，owner_input RPC 能回傳1筆；未讀作品文字/圖像/憑證。Vercel runtime log 查無紀錄，無實際 HTTP/console 證據判定唯一根因。既有前端等待獨立圖成功才顯示投稿圖、錯誤統一；opaque frame 自行載入 protected Preview 靜態資產可能失敗。候選改為 authenticated same-origin parent 讀固定 index+4個既有 classic script，srcdoc 離線 opaque allow-scripts/CSP 禁網路，無 owner token/管理碼、只傳 snapshot+nonce，原 renderer/尺寸/顏料不變；顧客圖完成 server hash/bytes及瀏覽器 hash/dimensions 即先顯示，獨立圖失敗仍鎖 approve/publish，明確區分授權/版本/圖片/比對問題，保留重試。Jakub CAT LAB UI Quality layout/accessibility/writing/colors/typography/ui/motion：desktop 清單/詳情雙欄、雙圖同列、mobile堆疊、狀態可讀、審核/發布分離、低頻紀錄收合、44px控制、既有色系/無新動畫。測試擴充 protected-source 403 fail-closed/重試、圖片像素比對、零 child HTTP、320/390/1280 排版與合成截圖；原安全/撤回/CI gates 不降級。候選待完整集中 CI及受保護實際 Preview 確認；不宣稱已修復真實環境。未改資料庫、env、main、公開、備份 HOLD 或新增功能。

## GAL-07c-4｜Owner 接受後台 UI／圖片失敗與讀取效能修正（2026-12-10）
Owner 接受 4543b50 審核頁 UI；實際截圖確認投稿圖正常顯示，但獨立原稿圖仍失敗，approve/publish 正確 fail-closed，不能繼續審核；回報投稿與圖片讀取慢。48451614053 最終 30/32：舊 gallery-studio-browser 未先展開新收合紀錄，補上既有操作步驟；Cozy WebKit NPR brush 390 range=0，保留所有既有 NPR 斷言重新跑，非宣布 flaky pass。現行 preview input+image 各執行 owner auth/RPC/Storage/RPC，合併新增 manual-owner-preview 走原完全相同權限、圖片 read-back hash及 post-read CAS，舊路徑保留；每次私人預覽 2->1 HTTP、8->4 provider requests，JSON bounded base64 WebP（不改圖檔品質、投稿流程或 storage）。列表 capabilities/owner-list 並行；固定同源 renderer source canonical root +4 scripts 並行預取、session memory cache，避免每次作品重新下載。原稿 sandbox 以 inert template 僅選原始 editor main 與4個固定腳本、忽略 hosting injected script、無網路/憑證、ready handshake、明確 R01-R06 診斷；原 SVG renderer 不變。真實 root cause 尚無 DevTools trace，路徑 redirect/injected script 為可確認的相容性缺口，未冒稱現場已修復。新增 synthetic natural brush、hosting injection、cache reuse、combined exact bytes/unauth/stale/foreign origin、保留獨立批准/發布/像素門檻。現有 UI 不改、真實作品不改、migration/env/main/手動部署/備份 HOLD 不動。待集中 CI 與實際 Preview 驗收，實際傳輸時間待量測。

## GAL-07c-4｜發布成功、公開藝廊 Preview 讀取修正（2026-12-10）
Owner 回報人工審核、發布成功，固定 B branch gallery.html 無法顯示作品。b80d040 / 48452961137 32/32 SUCCESS，既有 UI 維持。實際 Supabase 唯讀聚合：published works=2、approve events=2、publish events=2、verified images=2、manual_public_list items=2、manual_public_media eligible=2；確認 DB 公開列表/圖片資格正常，未讀取作品內容或修改資料。Browser tab 確認固定 B alias、藝廊頁目前未呈現作品（背景頁狀態），未取得實際 HTTP status。前端 cat-gallery-public.mjs 公開 GET 先前 credentials:omit，受 Vercel Authentication 的 Preview 可能丟失同源保護 Cookie；候選僅改 same-origin（保留 GET、no-store、redirect:error、no-referrer、無 Authorization/管理碼；Production 匿名不須登入），401/403 提示與重試。瀏覽器 regression 390 模擬受保護 Preview cookie gate、未帶 cookie 401/重試、兩引擎；其他匿名 viewport、公開關閉、撤回、分頁與圖片失敗原門檻保留。候選待 CI 及實際 Preview 再驗；不推定唯一現場根因、不改 DB/flags/env/main、不主動部署、不新增功能。Owner 審核與發布結果已留存；剩藝廊實際顯示/詳細/分享/撤回及既定安全實機驗收，備份 HOLD。


## GAL-PERF｜Owner 核准 B 藝廊效能集中修正（2026-12-10）
Owner 已確認 b00dd0e 公開藝廊可正常顯示，回報速度慢，明確授權 Turbo 四項（GAL-PERF-01~04，隸屬既有 GAL-07c-4/07d，不恢復其他 HOLD）。基準：實際 B deployment b00dd0e READY region iad1、Supabase ap-southeast-1 ACTIVE_HEALTHY，兩張已發布 WebP 10842/19248 bytes、平均15045、總30090；非圖片容量瓶頸證據，區域往返為合理推定。前端初次 capabilities→list/detail 2 個串行 HTTP；每張圖 cold 3 provider calls（RPC→Storage→RPC），no-store。未取得真實瀏覽器 timing，不能聲稱基準秒數。上輪 48454481963 30/32，兩引擎 public test failure：WebKit intercepted cookie fixture 未能進 feed，Chromium recovery 沿用 withdrawn=true 導致全圖404；改用實際 loopback HTTP Set-Cookie/401/retry/無 owner credential regression，保留舊匿名/撤回/flag-off/批次斷言，不假造通過。
候選：vercel.json 單區 sin1（B 分支自動 Git Preview；不改 project settings 或 main，包含 studio/gallery functions；依 Vercel region docs https://vercel.com/docs/functions/configuring-functions/region，無新資源/升級）；新 public bootstrap GET 合併 capabilities+list/detail，disabled/invalid fail closed 不查作品，原 routes 保留。B public bytes process-local LRU max64/8MiB/TTL60s，key=provider+immutable key+hash，僅 cold SHA/RIFF/post-read CAS 成功後存；每次 hit 仍 fresh DB eligibility RPC，未公開/撤回/關 flag 不能命中；no-store、私有 bucket、無公開 URL/CDN、無私人原稿或 owner token、無 persistent browser cache。Cold仍3 calls，warm1，首次2->1 HTTP；無 instance 命中保證；既有已下載副本與最後查驗到 response 的競態不可追回。首屏2(手機)/3(桌面) eager、第一張高 priority、其餘 lazy；靜態 Skeleton、固定2:1，保留12/page 60 DOM cap；visibility/pagehide clear 與 pageshow/visibilitychange 共用一次 fresh bootstrap，無 stale 作品。Server-Timing (gallery dur/cache hit/miss)、隔離 real loopback provider count/timing、雙引擎 protected cookie/首屏/flag off/撤回/scale 及原安全 regression；目標首圖1.5s、首屏2s、warm1s，尚無 hosted 時間證據。已存在兩件作品保留，不做實際資料變更、migration、公開 flags、備份（HOLD）、新付費服務或正式發布。待新 CI、Preview sin1 確認、實際 cold/warm 首屏量測、詳細/分享/撤回及原一次性實機驗收。

## ECO-01–05｜Owner 核准永續營運候選（2026-12-10）
Owner「一次完成 ECO-01 至 ECO-05，再恢復原先正式驗收」。Turbo 實際速度 Owner PASS、sin1 READY；基準 bbc12f5 CI 48461257366 30/32，兩引擎 public/protected Cookie 已過但 artwork UI 測試將 skeleton .work 誤計入 getComputedStyle，僅限定 #cgGrid 真實卡片，不放寬尺寸/像素條件。ECO-01：manual caps imageBatch、viewport IntersectionObserver rootMargin180、單併發、24ms聚合、mobile最多4/desktop6，GET image-batch 1–6 unique id/revision、每圖256KiB、總 raw<=1.5MiB，單圖保留；非公開404不 fallback、429/401/403/404不 fan-out、其他錯誤有限單圖 fallback；取消/換頁/隱藏撤銷 object URLs；無永久客戶快取。每項 fresh RPC + immutable SHA bytes + 批次末再次查驗（包含 hit），不把 batch 當單次 DB RPC；單圖原 warm=1 cold=3。ECO-02：同 instance 相同 key/hash pending bytes promise 合併，16 unique cold cap、原64/8MiB/60s cache，權限不共用。ECO-03：可信 Vercel IP HMAC、600 weighted units/60s、2048 buckets、429 Retry-After，僅 B public read，無 DB 限流額外查詢；無 header 不共用匿名桶；非全域、非費用硬上限，Vercel read-only 確認 default Firewall、未改 project-wide/paid 設定。ECO-04：owner read-only operator SQL 統計容量/待清理候選，明確非可刪資格，無刪除/排程/DB migration。ECO-05：Studio 收合資源區手動查詢 owner-resources，既有 active owner RPC 保護，只傳本 instance cache counters，帳戶真實 usage 未取得、提供平台入口及50/70/85/95%人工警戒。隔離測試加入 batch exact bytes/404/limit/roles/10 cold concurrent coalescing/50及100並行/withdraw、10000 B SQL metadata-only fixture（rollback；非實際物件或人工證據）、10000 browser 前120抽樣與原100/1000完整遍歷；雙引擎真實 loopback protected cookie/batch/429。尚未取得新 CI 結果、實際 hosted p95/帳戶額度，不宣稱通過或固定降費。無新增服務、費用、DB 寫入、env、正式 flags 或 main 修改，備份及其他 HOLD 原狀。完成集中 CI/受控 Preview 效能確認才恢復原 GAL-07c-4/07d/08，原 gate 不省略。

## ECO｜集中 CI 阻塞修正（2026-12-10）
547610c / 48464411752 最終 29/32；獨立 Studio 48464411667 PASS。database job 148872642496 實際已通過 B 9 tables/38 RPC、batch bytes/roles/withdraw、10 concurrent cold reads 286ms且 Storage=1、50 concurrent batch 143ms、100 concurrent batch 320ms（隔離單圖，非 hosted）；cold/warm/bootstrap loopback 12/3/6ms。10000 B fixture 因 UNION ALL actor text→uuid 型別錯誤中止，尚未取得萬件及後續舊 scale 結果；明確 cast UUID，保留原 rollback/順序/權限斷言。雙引擎 jobs 148872642610/148872642824 原投稿、人工核驗、六 viewport 公開單圖通過，但 protected batch 第一圖 decode timeout；gallery.html CSP img-src self 未允許新 blob object URL。候選僅 img-src 加 blob:（script/connect/default 等不變，不允許 data: 或外部來源），保留 protected cookie/實際圖片 decode/429 no fanout 測試；新增 CSP assertion、600 weighted units 限流/零 provider read/恢復真實 loopback 測試。新 CI 尚待結果；不省略安全門檻或重跑正式資料，不改 main/env/DB/flags、備份 HOLD。不新增功能。

## GAL-07d｜Owner 集中實機驗收回報與 GAL-08 交接（2026-12-10）
Owner 於對話明確回報最終實機驗收：D01 手機直向/橫向、D02 畫筆/油漆/橡皮擦/復原/縮放、D03 自然顏料/珍珠、D04 收藏/PNG/JSON/恢復、D05 投稿/授權/管理碼、D06 工作室雙圖核驗/審核/發布、D07 藝廊載入/詳情/分享/返回、D09 網路中斷安全重試、D10 作品管理/故事修改/撤回、ECO 營運資源統計，全部 10/10 Owner-reported PASS。D08 remix HOLD，不列入分母，不宣稱 PASS。設備型號/OS/browser version/viewport 及逐項測試截圖未提供，不能推定已覆蓋所有實際 iOS/Android/desktop 或獨立安全負向；保留 Owner 功能驗收結果，不要求無理由重測已確認項目。
Runtime SHA 0d27da06c55989c9bcf4a2b64b6c5aba5ab46bfb，CI 48465974317 已完成 SUCCESS 32/32，DB job 148877979822 PASS，B 10000 metadata SQL first/deep/featured rollback、10 concurrent cold 294ms / 1 Storage read、50/100 single-target concurrent batch 228/484ms，隔離環境非 hosted latency；兩引擎 jobs 148877980031/148877980106 batch/Cookie/429 no fanout、1000 complete/10000 browser sample、60-card cap、原畫面回歸 PASS。Vercel 固定 B alias READY dpl_GRu3c7oWg1LJT6hcSkwTFwtTnGfr 同一 runtime SHA sin1；production alias READY dpl_CMn3njEisH5yhhwqBft7GjUpMnd4 / main be20399c2d2867057a10d7f0da538a3f3eae0295 iad1，未修改。實際 Supabase bbcnzswbsjbssdtjjitt 再次執行同版 manual catalog preflight 13/13 PASS（9 tables/38 RPC）；目前 aggregate works=2/published=2/approval events=2/publication events=2/private objects=2/auto proofs=0，withdrawn=0/withdraw events=0/revise events=0。D10 Owner PASS 保留但獨立雲端事件證據尚無，勿以 aggregate 反推已執行完整 hosted withdrawal/revise journey。未讀作品/秘密/管理碼。Migration ledger 僅 gallery_schema_v1 20261209003151，manual schema 已存在且 audit PASS，安裝來源/ledger 尚待核對，不重跑 SQL，不偽造歷史。
ECO 開發封存；GAL-07d 使用者回報完成；轉入原 GAL-08 發布準備。十門檻狀態（tests/gallery-release-gate.mjs assessReleaseB）：ci PASS；cloud-catalog PASS；cloud-identity provider alias/ref/SHA 已核對但實際 endpoint 受限存取與 env scope/value 未獨立驗證；manual-review / hosted-e2e / physical-devices 有 Owner 10/10 報告及隔離證據，保留尚缺 hosted negative/withdraw trace、裝置證據等限制，不捏造正式 gate PASS；production-disabled 須重新實際 probe；cloud-recovery HOLD/BLOCKED（Owner 先前暫緩基本備份，非完整跨專案 DR，未授權略過）；operations-policy 已有 ECO 建議及既有同意/撤回機制，尚需 Owner 確認正式商用方案/保存/費用及緊急停止政策；production-approval 尚未取得。不得因 Owner 實機 PASS 自動合併 main/開公開旗標。無 DB/環境變數/正式部署/費用/資料刪除，所有其他 HOLD 維持；本批僅文件封存，須以 compare 證明 runtime 不變，CI 證據仍綁定上述 runtime SHA。


## CAT-ACCOUNT 批次 A 接續（2026-12-10 Asia/Taipei；IN_PROGRESS，非完成）
Owner 明確核准 CAT-ACCOUNT-PLAN-v1.0.md 的 ACC-01~07，SCOPE-ACC-01 為 SCOPE-B-01 的有限例外，其他 HOLD 不變。main be20399c2d2867057a10d7f0da538a3f3eae0295；GAL-08 PR #23 draft、未合併，基礎 ff0e84893713756be9e4a893cb1532b808289206，與已驗收 0d27da06c55989c9bcf4a2b64b6c5aba5ab46bfb 僅五份 Markdown 不同。CI 48465974317 32/32 為既有 PR 紀錄，當次 connector 首頁重讀 30/30 SUCCESS；Owner 10/10 保留。正式 GAL-08 發布 gate 仍未全解除。新獨立 feature/cat-account 分支；不修改 B 候選或 main。
ACC-01 IN_PROGRESS：新增 cat-account-auth.mjs、tests/account-auth.test.mjs（server-only 身份基礎，未接 API、UI 或 flags）。本地 Node v22.16.0 使用合成 provider/session fixture 執行 node --test tests/account-auth.test.mjs：8/8 PASS，非真 Auth 或 DB 驗收。預期 blob SHA 95a32a39e6f1c187edd3bb351c24b7891f61bf81 與 5bddfe4221083c70871a02a21e62d41582117011；推送後核對。ACC-02 IN_PROGRESS（唯讀 preflight，未實作 migration）；ACC-03~07 PLANNED。Cat-studio hosted ref bbcnzswbsjbssdtjjitt ACTIVE_HEALTHY ap-southeast-1；SELECT catalog/count：cat_account_items 不存在、auth.sessions 存在、9 gallery tables/38 functions、0 未開 RLS gallery tables、0 anon/authenticated 可執行 gallery functions、3 works、1 auth user/1 active studio member。未取得實際 signup/email confirmation/redirect/SMTP/限流設定，不宣稱已核驗。
現有 api/studio.js 以 /auth/v1/user + active studio_members 驗證；帳號模組不授予 Studio 權限。Gallery guest credentialHash 在 server，現有 SQL manage_read/revise/transition/rotate/stage/manual reserve/stored/upload_gate/metadata/revise_story 等需完整盤點與同交易 ownership 鎖；不能先認領再以舊 RPC 繞過。此輪未安裝正式 migration、未建真實帳號、未開 signup、未改 SMTP、flags、正式部署或費用，不重新啟動 HOLD。隔離環境無 git clone DNS、Supabase CLI、Docker 或 psql；無真 local Auth/DB/migration/race 證據。下一步仍是批次 A：完成 session/callback/UI、CLI 建 migration、原子 claim/所有舊路徑拒絕及真隔離測試，之後集中 CI；不先進批次 B，不要求 Owner 零散實機驗收。完整規格以專案來源 CAT-ACCOUNT-PLAN-v1.0.md 為準。


## CAT-ACCOUNT 批次 A｜ACC-02/03 ownership candidate（2026-12-10 Asia/Taipei）
基準 feature/cat-account 5e8a361185296cd2c69a4f616ac4f5068bf481c7；main be20399c、GAL-08 #23 ff0e848 draft 保留。唯讀檢查 hosted 16 條管理碼相關 RPC（submit/revise/transition/manage_read/metadata_input/rotate、五條 stage、五條 manual）：repo 與 live prosrc 16/16 一致（CRLF/LF、邊界空白正規化），5 條 stable read；既有 service_role 無 auth.users / auth.sessions SELECT 或 UPDATE，postgres 有所需權限；已確認 auth.sessions.id/user_id/not_after 與 auth.users 確認/刪除/封鎖欄位存在。Supabase 官方 session docs 透過 connector 查閱，logout 移除 session；公開 changelog URL 不可讀，實際 provider 設定仍未確認。
新增 docs/ACCOUNT_DB_CANDIDATE.sql（僅 review candidate，非正式 migration；先核對既有 16 個 function body hash，否則 fail closed）：單一 cat_account_items 唯一 gallery_public_id、auth.users FK RESTRICT、私有 V4 950000 bytes 候選限制、RLS/最小 grants；claim audit append-only；private schema narrow session_valid SECURITY DEFINER 例外（不增 Auth table grants，只驗指定已確認 user/session、row SHARE locks、回傳 boolean；public wrapper invoker 僅 service role）。claim 原子 transaction 以 per-work advisory lock + gallery_works FOR UPDATE + UNIQUE 保證單一 ownership；16 個原 guest RPC 同一 advisory guard，包括五個 stable read 改 VOLATILE 以取得鎖；transition 僅 guest withdraw/revoke-remix 加 guard，moderation 不改。保留既有管理 hash，不冒用其授權會員。錯碼/他人已綁定 generic not_found；同帳號重送、audit/request 去重；重用 gallery_rate，domain-separated HMAC actor/IP bucket，10/30 每小時候選門檻（待 API 驗證）；失敗以 JSON error 回傳確保 rate counter commit。尚無公開 claim route 或 UI。未確認所有 DB runtime/lock/ACL/negative/rollback；不得安裝此候選或真正認領直到會員管理與安全回退通過。
新增 tests/account-ownership-local.mjs：使用既有 CAT_LOCAL_STATUS、嚴格 loopback API/DB 限制、空 Gallery、真 local Auth fixture、兩帳號競爭認領、16 guest RPC deny、browser role deny、claim vs rotate/withdraw/revise、logout；尚未執行（本環境無 Supabase CLI/psql/Docker），不是 PASS。生成時 16/16 source guard patch 可逆性字串檢查（除 guard 與必要 volatility 不改原 function body）通過；這不是 SQL 語法/DB/CI 測試。下一步：完成 ACC-01 session/callback/login UI 與 ACC-03 claim API/UI，將 candidate 用 CLI 生成實際 migration，隔離 apply/rebuild/rollback 與上述 test、rate/錯誤及同批 CI；安全檢查未完成不進批次 B。既有 32/32 CI 只適用 GAL-08 runtime。不改 main/B/正式 DB/Auth/SMTP/flags，不主動部署、不新增費用或 HOLD 工作。

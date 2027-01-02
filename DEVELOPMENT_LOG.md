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


## CAT-ACCOUNT 批次 A｜ACC-01/03 BFF 與顧客入口候選（2026-12-10 Asia/Taipei）
基準 ACC 8352e25cbeb9a252387dedcfe00177d63cd2730f；main be20399c、B ff0e848、#23 draft 未變。新增 cat-account-api.mjs、api/account.js、account.html、cat-account-client.mjs、tests/account-api.test.mjs。沿用 Supabase REST Auth（無新增 SDK／依賴），CAT_ACCOUNT_ENABLED / CAT_ACCOUNT_SIGNUP_ENABLED 預設 OFF，固定 CAT_ACCOUNT_ORIGIN HTTPS（exact origin/redirect /account.html，無任意 next），POST JSON 同源檢查，no-store/no-referrer；獨立 __Host HttpOnly Secure SameSite=Lax cookies，provider JWT 驗證＋cat_account_session_active 查核。PKCE signup/recover 同瀏覽器 verifier cookie 15 分鐘，callback 一次性 code，清除 URL；recovery access 獨立 cookie 最多 10 分鐘，不可作一般會員 session；reset 後 scoped logout。沒有 localStorage/sessionStorage token；Web Locks 序列化 session 操作，無 Web Locks 時不自動 refresh，需再改善過期會話 UI 與跨頁/多分頁競態。顧客畫布原檔未改，account.html 未掛首頁入口（ACC-05），回呼保留原本地草稿機制待實機確認。
claim API 重用 credentialHash 與現有 UUID.token 格式、server-derived identity、HMAC domain-separated actor/IP bucket、嚴格 projection；production wrapper claimReady:false 硬關閉，沒有額外正式 flag 或公開認領能力，直到 ACC-06 會員管理/撤回/安全回退完整驗收。auth cookie 30 日候選上限（JWT 仍由 provider 檢查），密碼新建 12 字元、最大 256 bytes；寄信非枚舉通用回覆，provider mail/rate/confirmation、PKCE/callback/reset、cookie 限制/多分頁/CSRF 必須真 local/hosted 驗證。Supabase 官方 SSR advanced guide/PKCE 流程已查閱；現有 SMTP/signup/redirect/rate settings 未確認，不啟用或調整。
測試檔新增 10 個 Node synthetic handler tests（未執行，不能稱 PASS）；真 local Auth/Mailpit/SQL 尚未執行。環境 Node 22.16.0 存在，但無 supabase/psql/docker，無法隔離 DB。ACC-01/03 IN_PROGRESS、ACC-02 IMPLEMENTED_UNVERIFIED；下一步完成實際 CLI migration、隔離測試與批次 A 集中 CI，修正尚缺過期會話處理、cookie 競態及 Auth/DB 失敗情境，之後才進 B。沒有正式 DB/Auth/SMTP/flags/部署/費用變更，所有其他 HOLD 維持。


## CAT-ACCOUNT 批次 A｜集中隔離 CI 候選（2026-12-10 Asia/Taipei）
基準 68aaea86cb2e02b62eb005f9592de5cd1c55a882；修正 logout recovery-only 確認、重整恢復重設畫面、過期 cookie 清除入口、關旗標時允許已配置同源 logout；新 account.html response headers no-store/no-referrer/nosniff/frame-ancestors none，Vercel 只加入 account function bundling，未主動部署。Test-only explicit allowLoopback 僅允許 exact http://127.0.0.1:54321；production wrapper 不傳此參數、不從 env 開啟。SQL 候選拒絕非 READ COMMITTED transaction isolation（防 advisory lock 後 stale snapshot 讀到未認領），不更動其他 Gallery SQL 原始檔。集中新增 .github/workflows/account-a.yml 使用既有 pinned CLI v2.79.0 + checksum、既有 runner local stack startup；生成真正 CLI 命名 migration（temporary runner artifact，尚未安裝正式或提交 migration）、基礎 schema、候選 transaction rollback/apply、真 local Auth/REST/DB concurrency/16 RPC deny、Mailpit signup verify/PKCE replay/reset/logout/refresh。僅合成資料、無 hosted writes、無正式 SMTP，artifact 只 SQL。合成 Node tests 現為 8+13；所有新 tests 尚未取得本次 CI 結果，不宣稱 PASS。新 local workflow 只 feature/cat-account 路徑觸發，既有 B 完整 CI 保留至 ACC-07，同時不可降低回歸；尚缺獨立 rebuild、跨裝置/browser、完整 RLS/ACL、rate limit 等實際驗收，若 CI 失敗先修真正 blocker。ACC-01/02/03 均 IMPLEMENTED_UNVERIFIED（claim runtime hard-off 直到 ACC-06），不進批次 B 直到批次 A 安全門檻實證。main/B/正式 DB/flags/公開 signup/SMTP/費用、其他 HOLD 不變。

CAT-ACCOUNT 批次 A CI 初始 workflow 生成發現 Python replacement 被字串插值污染（e54049f），已修正為單一 local startup / TOML 編輯區塊；初版不作驗收證據。未改任何測試斷言或正式設定；以修正後候選 SHA 的 Actions 實際結果為準。

## CAT-ACCOUNT 批次 A｜CI 根因修正（2026-12-10 Asia/Taipei）
573f48aedb45ccefddb7e7f4b252ed22aca23b73 / CI 48527742012 / job 149086824320 已完成 FAILURE。完整 log 確認 Node 21/21 PASS、0 fail/skipped；pinned CLI、fresh local stack、CLI migration new 和既有 base schema 安裝均 PASS；候選 pre-commit rollback 執行時 SQL parser 拒絕 claim_budget 的 IF n>CASE...END THEN（LINE 157 syntax error at end of input）。認領、Mailpit 及 migration artifact 尚無 PASS。修正 CASE 比較式括號，保留原 10/30 限流；test SQL 透過 stdin，避免 command failure 印出 DB URL / 全部 SQL；原 repeatable-read negative 改驗證精確 account_isolation_required（不放寬斷言），加上真 DB 10 次錯碼後第11次拒絕、有效碼也不可繞過的測試。新候選需重新執行集中 CI，不能移植舊 SHA 結果；仍未完成獨立重建、全 Auth/DB/role/race/hosted gate。不進批次 B、不改 main 或 GAL-08、正式 DB/Auth/SMTP/flags/費用和其他 HOLD 不變。


## CAT-ACCOUNT 批次 A 驗收封存／批次 B 啟動（2026-12-10 Asia/Taipei）
實際 main be20399c2d2867057a10d7f0da538a3f3eae0295；GAL-08 #23 draft 未合併 ff0e84893713756be9e4a893cb1532b808289206；ACC base ebb31cb7924b61e9ae8df1f47442abeb65f576f9。CI 48528857212/job149090690703 SUCCESS，完整 logs 21/21 Node pass、0 fail/skipped；真 isolated Supabase Auth/REST/DB，16 legacy guest RPC deny、two-account atomic claim/retry、claim vs rotate/withdraw/revise、wrong-code 10/account cap、logout denial、Mailpit signup/PKCE replay/refresh/recovery/password reset/old password denial PASS；pre-commit rollback/apply 成功；CLI 實際建立 20261210104959_cat_account.sql，artifact 16397522563（zip digest sha256:ddd20747df01e8c81dd161e446c685807a851a2dd3d224cb6b4769ed8c0aeefd）。上述 PASS 僅 A 該 SHA 隔離範圍；ACC-01/02/03 整體仍 IMPLEMENTED_UNVERIFIED（跨裝置、獨立 rebuild、hosted／SMTP／完整 role/race、最終安全回退及 owner release gate 尚缺）。依批次 A 核心隔離證據開始 B，不冒稱正式功能完成。
ACC-04 IN_PROGRESS：新增 docs/ACCOUNT_PRIVATE_CANDIDATE.sql（review SQL，待 CLI 生成名稱，保持已驗 A SQL 原樣）、cat-account-private.mjs、BFF save-private/import-one/update-private/list-private/detail-private、5 項 synthetic contract tests。私人 V4 嚴格沿用 validateDesign，snapshot/hash/自然或純色/珍珠原值；不製造 Gallery rows/images、每帳號 30 私人收藏 quota（已認領作品不計），既有 inline 950000 bytes 限制（DB JSONB textual size 同步檢查，可能比 canonical 稍大，超量 413，保留本機資料）。每次 save/import 明確 request id，獨立合法相同設計不去重；update CAS + request receipt append-only，owner lock 序列化 quota。list 僅 12 metadata rows + lookahead，穩定 created_at/id cursor 保留微秒，detail 按需傳 V4；owner/session transaction check；RLS/revoke browser role，僅 private snapshot 欄位 service UPDATE，不授權更新 owner 或 gallery FK。私人 render 欄位為必要設計快照，不新增圖片或即時同步。暫時 privateReady:false 硬關閉（production wrapper 不變），會員投稿、畫布保存分流、單件 local import UI、MY CATS、會員管理/安全停止仍未實作；不稱整批完成。
集中 CI 原 account-a workflow 改為 workflow_call + workflow_dispatch，原 assertions 不變；不再每個 B 小改動觸發 A；B 完成時合併調用原 A + B SQL/API/browser regression，ACC-07 exact SHA 全量。新 B tests 未執行，仍待真 DB、併行配額、跨帳號、容量和 CAS 驗證。Supabase 官方 Data API grants/RLS 文件已核對；changelog.md 無法讀取。正式 DB、Auth/signup/SMTP、flags、部署、main/B、其他 HOLD 及費用不變。

ACC-04 追加真實 local BFF/Auth/DB 測試 tests/account-private-local.mjs（待 B 集中 CI 掛入；先 A 再 CLI-generated cat_account_private migration；pre-commit rollback、RLS/column grant、兩 session V4 筆畫與 render round-trip、跨帳號、重送、CAS race、30份 quota race、12/12/6 分頁、Gallery count 不變、scoped logout）。未執行，非 PASS。修正 seq 上界與 render constraint null handling；Vercel explicit includeFiles 補 private module，未部署。下一步仍是 ACC-04 畫布與投稿分流、ACC-05/06；保留硬關閉與所有既有驗收。

## CAT-ACCOUNT 批次 B｜ACC-04/05 前端候選（2026-12-10 Asia/Taipei）
基準 3697ac8616888b94d93e212afe81d40170395ac9，ACC draft PR #24（base feature/cat-gallery-b）已建立未合併；main be20399c2d2867057a10d7f0da538a3f3eae0295，B PR #23 不變。2a823b6df90cee3c7ba6d9c9cd1d5a97838878b2 新增 verified session context HMAC（非認證憑證、不含 user ID；privateReady 測試旗標才回傳），private API 必須在 Auth 驗證後比對 marker，避免舊分頁換帳號後誤上傳；登入/登出/重設/驗證 BroadcastChannel 無個資通知。新增 stale-context local negative test，待集中 CI。cf8896b134193c81cb4c63d3fa60c26cb56574c7 新增 cat-account-collection.mjs/css 與 index 最小掛載（MVP 2D、非 admin/manual preview，capabilities.private=true 才顯示）。原 guest 收藏 handler 保留；已知登入時明確收藏先嘗試本機保存，再獨立雲端保存提示、記憶體同請求 retry / item seq CAS；單件本機匯入保留原件，不自動上傳；舊收藏未記錄 render 時明示 natural+pearls，remix attribution 不擅自丟失。帳號收藏 12 筆摘要、最多60 DOM，單件按需 V4，沿用既有 snapshot renderer 產生本機 SVG blob，背景/離頁清理、跨帳號重新檢查；不新增公共圖。雲端可明確下載或確認後開啟為此裝置副本（清楚提示會留在裝置，不是直接編輯原雲端 item），同頁明確保存可更新當前 item。補上 modal 確認前後 session/epoch 比對及 canvas reset revision，避免非同步回覆連錯畫布。原本第一次大型 connector 呼叫超限，已拆分提交且核對遠端 readback，沒有覆寫 main。
未完成：跨頁/reload 後不確定請求的 idempotency、跨裝置直接編輯原 item、可恢復 session 與完整 account page/首頁入口/所有 Gallery 狀態、會員投稿原子綁定、管理/撤回與停用回退、真雙引擎/DB 集中驗收。以上 ACC-04/05 仍 IN_PROGRESS，不稱 PASS；ACC-06 PLANNED。已驗 A SHA/CI 保留；未重新啟動小批全量 CI。production wrapper privateReady/claimReady 維持 false，無正式 migration、Auth/SMTP/flags、部署、main 合併、費用或 HOLD 變更。下一步集中會員投稿及管理整合，再 B CI。


## CAT-ACCOUNT 批次 B｜會員投稿及管理候選（2026-12-10 Asia/Taipei）
基準 d1363505916c24696c11dcf084665416f2d133c4；ACC PR #24 draft / B PR #23 draft / main be20399c2d2867057a10d7f0da538a3f3eae0295。598c107c64eade64f8ba3a9b459ea115c25de1a1 新增 docs/ACCOUNT_MEMBER_CANDIDATE.sql：依序 A → PRIVATE → MEMBER review SQL；尚未 CLI 編號/安裝。會員新投稿與唯一 ownership 原子交易、保留既有私人 item ID，提交前驗 owner/session/CAS/相同 V4+render；同 request replay 及不同內容拒絕，獨立作品不以 hash 去重，原 Gallery IP 3/day、1000 capacity 與 revision schema 保留。新 member work management_hash 為 DB 隨機未發行 sentinel，絕不傳給客戶、不用舊 hash 取得會員授權。窄 private definer submit（service only，empty search_path，session/owner/seq check）是唯一私有 item → gallery FK 轉換路徑，維持 service_role 無該欄位 UPDATE；receipt RLS/append-only。會員 read/withdraw/三個 manual image RPC 複用既有條件，無 Studio 授權；統一 12-row metadata list 不含 V4/secret。c23283dd8df49d349d8762927d783b201e2b81d6 加會員故事修訂，V4/render/consent false immutable、原 media readback/hash/key、同圖重用、保留 published 直到獨立審核發布、20/day revision cap；guest guard 追加同 work row lock，A 原檔不改。第一次故事候選工具組稿 anchor 不符未推送，已重做並核對 readback。
83247733556dac6617bc432efa04f5e981124c13 新增 cat-account-member.mjs 與 BFF 明確 allowlist：list-account/manage-member/submit-member/image-member/revise-story-member/withdraw-member；verified session context、原 Gallery 同 scope IP HMAC、沿用 sanitizeManualImage、create-only private Storage/readback/原 manual review，會員不經 guest code、不能 approve/publish。memberReady 預設 false；只有受控 fixture true 時，在 CAT_ACCOUNT_ENABLED/Gallery intake OFF 仍保留登入/復原、查詢/撤回，禁止新保存/認領/投稿/故事/圖片，正式 wrapper 不變，尚未達可用回退 release。Vercel includeFiles 加既有模組，未部署。新增 tests/account-member-local.mjs 擬在 A/private 後 CLI 產生 member migration、隔離 rollback/apply、雙 session submit race、原 item 保留、外人拒絕、private image readback、故事同圖/重送、停用後撤回；尚未執行或掛入集中 CI，未驗公開版本/owner publish/browser/全 legacy race，非 PASS。
ACC-04/05/06 IN_PROGRESS：仍需把會員投稿表單與統一 list/management UI 接通，處理原 item 跨裝置編輯及不確定重送、完整會員/訪客/owner publish regression、關旗標 UI、safe rollback。下一步先完成 B UI 與集中 CI（原 A assertions 保留、B/C exact SHA 重驗）。不改 main、GAL-08、正式 DB/Auth/SMTP/flags/部署/費用或其他 HOLD。文件與 PR 已同步記錄上述候選，未聲稱正式或整批通過。


## CAT-ACCOUNT 批次 B｜前端候選及集中 CI（2026-12-10 Asia/Taipei）
基準 e68422a63203ca02627a60428b5f5720c27040f6；PR #24 draft / #23 B draft 不合併，main be20399c2d2867057a10d7f0da538a3f3eae0295。7df2705c1645c4893f8ebcc70757a6fdc7874f24 補會員 snapshot-member（本人/session/CAS/strict V4/hash；無 guest hash）、mediaReady、claim context，Gallery 共用 makeSubmission，不生成 guest 憑證給會員。33dd718fb6585193df5e9d690ee52baadeb0dd70 接通 unified list-account、狀態與舊版仍公開文字、管理/故事 consent/CAS/withdraw、私人原 item 編輯（保留 id/expected；開啟時明確本機草稿替換提示）、按需下載及缺圖補傳；新增 session-mode 分辨 guest/member/expired，Web Locks refresh，拒絕過期 session 走訪客投稿。79b053bf32d276f45b297519ead455471e096469 沿用現有 Gallery 分享表單：會員 explicit consent → frozen submission/image → atomic member submission → read/manage media readiness → exact image upload；不生成、不展示、不要求保存 guest code。Guest 原流程不變、完成提示可日後認領。單 tab sessionStorage 重送日誌只存 SHA256(context+action+input) 和 request UUID；不存 token、context 本身、設計、Email 或故事；同內容/同會話重送沿用 id，差異先確認；斷網/關頁結果未確認，查 MY CATS，不假報成功。10afe969ae7a10113e7e5e39850d3417b6c894f1 補 claim member view context、canvas-account guard、跨 tab auth 通知、session-mode 真 local assertions、member snapshot/缺圖驗證、definitive failure 清 retry。已確認上述 GitHub 實際 commits，尚無新 runtime PASS。
集中候選 c4cf47887ab52736366303304eeb5c376d93601b；CI 48544449351（實際 queued）。account-b.yml 僅變更 workflow file 時自動觸發、可 dispatch/call；保留 A 原測試並加 B private/member CLI-generated migrations、真 local DB/Auth/Storage/重送/ownership/stop withdrawal、Node contracts；原 gallery-contract/local-stack/render/share + Cozy 雙引擎回歸；新 tests/account-browser.mjs 雙引擎合成 fixture 測 save retry、原 item CAS、member consent/no guest code、管理/撤回、320/390/橫向/桌面、切換帳號 UI 清除。原 share/manual browser fixture 明確 mock account flags OFF，不放寬原斷言。C 才執行整套 product regression + T01–T15 exact SHA hosted/實機 gate；本輪尚無測試完成結果，不移植 A PASS 為 B PASS。
ACC-04/05/06 候選實作已串接，狀態 IMPLEMENTED_UNVERIFIED；若 CI FAIL 依實際日誌修根因再重驗。尚需核驗：非相同瀏覽器/session 的不確定重送只能先從帳號清單確認（不是跨裝置持久重送保證）；歷史 local 無 render 預設明示；現有 remix provenance 不擅自移除；會員回退必須以完整 ownership-aware 安全版本驗證、所有原已公開/owner/guest legacy 回歸需實證、正式 SMTP/hosting/商業合規未確認。首次真認領前全部 release gate 不可略過。production wrapper claimReady/privateReady/memberReady 仍 false，未安裝正式 DB/改 Auth/SMTP/flags/部署/費用/其他 HOLD；不進 ACC-07 發布前驗收直到批次 B 取得實際核心驗收證據。


## CAT-ACCOUNT 批次 B｜集中 CI 首輪 FAIL 根因與修正（2026-12-10 Asia/Taipei）
候選 c4cf47887ab52736366303304eeb5c376d93601b / run 48544449351 完成 FAILURE：7/9 job success、2/9 failure。account / account-a（149144756789）真 local Auth/DB/Storage 成功，21+11 Node tests 無失敗/skip，實際 CLI 建立 A/private/member SQL；ACC-04 private save/import/CAS/replay/cross-account/30 quota race/12-page/unchanged Gallery/scoped logout PASS；member atomic submission/replay/retained item/private media/immutable story/foreign denial/emergency withdrawal PASS。Gallery contract/DB/render chromium+webkit/share chromium+webkit jobs success。兩個 Cozy job 149144756167/149144756404 都因 tests/cozy-01-browser.mjs:94 既有 assert(!requests.some(r=>r.method==='POST'||/cat-preview-3d.*\.js/.test(r.url))) 在四種尺寸失敗；各自 MVP flat/natural cross-engine stress 最後仍 PASS。根因：新增首頁 mountAccountCollection 啟動時使用 POST capabilities，即使功能關閉也產生 POST；不是資料庫錯誤或瀏覽器繪圖缺陷。
2d4b6a0c881e39102ae20a87a7cb156e35146961 修正：account capability 公開無副作用 GET（credential omit/no-store、無 Auth/RPC/Set-Cookie、拒絕非 canonical Origin/cross-site、GET 只限 capabilities；舊同源 POST 保留相容；status/session/所有寫入仍 POST + exact Origin）。兩個 client 用 GET capabilities；Cozy fixture 明確驗 GET only、無 body、功能 OFF，保留原零 POST、無 3D、其餘原 assertions；member browser fixture 也驗 GET only，Node 新增 GET/POST 隔離、disabled/active/cross-site/未授權 GET actions/no provider calls。6 檔案已 readback 確認，未執行修正版 CI 前不得宣告 PASS。此次集中重驗全部 9 jobs 同候選，無放寬標準、不僅重跑既有失敗 SHA。ACC-04/05/06 仍 IMPLEMENTED_UNVERIFIED，等本次 B CI 結果；ACC-07 PLANNED。main be20399c2d2867057a10d7f0da538a3f3eae0295、B PR #23、ACC draft PR #24 未合併，正式 DB/Auth/flags/Vercel/費用/HOLD 均不變。


## CAT-ACCOUNT ACC-07｜B 核心驗收完成／C 集中隔離驗收（2026-12-10 Asia/Taipei）
B 修正版 b3ef0da98581587ca1df955dd0c670da31652ce3、run 48545884880 9/9 SUCCESS，全部 9 job 已完成。account 149149801609：22+11 Node tests PASS/0 fail/skip；CLI 三個 migration，實際 local Auth/Mailpit/DB/Storage、private quota/CAS/claim/ownership/member management/stop withdrawal PASS，artifact 16405713098。Chromium/WebKit member browser 149149801774/149149801906、Cozy 149149801673/149149801752 均 PASS，舊 zero-POST 斷言保留。A/B 隔離核心門檻已具實證；ACC-01～06 整體仍 IMPLEMENTED_UNVERIFIED 直到 C hosted/Owner gates，不冒稱正式 PASS。
330a986d9b6d7687e7a3647bf33eee02cb709569 新增 account-c.yml 調用原 account-b 全套及 handover-regression 產品/Studio CI，擴充 tests/account-member-local.mjs 同一隔離 stack：普通會員/staff 不可 Studio 核驗，active owner 核驗與發布分離，會員故事修訂舊公開版本仍在，重新核驗發布同一原圖，featured、撤回後 warm image/list/featured/batch 拒絕；真 legacy guest → 認領、相同 request 重試、外人重領、舊 HTTP read/withdraw/manual-image 否決、會員撤回。C 首輪 48551099530 最終 29/30 SUCCESS；account 149168025721 新增上述兩個完整生命週期 PASS，有實際日誌；唯一 failure 149168026361 舊 UIUX-06 Verify frozen product and backend sources 的固定 5 additions 未包含 ACC 新 api/account.js。非 runtime 功能失敗。e61a4cf76086c613d42de87cb3be8a5876dd8158 精確修正凍結門檻：對 B head ff0e84893713756be9e4a893cb1532b808289206 比對 api/supabase/physical/packages 僅允許 A api/account.js 且 wrapper blob c352f5a4fa3bc0dcd5dac345a415c7ac505e396a（default off）；然後才從原四處歷史差異檢查排除該唯一檔案，原 Gallery 5 additions 與既有 Studio/SQL/3D/assets/packages 全部檢查仍在。無 wildcard exemption，無更動 runtime；完整 C re-run 48551813596 實際 queued，尚無 PASS 證據。詳見 docs/ACCOUNT_RELEASE_GATE.md。ACC-07 IN_PROGRESS；正式啟用 BLOCKED。
正式唯讀 preflight 2026-12-10：Cat-studio Supabase ACTIVE_HEALTHY ap-southeast-1 PG17.12.0.002；A migration exact baseline 16/16 function source hash/volatility/invoker、16 inventory、0 RLS-off Gallery、auth.sessions 存在、account schema 尚無。舊 gallery_release_preflight v1 10/12（tables/functions exact 因正式已含 B manual additions），現行 gallery_manual_release_preflight 13/13 PASS，保留兩份真實結果，不混用舊 v1 為 B catalog gate。Vercel production alias READY dpl_CMn3njEisH5yhhwqBft7GjUpMnd4、main be20399c2d2867057a10d7f0da538a3f3eae0295、deployment response regions=['iad1']，與 repo sin1 設定需釐清（不可由 deployment metadata 推斷實際 function region）；project cat_studio prj_ygQvAyJr094q00gUJDxjn7m20VAC SSO all_except_custom_domains；env metadata 未見 CAT_ACCOUNT_*，可見 production/preview 共用管理密鑰 entry 及 B branch 特定 entry，不讀值、不聲稱密鑰連續。未核實 hosted SMTP/signup/redirect/限流、方案商業合規/真實 region、exact hosted candidate/備份新鮮度/受控 rollback；一次 project name lookup 404 後使用正確 project ID 查得，team 方案欄位未返回。不得因 CI 綠燈自動啟用。官方 Vercel Hobby 限個人非商業；Supabase default SMTP 有寄件地址限制及 2/h，尚未證明現有 custom SMTP 可用。所有人工作業集中至可安全執行的 exact candidate；目前不要求 Owner 重複操作。正式 DB migration、Auth/SMTP、flags、Vercel deploy、main、費用及 HOLD 均無主動變更。


## CAT-ACCOUNT ACC-07｜第二輪完整結果與部署入口必要修正（2026-12-10 Asia/Taipei）
C e61a4cf76086c613d42de87cb3be8a5876dd8158 / run 48551813596 首次 29/30，原 UIUX-06 exact frozen gate PASS job 149170519760；唯一 failure 149170519432 舊 gallery-local-stack.mjs:364，獨立 worker preview_claim/render_input OK、render FAILED renderer_failed、preview_fail OK，state retry vs done。未證明精確根因；前一輪同測試成功，會員/Studio/其餘產品全部成功。只對同一 SHA 失敗 job 重跑，不修改斷言、不改 worker、不恢復 HOLD。第二次 job 149177787657 實際 success，render/put/read/preview_complete 全 OK，Storage loss→exact byte recovery、10000 metadata ECO、B manual lifecycle 全 PASS；同 SHA 30/30 success。保留首輪失敗，不能宣稱已消除 renderer flake。
e61a4cf account job 149170519208：22+11 Node PASS；真 local private/member/claim/publish/withdraw PASS；CLI 20261210130312_cat_account.sql、20261210130317_cat_account_private.sql、20261210130318_cat_account_member.sql；artifact 16407134786 zip sha256:4343596e30c34a9c144e24007b7c5cd775c5a417ff073fb0119458f9e78600fd（未過期）。此 artifact 不是已安裝正式 migration。
必要 ACC-06/07 缺口：先前正式 api/account.js 固定 claimReady/privateReady/memberReady false，隔離測試才 true，故無法作為實際會員部署或安全回退。844e55ada62f0706849fe822928d67c00a60ba0e 增 makeDeployedAccountHandler 工廠並接上真 wrapper：既有必要 CAT_ACCOUNT_ORIGIN 配置作為初始安裝邊界（僅全部 migration/安全發布批准後設定；不是停用開關），未配置 default OFF，非法 origin fail closed；配置完成保留 verified member read/withdraw、私有讀取、login/recovery，即使 CAT_ACCOUNT_ENABLED=0，新 signup/claim/save/import/update/submit/image/story 停止；正常旗標不刪 origin/provider keys，維持 ownership SQL，禁止回舊 API。未增加獨立 readiness flag 或付費服務。初始配置不能取代 hosted schema preflight/批准。Node 補 unconfigured/invalid origin 與 configured disabled；真 isolated account-member-local 改用實際部署工廠、停用後有效未認領 guest read/withdraw、已認領舊碼仍拒絕、停止 signup/claim。原 assertions 保留。147a30d5f7f7bec41696ec4f3c01fd8908262c5d 更新唯一 reviewed wrapper blob bcaeeacda6a97a69b065ecd67db4f38bd258520c，原凍結 diff 檢查不放寬，觸發全套 C run 48554498753（已 queued）；新 runtime 仍 IMPLEMENTED_UNVERIFIED，不把舊 SHA 30/30 搬為新 PASS。
ACC-07 IN_PROGRESS，正式啟用 BLOCKED。下一步只核對 48554498753 完整結果，完成 exact candidate／hosted gate 及一次 Owner 包；如無受保護候選、mail 或授權則記錄 BLOCKED。主分支 be20399c2d2867057a10d7f0da538a3f3eae0295、B PR23 ff0e84893713756be9e4a893cb1532b808289206、ACC draft PR24 不合併。正式 DB/SMTP/Auth/flags/部署、費用及 HOLD 未變更。無須目前 Owner 重新實機驗收。


## CAT-ACCOUNT ACC-07｜完整程式候選凍結／正式環境 gate（2026-12-10 Asia/Taipei）
最終技術候選 147a30d5f7f7bec41696ec4f3c01fd8908262c5d / run 48554498753：30/30 job success，無 failure/cancelled；account 149179945065 的 24+11 Node assertions PASS/0 fail/skip；真 local Auth/Mailpit、16 legacy RPC deny、兩帳號 claim/race/rate、private V4 round-trip/CAS/quota、member/Studio lifecycle、post-B guest HTTP denial 均 PASS。真實部署 factory 新測試 PASS（未配置 default-off、非法配置 fail closed、configured intake pause 保留已認領會員管理/撤回、未認領 guest 撤回、舊憑證不復活），原 UIUX-06 149179944756 exact wrapper blob + frozen backend PASS。前輪 renderer_failed 歷史保留；本輪完整 Gallery job SUCCESS，未改 HOLD。147a30d→db201b8 僅九個 Markdown 文件差異，runtime/workflow 不變。技術候選凍結，不額外加功能或無理由重跑 CI；ACC-01～06 核心隔離門檻完成，正式 end-to-end 仍 IMPLEMENTED_UNVERIFIED，ACC-07 IN_PROGRESS、商業啟用 BLOCKED。
已實際下載 CI artifact 16409054389（cat-account-cli-migration-candidate.zip），ZIP SHA256 bafae9b2973df038ce434c4599c3915f2ab96a5e76df175174d027dbe1862fc7 與 Actions metadata 相符。ZIP 正好三個 CLI 產生的 SQL，無金鑰或客戶資料；各檔 Git blob SHA1 與 147a30d5f7f7bec41696ec4f3c01fd8908262c5d review SQL 一致，CI 也逐一做內容比對並於真隔離 stack 安裝。順序與 SHA256：
- 20261210131836_cat_account.sql（41340 bytes）2512bc464326377bbe1ac57c888bb90a37fd0766334c15b8b415ad54cd63611f；blob d69233c5a708b0e163c9eec1c28efcc36803d044。
- 20261210131842_cat_account_private.sql（8592 bytes）697d1c018020895f8a8b1856d4bebdcd6872f6fcf414d41347310a708cd07；blob 7c3a408e5703c4464e2b9d0dd359afc4a5b0ba67。
- 20261210131843_cat_account_member.sql（25696 bytes）9b4b6bcf7f6a42297675552d26f3fb24d3752ae1b7e3641ddfb4aa7b8ea752a0；blob 419e08222bc51e47766ba04e38bfe2070e0a13af。
Vercel 依 project/team/commit 唯讀查到 exact candidate 自動 Preview dpl_Ar9Zr4RGdyCbGLdBYkqWKhcVnXck READY, target preview, https://catstudio-3r0tqw5a0-masons-projects-1db534c5.vercel.app，commit 147a30d；不採用移動 branch alias 作為最終驗收。db201b8 文件版亦自動 Preview READY，但不移轉 CI 到新 SHA。既有 project SSO protection 設定先前已查 all_except_custom_domains；未實測本次 Preview HTTP protection、未驗證實際 function region/secret continuity。連接器 web_fetch 可能建立可繞過驗證的臨時 share link，未呼叫、不降低保護；不主動部署。正式主分支仍 be20399c2d2867057a10d7f0da538a3f3eae0295，B PR23 ff0e84893713756be9e4a893cb1532b808289206，ACC PR24 draft/unmerged。尚無正式 migration/SMTP/signup/flag/費用/合併授權或操作。
下一關須核准受控環境驗收準備（非發布核准）：先完成實際 DB/私有 Storage 最低備份與最新唯讀 preflight、確認既有 Preview 綁定 DB/管理密鑰延續及不公開、不增費、owner/staff/全域 Auth 影響；查明可用 SMTP、redirect、限流及商業方案。確認各條件後才另依明確授權安裝固定三份 migrations，維持新 intake/public/publish OFF、設定受保護 Preview 專用 canonical origin，驗證現行 schema 與 owner/guest/member 全角色／HTTP／真信箱；無適當安全入口或免費可用 SMTP、備份或合規則 BLOCKED，不擅自調整全域 Auth、正式 flags、付費方案或繞過保護。原 §5.1 一次 Owner 操作包僅在真正可用測試入口確認後交付；此次不要求在舊正式站重複測試。最後依 T01–T15 及 assessReleaseB 十項門檻與 Owner 明確發布決策，default-off 合併/staged 驗收後另核准啟用，之後停止 ACC 擴張。


## ACC-07｜Owner 授權受控雲端準備，最新正式 preflight 與安裝阻塞（2026-12-10 Asia/Taipei）
Owner 回覆「授權」，依上一輪明示範圍核准受控雲端驗收準備、滿足備份/SMTP/環境安全條件後才進必要 migration；不公開啟用、不增費、不合併 main。非無條件 migration 或正式發布授權。凍結 runtime 147a30d5f7f7bec41696ec4f3c01fd8908262c5d / 48554498753 30/30 不變；已重新讀取實際 artifact 16409054389，ZIP SHA256 bafae9b2973df038ce434c4599c3915f2ab96a5e76df175174d027dbe1862fc7，僅三份 CLI SQL，完整對應原候選。
- 正式 Cat-studio Primary bbcnzswbsjbssdtjjitt 最新唯讀現行 B manual catalog 13/13、A guest RPC baseline 16/16 無 mismatch、0 gallery table RLS-off、auth.sessions 存在，account schema 尚無；ledger 21 筆，最後 gallery_schema_v1 20261209003151，B manual 已存在但未見該 migration ledger，不能重裝。Supabase organization plan/tier free/tier_free。聚合 inventory：3 gallery works（1 visibility=published）、6 revisions、12 events、6 manual_media、1 Auth user、1 active Studio member；Storage 全庫僅 gallery-private 3 objects/41036 bytes；DB 14980787 bytes。2026-12-10 21:49:50 台灣時間唯讀快照，latest storage update 16:13:37、gallery revision 16:36:55、Auth user update 16:16:07。不得讀原稿、email、hash/管理碼或刪改現有作品。
- 已找回 GAL-08 Owner/Codex 2026-12-10 14:20 私有備份紀錄（roles/schema/data、21 ledger、63 COPY sections、兩張 WebP 30090 bytes、sha256 已核對，完整 restore drill HOLD）。與目前 3 objects/41036 bytes、較晚 DB/Auth 時戳不一致；原 backup PASS 保留歷史但 freshness BLOCKED，需更新 private DB dump（含 roles/schema/data/Auth/Studio/Gallery/ledger）及全部 3 Storage bytes，含現有已授權本機恢復路徑與脫敏 SHA manifest。Supabase connector 無 backup/dump/actual object export 或 Auth config read 功能；不使用 SQL 輸出真實備份到對話/CI，不請提供 DB/SMTP 密碼或 secret，不新增服務。官方 https://supabase.com/docs/guides/platform/backups 確認 Free CLI dump、Storage bytes 不含於 DB backup。
- Vercel exact existing Preview dpl_Ar9Zr4RGdyCbGLdBYkqWKhcVnXck READY / 147a30d / sin1（deployment metadata），原 region 疑慮在此候選解除；正式站實際 function region/identity/disabled HTTP 仍未證實。現有 env name/target/branch metadata（decrypt=false）：一般 Preview Supabase/Gallery entries 與 B branch-specific entries 存在，ACC branch-specific env 未見，CAT_ACCOUNT_* 未見，hiddenProductionEnvCount=0，尚無既有管理密鑰值連續性或實際 DB ref 證據；不解密/旋轉/印出值，不調整環境。Team API 只返回 name/slug/id/saml 無 plan；Vercel Hobby 商業用途不得開啟（https://vercel.com/docs/limits/fair-use-guidelines），須 dashboard 查現有 plan、不升級。Browser connector 要 originating browser context，直接 curl 兩 endpoint DNS 不可用 HTTP000；未用會建立 temporary share bypass 的 connector，不將 READY 當 hosted E2E/實際受限保護 PASS。
- Auth email provider、Confirm email、signup/anonymous、canonical redirect allowlist/PKCE callback、rate limits、SMTP 真實可達性均尚未確認；官方 https://supabase.com/docs/guides/auth/auth-smtp 與 https://supabase.com/docs/guides/auth/rate-limits：default SMTP 僅 team emails、2/h；本地 Mailpit PASS 非正式。不可調整全域 signup/SMTP 或降級 email verification。
- 準備工作可自主的唯讀查核已完成；migration 安裝仍 BLOCKED，未寫正式 DB/Auth/flags、未部署或合併、未增費、不開放公開。一次集中交給既有已登入 owner/Codex 本機環境核對 (a) 以 14:20 備份流程 refresh 現況 DB＋Storage bytes 和 manifest（不傳備份原件）、(b) dashboard Auth settings/SMTP metadata/允許 callback/limits、Vercel plan/preview access、現有管理密鑰 continuity/DB ref 只回報 match/no-match、production disabled 與 protected preview GET（不建立 bypass）；僅回傳脫敏結果，不改設定、不安裝 SQL、不建立測試公開作品。條件完成且重新 preflight 後才安裝已驗三份 migration、受控測試；§5.1 正式一次性真機包尚不發送（入口未可用），避免使用者重複測。ACC-07 IN_PROGRESS，正式開放 BLOCKED；其餘 HOLD 不變。


## ACC-07｜2026-12-11 Owner/Codex 脫敏雲端報告已接收，凍結候選維持 BLOCKED
來源：Owner 提交 ACC-07-report.md（2026-12-11 Asia/Taipei）；不將本機私有備份或秘密上傳。候選 147a30d5f7f7bec41696ec4f3c01fd8908262c5d、run 48554498753。重新以 GitHub REST jobs?per_page=100 查核 total_count=33、33 success；先前 connector 第一頁30筆造成少算三項，補列 physical-v19-customer/customer-regression 149179945458、uiux-14e-physical-cloud/sql-security 149179945459、physical-reference-pearls/visual-regression 149179945693 全 SUCCESS。修正計數為33/33，原歷史30/30記錄保留並由本條更正，沒有重新觸發CI。
- Owner/Codex 備份報告 PASS：roles/schema/data 297/199368/1566975 bytes，21 migration ledger、2 受管 schema policies、63 COPY sections，Auth/Studio/Gallery/Storage coverage、前後聚合一致及 SHA256；私有 Storage 3張、41036 bytes，原始 bytes 路徑、解碼、sha256、Gallery hash 一致。備份保留 Windows owner-only 私有目錄，未執行還原。最低備份證據已補，正式安裝前仍需重新唯讀 freshness/一致性核對；完整跨專案 restore drill 維持 HOLD。這是 operator-reported 脫敏證據，不聲稱助理直接讀取原備份。
- Auth 設定讀回 PASS：Email Signup/Confirm Email on，匿名 off；JWT 3600s、refresh rotation on/reuse10s、無閒置/總時限或單會話限制；email/verify/token refresh/OTP rate 2/30/150/30，重送60s。這不是實際 hosted mail/login PASS。
- SMTP FAIL：無 custom SMTP 或 send-email hook，內建團隊信箱限制/2h，未寄信測試。Redirect FAIL：Site URL localhost，額外 allowlist 空，正式與 exact Preview /account.html 不在內。保持 confirm email/PKCE，不以關閉驗證繞過；先確認既有可用寄信服務，否則提議免費 transactional SMTP（例如 Brevo 300/day，須核准帳號、寄件 domain 驗證、關閉會改寫驗證連結的 click tracking，按實際 quota 配置 project rate）。不得擅自註冊新服務、改 DNS/SMTP/全域 Site URL、提高限流。
- 正式 disabled HTTP PASS：main be20399c2d，account capabilities404，gallery caps200 all false，bootstrap/list/detail/image404。Exact Preview dpl_Ar9Zr4RGdyCbGLdBYkqWKhcVnXck READY / 147a30d / sin1，匿名兩 caps GET302 至 Vercel auth，保護 PASS；本機帳號 You Need Access，app JSON BLOCKED。應由正確 team owner 給指定測試者現有部署存取權，不解除保護、不公開分享 bypass、不加購 Password Protection。
- Production SUPABASE_URL ref match PASS；Preview 實際 ref 和管理密鑰與原 B 的 continuity BLOCKED，只有 env metadata 共用/覆蓋證據；需在授權 owner 環境核對 match/no-match，不讀出或旋轉 secret。Vercel plan 先前 Hobby/Active、目前 Billing 無存取權，現況 BLOCKED。官方 https://vercel.com/docs/plans/hobby 禁商業使用；若仍 Hobby 須明確決策 Pro（官方 platform fee $20/month，額外席位/用量可能另計）或繼續暫置商業上線，不擅自增費、不立新搬遷任務。SMTP 官方 https://supabase.com/docs/guides/auth/auth-smtp、https://supabase.com/docs/guides/auth/rate-limits；Brevo 方案 https://help.brevo.com/hc/en-us/articles/208589409-About-Brevo-s-pricing-plans。
- 本次只記錄證據，未安裝 migration、修改 Auth/SMTP/redirect/env/flags、部署、合併或付費。ACC-07 BLOCKED（技術候選凍結；保留原計畫 T01～T15 hosted/owner 門檻），ACC-01～06 核心隔離驗收完成。後續需要 Owner 決策 SMTP/商用方案與正確 Vercel team access；受控驗收準備已授權，但原計畫要求明確 migration/設定批准且其安全前提未滿足。設定可行及安全證據齊備後集中執行，先受保護 Preview、正式旗標不動，僅交付一次真機操作包。所有其他 HOLD 不變，沒有新增開發任務。


## ACC-07｜2026-12-11 受保護 Preview 存取解除、正式會員 schema 安裝完成（會員功能未啟用）
Owner 確認「可以正常進入網頁」（exact original 147a30d Preview dpl_Ar9Zr4RGdyCbGLdBYkqWKhcVnXck），上一輪 scoped grant 的實際 operator browser access PASS。匿名 protection 仍沿用之前 302 證據，未關閉保護。此非會員 E2E PASS。
依 Owner 明確核准三份 migration、原計畫 ACC-07 最低備份+唯讀 preflight+隔離 rollback+明確安裝批准，將 DB 安裝與測試站功能啟用分開，先完成 add-only ownership schema/16 legacy RPC guards，不提前開旗標。正式 Supabase Primary bbcnzswbsjbssdtjjitt ACTIVE_HEALTHY；2026-12-11 03:31:13 台灣時間 preflight B manual catalog 13/13、A baseline 16/16、21 ledger、account schema absent、Auth sessions 存在，最新 Auth/Gallery/Storage 時戳及盤點與本次 owner/Codex 01:18 私有備份一致。CI 48554498753 / 147a30d 33/33，artifact 16409054389 ZIP SHA256 bafae9b2973df038ce434c4599c3915f2ab96a5e76df175174d027dbe1862fc7，本輪直接讀 ZIP 原件，三 SQL Git blob 精確比對。更正早期 private SQL SHA256 文字筆誤，實際為 697d1c018020895f8a8b1856d4bebdcd6872f6fcf414d41341347310a708cd07；其餘 A/member digest 不變。
三份 exact reviewed SQL（與 CI CLI-generated artifact bytes 同 Git blob）分別透過 Supabase apply_migration 成功，各階段 readback/ledger/rows/grants gate 才進下一階段。正式 ledger 由 provider 產生實際版本，並非改寫 CI 時戳：
| 安裝 | CI artifact 檔案 | 實際正式 ledger |
|---|---|---|
| A | 20261210131836_cat_account.sql | 20261210193134 cat_account |
| Private | 20261210131842_cat_account_private.sql | 20261210193153 cat_account_private |
| Member | 20261210131843_cat_account_member.sql | 20261210193214 cat_account_member |
ledger 21→24；不重裝已存在 B manual schema、不補造舊 ledger。Post-A 2 tables、post-private 3、post-member 4 tables 全 RLS，anon/authenticated 全表及欄位權限皆 deny、service_role 不可 delete/truncate、owner_user_id 不可 update、internal schema browser usage denied；37/37 SQL 函式 exact normalized source 比對（15 public cat_account invoker、6 internal、16 guarded Gallery），37/37 service execute、browser execute denied、search_path config present，0 unsafe；15 FK/unique/PK 約束符合預期、0 Gallery RLS-off。新四表 0 rows。既有資料聚合前後相同：3作品/1 published/6 revisions/12 events/6 manual_media/1 Auth/1 active Studio/3 private objects/41036 bytes。未讀原稿、未進行 hosted 顧客寫入／claim 或寄信。Supabase security issues 查核 complete：仍是既有 Auth leaked password protection disabled 與 Studio 3 個 authenticated SECURITY DEFINER (studio_has_role/studio_set_photo/studio_update_order)，沒有新 Account 警告；不擅自撤 Studio 權限或升級，hosted ordinary member negative tests 仍待。原 catalog 13/13 為安裝前 baseline，不用過時函式 inventory 稱安裝後13/13，改以 exact 37 函式驗證。
Vercel 正確 project prj_ygQvAyJr094q00gUJDxjn7m20VAC / team team_unaNhyTnsu4mWsnTcbmShoVR。最新分支 docs-only 314388e deployment READY；已查 branch alias https://catstudio-git-feature-cat-account-masons-projects-1db534c5.vercel.app，固定測試 origin（後續新部署不使用每次變更的 immutable URL 作 callback）。對 alias 提交同一個人帳號 scoped grant，回應空 object，實際 alias browser access 尚未驗證。未解除匿名保護、未建立 share link/team invitation。已使用 create_project_env 3/3 成功且 metadata readback scope=feature/cat-account, target=[preview]：SUPABASE_URL=https://bbcnzswbsjbssdtjjitt.supabase.co（明示正確 ref），CAT_ACCOUNT_ENABLED=0，CAT_ACCOUNT_SIGNUP_ENABLED=0；CAT_ACCOUNT_ORIGIN 仍未設；production CAT_ACCOUNT_* 0，其他 branch 及 existing secrets 不改。設定只供後續 Preview build，沒有主動部署或宣稱已生效。文件 commit 可能有原本 Git 自動 Preview。不可將 docs-only 新 SHA 說成 CI runtime 不同，仍須比對 runtime。
官方 env 查核 API 嘗試對 generic Preview SUPABASE_URL/general shared GALLERY_MANAGEMENT_SECRET/B branch override 進行比對，sensitive 不可讀取，不輸出任何秘密。明確新 Preview ref config 已建立，但舊 sensitive API keys / B 管理密鑰連續性及 deployed HTTP 仍 BLOCKED；browser connector 仍需 originating context，無法直接改 Supabase Auth Redirect URLs。請由既有授權本機 operator 只新增精確 https://catstudio-git-feature-cat-account-masons-projects-1db534c5.vercel.app/account.html 到 Supabase Auth redirect allowlist（保留 Site URL、Confirm Email、全域設定；不加 wildcard），核對既有 Preview Supabase keys 屬指定 ref、general/B management secret continuity（match/no-match，不能讀出或重設 sensitive 值；若無法驗證仍 BLOCKED）。不需重新備份已安裝前基線或重跑整套 CI；不要求現在做註冊實機。之後確認 protected branch alias/DB identity/secret continuity/redirect，才於該 branch 配置 canonical origin，適用既有 team mailbox 2/h 受控測試；不公開測試作品，不調整正式 flags/SMTP/費用、不合併 main，商業發布仍 BLOCKED。ACC-07 host migration 安裝 PASS，整體 BLOCKED，所有 HOLD 維持。


## ACC-07｜2026-12-11 Owner 人工設定 PASS，授權受保護 Preview 啟用
Owner 明確回報 exact branch alias /account.html Supabase redirect 已新增、SUPABASE_URL 與 anon/service_role key 已確認或新增、Gallery 管理密鑰與 B 確認相同，請接續測試啟用。採納 operator-reported evidence（非助理直接讀 secret/Auth dashboard；不傳密鑰）。最新 env metadata 顯示 ACC 有專用 SUPABASE_URL，anon/service_role 沿用一般 Preview，無 ACC 特定覆蓋；依 Owner 確認採用既有有效 keys/secret，不旋轉、不複製。正式 DB 已安裝 3 migration，最新 readback 4 RLS tables、0 unsafe account RPC、0 account items、1 Auth、3 works/3 storage，未進行客戶寫入。main be20399c2d unchanged，666a703 與 147a30d diff 10 markdown only，33/33 CI evidence retained；原正式發布/商業 SMTP/plan BLOCKED。
已確認 Vercel cat_studio project SSO protection enabled all_except_custom_domains、branch alias 指向 666a703 READY preview dpl_65tBJCAmZbfk6YMZZo4S4ag95XDR。針對 feature/cat-account **Preview only** 建立 canonical CAT_ACCOUNT_ORIGIN 與 GALLERY_ORIGIN（固定 branch alias https://catstudio-git-feature-cat-account-masons-projects-1db534c5.vercel.app），CAT_ACCOUNT_ENABLED=1 / CAT_ACCOUNT_SIGNUP_ENABLED=1、GALLERY_MANUAL_REVIEW_ENABLED=1 / GALLERY_SUBMISSIONS_ENABLED=1 / GALLERY_MANAGEMENT_ENABLED=1；GALLERY_MODERATION_ENABLED=0 / GALLERY_PUBLISH_ENABLED=0 / GALLERY_PUBLIC_ENABLED=0 / GALLERY_LARGE_UPLOAD_ENABLED=0 / GALLERY_REMIX_ENABLED=0。12/12 flags/origin scope and values readback PASS，production CAT_ACCOUNT_* 0，其他分支與 shared secrets 無改動。目的為受保護、非商業、團隊信箱受控測試；正式站不啟用，不增加費用，不建立公開作品，首輪只測註冊/登入/保存/認領/私有提交與撤回，不開 moderation/publish/public。內建 SMTP 2封/h 且限合資格團隊信箱，不能保證一般顧客寄達；勿使用既有 Studio owner 帳號當普通會員。
本次 docs-only push 可觸發既有 Git Preview build。須查最新 deployment READY/branch alias 指向相符 runtime，再以實際 protected browser 測 account capabilities enabled/signup/claim/private/member/intake/write、gallery capabilities submissions/management/manualReview=true 且 publicRead/publish/largeUpload/remix=false；驗證匿名 302、正式站未啟用。未證實 hosted HTTP/真信箱/真機前不標 T01–T15 PASS；不建立 share bearer link，不解保護。待入口實際可用後集中一次 Owner §5.1 操作；暫不測公開發布，後續另受控評估。原 plan 其他 HOLD 不變。


## ACC-07｜2026-12-11 正式版整合與內部驗收
Owner 明確授權「合併並啟用會員服務，目前整個網頁未對外開放，授權給你可以直接修改在正式版上」。PR24 merged 30d94dc9721af3706268e1bb7a740459e325f10d → B；PR23 merged c1e9118cb3c0250453dac180b1524dd95a5573c0 → main；實際 main 與 candidate b076ba9 tree diff 0 files，147a30d runtime 的 isolated CI 48554498753 33/33 保留。Production dpl_GAWQX2mhNv1ngXwuakK4iZC3dhRL READY / sin1 / exact main，canonical alias catstudio-ivory.vercel.app 已核對。Production env readback CAT_ACCOUNT_ORIGIN canonical、CAT_ACCOUNT_ENABLED=1、CAT_ACCOUNT_SIGNUP_ENABLED=0；Gallery flags 未開（member intake=false 預期），不變更 shared secret、DB、SMTP、費用、其他 HOLD。正式資料庫 readback 24 ledger、4 RLS tables、0 account items、1 Auth、3 Gallery works。READY/flags 不等於 hosted E2E；未確認 production redirect、普通帳號收信或真機，商業上線 BLOCKED。
合併後 18 套 push workflows 初次查核 13 success、4 failure、1 in progress：visual V23-02c HOLD 67/75（原技術門檻失敗保留），independent worker HOLD renderer_failed，不恢復；現行 MVP-05 WebKit 1280 NPR pixel evidence range=0（390 PASS、Chromium PASS），job149624022842 已提交 targeted rerun，根因未定；MVP-06 hosted exact deployed HTML hash PASS，但舊 blanket POST assertion failure（149624024633）。檢視實際 source：account collection mount 主動 POST session-mode 空 JSON，無 cookies 時 server 在任何 provider/DB 呼叫前回傳 guest，非寫入。此批只更新 hosted smoke 契約：只允許精確同源、空 JSON、無 cookie/auth/context 的 session-mode，驗證200/guest/no-store/no Set-Cookie，其他 non-read 全阻斷並保留 writes=[]；另加入 live capability GET、cross-origin 403、匿名收藏/投稿/撤回/claim 401，無真實資料寫入。不得把本批新測試未完成說成 PASS；不改 runtime、NPR 或任何 HOLD 斷言。剩餘 production redirect/SMTP 可用性（目前 connector 無 Auth config API，browser 無 originating context）、hosted CI/實際會員驗收；signup 保持 OFF，不降級 email confirmation，不以測試成功取代對外合規。


## UIUX-INTEGRATED｜2026-12-11 Owner 核准 A/B/C 集中優化
Owner 已核准全站 UIUX 審查建議。基準 main 648524286ea5c6cbce44f7b81cc719f8e4dce331，正式 READY deployment dpl_Ddg34pidL89XrD2nCwSnFwbNUfrG。候選以 feature/uiux-integrated 隔離，統一既有導航入口與收藏文案、會員表單/連線重試/顯示密碼、原分享 dialog 的直接投稿入口、可見欄位標籤及 Unicode 40/24/500 客戶端約束、管理取消焦點、公開藝廊錯誤/返回、窄螢幕字級與 Cozy 色系。保留原 API、schema、授權、資料、筆畫/顏料/珍珠、舊 guest management、備份與全部 HOLD，不新增圖片儲存、社群、交易或付費。新增 direct entry/Unicode fixture 斷言；CI 未取得，不宣稱完成實機或可發布。工作台/後台的進一步視覺變更以實際截圖與既有門檻決定，不先改核心。一次集中 account-c 集合工作流，不啟動 HOLD。


## UIUX-INTEGRATED｜首輪集中 CI 與修正（2026-12-11）
ad86055 / run 48696560179 全部 33 jobs 查核：31 SUCCESS、2 FAILURE（Cozy WebKit 149685139355 / Chromium 149685140119）。WebKit log 四尺寸在舊名稱「我的貓咪手帳」與核准新名「我的貓咪」不符；其他繪圖/顏料/效能及隔離 Auth/DB/藝廊測試維持 PASS。gallery-share workflow 原僅 feature/cat-account 執行 account-browser，故首輪不可宣稱新 member/direct UI fixture 已執行。803c49d 修正兩處舊文案斷言、新直達入口 disabled-state 及舊按鈕數斷言（不刪除舊按鈕/尺寸/像素/資料限制），納入新分支雙引擎 account-browser，新增四尺寸 header 邊界、Unicode 長度、獨立帳號頁首次連線失敗重試、顯示密碼及返回焦點；修正 programmatic title validity 與 member claim link session 清理，Studio navigation focus 與狹窄 header 局部調整。未改 renderer、資料庫或服務開關。Studio 獨立 run 48697490096 已觸發，結果待核對。此提交重啟集中 account-c，未取得新 CI 或真機證據，不合併 main、不主動正式部署、不恢復 HOLD。

## UIUX-INTEGRATED｜集中回歸通過（2026-12-11）
候選 5f4b781747a97e7217f68a48aff32e1267d66dfa：run 48697570190 全分頁 33/33 SUCCESS，Studio 獨立 run 48697490096 1/1 SUCCESS。原 48696560179 31/33 舊收藏名稱失敗歷史保留。Chromium job 149688613374 / WebKit job 149688613389 日誌實際執行 account-browser member fixture 並通過（新增 header、direct、Unicode、登入重試與密碼控制斷言）；Cozy 149688613321 / 149688613595 均 SUCCESS，Studio 149688613747 SUCCESS。批准範圍內最小介面修正可合併；工作台與後台未進行大改版或新增功能。實機/正式 Auth 郵件、會員與藝廊旅程仍未取得現場證據；不得將 isolated fixture 當成 hosted PASS。無 DB、flags、renderer、HOLD 變更。本次證據封存只追加文件。


## POLISH-01～06｜2026-12-11 Owner 核准 UIUX 收尾
複審基準 main 78c519749068d26e7ccaa62766ee6d36770bba4b，production READY dpl_d4uR58VAuUJhHXn3SyAC9cWBQzBE；隔離 33/33、main 16/17、hosted smoke PASS（390/1280、Account enabled/signup/claim/private/member/intake/write=true 及匿名拒絕）。獨立 worker run 48698421750 renderer_failed 保留 HOLD；不可視為 PASS。實際畫面取自 hosted CI 與隔離 WebKit 截圖，非真人裝置。Owner 批准前述 6 項局部修整。
候選 feature/uiux-polish：84095cd 導航/安全的 #my-cats 深連結/收藏優先/會員雙選項與密碼同列/藝廊導航；974ac34 帳號與裝置收藏分組、原稿預覽仍按需、手機對比字級及 Studio 審核操作；後續小修保留未收藏草稿入口不受分組隱藏、補裝置登入入口及深連結測試。無新增 DB schema、API、付款、圖檔儲存或 renderer 變動。舊訂製優先位置斷言改成 owner 核准收藏優先，保留 44px、下載與原資料、緊湊首屏控制、隔離權限等既有門檻。首輪 run 48700466873 及 Studio 48700466693 已觸發但未收齊；本提交因小修需驗 exact runtime，記錄完整結果後才合併。未開新服務/部署，不擴大 B/HOLD，不宣稱實機或郵件驗收。


## POLISH｜首輪缺陷修正
974ac34 run 48700466873 30/33，Studio 48700466693 1/1；fc12374 run 48700657241 於查核時 30 PASS/2 FAIL/1 running。Cozy Chromium 149699102839 與 release 149699103186：844×390 首屏收藏/分享底部 403.17px 超出 390px；上一輪 WebKit 149698468527 同樣超出 13px。不是單純斷言問題。修正短橫向 header 單列、縮減裝飾及間距，不改 artwork、44px hit targets 或既有 gate；新增已開啟藝廊時五個操作首屏及截圖證據。保留上一輪 FAIL，合併前須重新驗 exact candidate；不將尚未取得的 screenshot/CI 當 PASS。

POLISH 實際 WebKit artifact 16481907065 複審：320 登入主按鈕首屏、390 藝廊導航與卡片可讀；會員收藏分組 pressed 狀態被舊 Cozy 高 specificity 樣式覆蓋（兩選項均白底）。修正高 specificity 選中 sage 與未選中 panel，forced-colors 保留輪廓；新增雙向 computed color/aria-pressed 及裝置收藏截圖。fc12374 run 48700657241 最終 30/33，兩 Cozy + release 同一 landscape 失敗；f5b4909 run 48701339545 保留，不宣稱 PASS。新候選須集中 CI 及 screenshot 複審，正式 main 不變。


## POLISH｜WebKit NPR 取樣缺陷（2026-12-11）
f5b4909 / 48701339545 全 33/33 PASS；5b95a25 / 48701548930 32/33，唯一 FAIL 149702121310 MVP-05 WebKit 390 natural swatch at L146 {range:0,meanDrift:0,coverage:0,adjacent:0,tile:true,tone:F0AC6D-3}，1280 自然圖樣、完整 SVG、輸出與壓力皆 PASS；同一候選 Cozy WebKit、Chromium、雙引擎會員/藝廊、UIUX-06 皆 PASS。曾在 main 48678852213 出現相同偶發症狀。最新 artifact 16481172554 實看 landscape 844×390 五操作均可見、裝置收藏 sage 選中清楚。疑似離屏 SVG 複製整組 defs 後 WebKit nested PNG paint readiness，根因尚未證實。test-only：獨立 decode 真實 560×520 tile 並查非純色/alpha，swatch 僅複製實際引用的自足 pattern，outer decode 後兩幀取樣；不重試吞錯、不放寬 range/coverage/mean/adjacent、完整 composed SVG、PNG export、stress 及資料斷言，未修改任何 renderer 或 UI runtime。新候選須取得 CI PASS 才可合併；所有舊 FAIL 保留。

## POLISH｜候選驗收完成（2026-12-11）
306f1a673df48ef12f5703314d0db0f8331be8e6 / run 48703084006 全分頁 33/33 SUCCESS。WebKit job 149707308412 390/1280 紋理 sourceTileRange=8、range=8、meanDrift=.36467、coverage=.86368、adjacent=1.2897，完整 SVG、PNG 輸出及原 journey PASS；gallery WebKit 149707308563 SUCCESS。此前各輪 FAIL 保留。Owner 回覆「已完成驗收」，依原核准 POLISH 收尾合併；此回覆未逐項列明真實手機、郵件或 hosted 會員旅程證據，不自行標示個別 PASS。只追加文件，合併後核對 exact tree 與 Git 自動部署，不改正式 flags、DB、HOLD、繪圖引擎或外部開放狀態。

## COLLECTION-01～06｜Owner 實機回饋核准局部收藏修整（2026-12-11）
基準 c96668e；保留 B/HOLD、現行 Auth、所有資料及公開審核權限。第一批：卡片明確加入帳號、取消下拉匯入、空狀態引導、帳號管理文案、緊湊分組及管理導航；既有 import-one owner-scoped request ledger 重播同快照 deterministic UUID，保留本機副本、不自動傳送。已加入提示僅本次已核驗 session receipt，換 session 不假定帳號擁有；相同快照重播由服務端防重，非跨所有 save/import 的全域設計去重。會員/裝置圖像原有資料不改。新增雙引擎明確加入測試。私人保管碼另行設計與隔離驗收；原投稿管理碼不可還原，未投稿本機作品無雲端憑證，不假造。無 production DB/flags 變動。

COLLECTION 第一批追加：帳號作品卡片以 IntersectionObserver 逐一讀取當前可見、owner-verified private/member snapshot，僅記憶體 SVG object URL，切換/失焦/登出清理，不新建圖片儲存。新增 deterministic import ID unit 測試及 browser 實際縮圖檢查；私人保管碼設計見 docs/COLLECTION_PRIVATE_CODE_PLAN.md，未實作或安裝新 schema/API/flags。候選 CI 48710315711 執行中，最新提交另集中驗收。

## COLLECTION 第一階段｜驗收完成（2026-12-11）
候選 7a32f355a2e5c0eefeaa06ab5c2a3fc7a44a0ede，CI 48710692477 完整分頁 33/33 SUCCESS；上一輪 48710315711 亦 33/33。Chromium 149732943878 / WebKit 149732943734 實際執行 account-browser.mjs fixture，包含直接卡片匯入、可見私人預覽及既有會員/藝廊回歸。Owner 回覆「驗收完畢」；未提供獨立實機細項，不能自行標記實機 PASS。第一批 01/02/05 依核准合併；防重限相同 import 快照重播，跨保存方式與新 session 的已加入標記仍有限制。COLLECTION-03/04 私人保管碼僅設計，未實作新 schema/API/flags，不安裝正式 migration。保留 COLLECTION-06 全流程驗收未完成、B/HOLD、安全及所有資料。合併後核對 Git tree、Git 自動部署及正式 smoke。


## CAT-B02 v2｜操作流暢度修正

隔離基準 `9fa23b04ae384dde52715e728098ed295289c4f0`。繪圖歷史保留草稿同步，單純筆畫變更避免更新隱藏預覽和無關選項。收筆沿用可更新的即時 SVG，工具與色票切換保留作品。手機完成頁將既有返回按鈕移到分享旁，成功填色和收藏使用原本的狀態區。CAT-B02 Chrome 套件 31/31、Node 合約 26/26。CPU 4× 手機模擬中，三組復原／重做的單輪最長主執行緒任務從 540–552 ms 降至 146–171 ms。獨立的連畫最長停頓仍有波動。實機、原生分享及雲端 CI 未驗證，未部署或合併。


## 全站介面審查｜集中修正與驗收

油漆桶共用既有填色與歷史邏輯，加上鍵盤游標、可見提示和 Escape 還焦。恢復投稿能力、私人管理焦點、帳號文案均以現有頁面實作。專項回歸涵蓋預設與 CAT-B02 的鍵盤、滑鼠、觸控、能力四組交叉條件、管理焦點、帳號切換。Chromium 專項 18/18、CAT-B02 31/31；Node 合約 50/50。流程使用合成資料。程式交付本機隔離分支。


## CAT LAB｜首頁、創作與完成候選
沿用原本無登入創作與 CAT6 渲染，新增明確選擇加入的候選外觀。照片使用原始 `assets/cat-b02/oat.webp`、`assets/cat-b02/calico.webp`。新背景 `assets/cat-lab-clay-paper.webp` 使用 ImageGen 生成布面／紙面，沒有商品物件，原始 PNG 名稱為 `exec-c3e39efa-839c-450b-94e4-20edbc2946e1.png`，壓縮成 WebP 後僅用於候選首頁。裝置覆蓋是桌面與手機瀏覽器模擬。

## CAT LAB｜原概念圖第二輪介面調整
首頁主視覺使用原始 `assets/cat-b02/calico.webp`，其餘實品照仍在花色靈感。創作頁在手機候選重新排列既有工具。完成頁沿用布面素材承托實際雙耳渲染，收藏可直接送出，名稱和製作資訊可展開。320 px 短螢幕調整實品照比例，首頁的開始創作可在首屏觸及。
Chromium 專項 21/21，既有 CAT-B02 瀏覽器回歸 31/31。第二輪手機驗收為觸控模擬。

## CAT LAB｜手機頁首與填色提示
以中央品牌和單一選單整理手機頁首，重用現有導覽與功能狀態。WebKit 測試發現以鍵盤啟動填色時，畫布已聚焦但提示未出現。由既有鍵盤啟動事件明確標示畫布焦點，離焦時清除標示。
分享與工具面板關閉時明確還焦。Chromium 專項 21/21、WebKit 創作專項 7/7、CAT-B02 回歸 31/31。WebKit 手機尺寸的連續筆畫以滑鼠拖曳模擬，點按走觸控。

## CAT LAB｜收藏、公開故事與手工交付外觀
候選沿用工作室既有實品照 `assets/cat-b02/calico.webp` 和布面資產。交接包未核可公開的製作過程照僅供參考。公開 Gallery 讀取、權限及撤回未調整。手工製作為既有完成流程內的確認與下載畫面。瀏覽器只用合成作品及回應樣本。
三個尺寸的前後資料用 Chromium 驗證，WebKit 驗證三個尺寸的候選，既有介面專項 21/21。兩套瀏覽器以本機合成作品和模擬公開狀態核對，沒有接觸正式資料。

## CAT LAB｜預設暖陶外觀與 CI 收尾
一般顧客以首頁和藝廊原始網址開啟新版，沿用原收藏鍵值與分享網址。UIUX-06 釘選已審定的單一布面素材 SHA-256。MVP-05 把鍵盤填色游標排除於像素內容的 SVG 字串比對，保留作品資料與其他 SVG 內容的精確斷言。
469eb11 正式部署與 MVP-06 檢查通過，UIUX-06、MVP-05、藝廊分享均在 main 重跑通過。UIUX-14 原本從首頁直接點編輯器的成品靈感，補上開始創作與手機選單步驟；保留圖源驗證、失敗停用與草稿不變的斷言。


## PAY UI｜2026-12-16 Owner 核准隔離綠界結帳候選
依 Owner「幫我實作完整的購買到付款介面，未來整個完成再填入api key」；僅新結帳 UI 與綠界測試串接所需範圍例外，其他 HOLD 不動。基準 main 63b97648f9d98ad69dabfc8ec8a35a134fa699d5；feature/cat-ecpay-checkout 候選新增四步結帳模擬與 server-only 簽章協定、專項測試；既有完成頁僅 opt-in checkout-preview=1 顯示測試入口，正式入口不變。狀態 IMPLEMENTED_UNVERIFIED（UI/協定候選）；真實 ECPay stage API、訂單 DB/HTTP/原子付款、browser/CI/真機及正式啟用未驗收，不能只填金鑰便收款。售價/運費/配送均為示意。詳見 [ECPAY_CHECKOUT_PLAN](docs/ECPAY_CHECKOUT_PLAN.md)。不改正式 DB、flags、金鑰、main 或付費方案；原 QDM 歷史方案 HOLD。下一批為隔離訂單契約、stage handler、集中端到端驗收。


## PAY-STAGE｜2026-12-16 本批隔離開發
Owner 明確批准保留兩個模擬目標，已固定 [PAY_UI_BASELINE](docs/PAY_UI_BASELINE.md)（文字、色彩、流程、原始 HTML/CSS/JS 固定 SHA；非對話像素截圖）。不改已核准外觀，完成頁額外保存 renderer/pigment/pearls。新增 stage-only V4/價格/收件合成資料契約、單件高熵查詢 token hash、不可變訂單快照與唯一付款事件 SQL 候選、原子 request/付款冪等、商店/金額/交易/方式/簽章檢查、拒絕模擬入帳、local-only REST adapter、未掛載 HTTP handler。全部禁止 production/製作放行；無新 Vercel route、無 hosted DB 寫入、無正式 migration。基準 main 63b9764、PR29；第一輪 CI 49681575143 protocol PASS、DB 函式 delimiter syntax FAIL，併發未執行；修復 a106c72，含 render 交接 e0b51e4，待最新 CI。真實 stage provider、受控 HTTPS callback、實際 Supabase local REST/Auth/RLS、限流、ATM 取號/對帳、UI 接入/雙引擎/實機、營運政策及正式配置仍未完成。SQL 僅 disposable 候選，不冒稱 migration；價格與運費仍示意。下一步以同一 UI 連接隔離 stage handler，再做真實綠界測試與集中安全驗收。其他 HOLD、main、正式環境、費用不變。


### PAY-STAGE 集中 CI 證據（2026-12-16）
修正 SQL delimiter 候選 a106c72 / run 49681734183 success；含完成頁 render handoff 的 runtime e0b51e49f0e04d54e3dda478020920b84a331d8b / run 49681750982，實際查 jobs 2/2 SUCCESS 並取回完整日誌。protocol job 153032616366 8/8 pass、0 fail/skipped；stage-postgres job 153032615859 1/1 group pass、0 fail/skipped，實際 disposable PostgreSQL 16 建2表5函式、RLS/grants、4並發建立同單、5並發付款通知同事件、錯誤憑證、重複 provider trade 拒絕及匿名/會員拒絕；stage 不放行製作。保留先前 49681575143、49681675066 FAIL，不將 SQL 修復當作 hosted 驗收。其後文件提交未改上述 runtime。尚無實際 ECPay stage 對外交易、真實 Supabase REST/Auth、UI API 接通/雙引擎/真機；無正式 DB/flags/金鑰/部署/合併。下一批唯一工作：同一 UI 接入受控 stage HTTP、回頁狀態與真實 stage callback 前置，保留已核准的 PAY_UI_BASELINE。


## PAY-STAGE-UI｜2026-12-16
Owner「繼續」：保留 PAY_UI_BASELINE v1.0、原四步暖陶 UI、原 demo 模式及手工訂製；僅明示 checkout-preview=1 + checkout-stage=1 或隔離 fixture 才進入 stage=1。
- cat-checkout-stage.js：凍結單筆 V4／render／數量／配送／付款及合成收件；高熵查詢憑證及 requestId 僅同 tab sessionStorage（含合成資料，無真實收件個資、卡號或金流密鑰），在 create 前保存。只接受 stage gateway 固定 URL/簽章欄位、金額/交易編號與返回網址契約；送出前標記已 dispatch。漏回應重試同 request，不自動另建訂單或重送已 dispatch 付款；真正完成後才可明確開始另一筆測試訂製。
- 維持四步 UI 與原樣式；ClientBackURL 指向既有 checkout-demo.html?stage=1&return=1；返回 URL 不作成功證據，只有 server status + 原裝置憑證可讀取結果。若原裝置設計已改變則不顯示錯誤作品；無原憑證 fail closed。測試已付永遠不放行製作。
- tests/pay-stage-harness.mjs：只綁 127.0.0.1，僅 allowlist 靜態資源／stage-fixture.html（合成作品）／既有 stage HTTP；手動 CLI 須明示 disposable stage、local Supabase URL、官方公開 test merchant、獨立核准的 canonical public HTTPS origin，不自動建 tunnel、無 Vercel API route。官方 AIO https://developers.ecpay.com.tw/2864/、測試 https://developers.ecpay.com.tw/2856/、ReturnURL https://developers.ecpay.com.tw/2878/；ClientBackURL 只返回，不含付款結果。真實公開回呼仍需受控入口與濫用防護核准，不能公開整個 local stack、不能降低現行 Vercel Preview protection。
- 瀏覽器測試經實際 loopback HTTP + disposable PostgreSQL 16，攔截 ECPay stage POST（不連外），驗證 320/390/1280/844x390、信用卡/ATM 選擇、簽章送出、SimulatePaid 不入帳、查詢/重整、遺失 create 回應、假返回/錯配預覽、同單重送、原 demo 保留及截圖。首次 run 49696663968：protocol/DB success；Chromium/WebKit 安裝失敗，ubuntu-latest 為 Ubuntu 26.04 不受 Playwright 1.57 支援；未執行瀏覽器斷言，不當作 UI FAIL 或 PASS。固定相容 Ubuntu 24.04，不跳過原測試；候選 runtime 9ceb0e8 待 run 49696911165。
- 無真實官方 stage 交易或可到達 HTTPS callback 證據、無真實 Supabase REST roundtrip／hosted migration／正式憑證／真實收款／正式部署。ATM 取號資料、交易查詢對帳、取消/退款、工作室接單及正式生產授權仍後續。下一有效工作：取得集中 CI 證據、受控官方 stage callback 前置及端到端；不啟用正式環境、不新增付費服務、不改其他 HOLD。


## PAY-KEYLESS｜2026-12-16 Owner 核准無金鑰優先
依 Owner 指示改為 A 無金鑰功能／模擬優先，B 官方 stage HTTPS/正式憑證/正式 migration/啟用集中後置，詳見 docs/PAY_KEYLESS_PLAN.md。新增 mock 狀態核心、四步結帳 opt-in、顧客／金流／工作室模擬、ATM/退款/取消/對帳/製作/品檢/出貨、同 tab 儲存、獨立 loopback harness（無金鑰、無 DB、CSP 禁止外部請求）。不是正式登入、訂單權威或實際製作；真實 server 授權、持久化及角色整合仍是無金鑰待辦。前批 runtime 9ceb0e8 / CI 49696911165 4/4 PASS（兩瀏覽器各四尺寸、DB及8項 protocol，官方 gateway 替身）。本批新測試候選 e1ee890，尚待最新 CI，不冒稱 PASS。原 main 63b9764、PR29 draft、正式資料庫／金流／費用／其他 HOLD 不動。


## PAY-REHEARSAL｜2026-12-16 開發先行、驗收集中後置
Owner：「先把驗收放到之後，先繼續往後開發」。本批不主動跑 CI、不等待/讀取回歸結果、不宣稱 PASS；既有自動 CI、測試及前一批失敗/修正歷史均保留，下一次集中驗收須以最終 runtime SHA 重跑。保留 PAY_UI_BASELINE 與 PAY_KEYLESS 順序、demo/mock/stage 互相隔離；無 ECPay 正式 key、外部請求、正式 DB/部署/flags/main/費用變更。
- 新增 `supabase/pay_rehearsal_candidate.sql`：僅 disposable 本機演練，非正式 migration。私有 schema、RLS、禁止 anon/authenticated/service_role 直接表存取，public invoker RPC 只供 server service role 呼叫，內部 definer 函式逐次驗合成 actor/guest capability。不可變 V4 snapshot/hash/價格，會員綁定與 guest 隔離、會員/owner 20筆分頁、provider 無原設計；append-only 事件、row lock、CAS revision、同事件 replay、付款/退款識別唯一，付款金額/ATM/取消/延遲入帳/對帳/退款/核對設計 hash/模擬製作品檢出貨。所有 state manufacturingReleased=false。三日 ATM 到期以 DB clock 判斷；立即模擬逾期沿用原 mock，持久化到期測試需隔離時鐘/fixture。政策仍為示意。
- `cat-pay-rehearsal.mjs` / `cat-pay-rehearsal-http.mjs`：server-side V4/價格契約、獨立 capability hash、固定 loopback origin/host、JSON/限量、局部 limiter、只允許 create/detail/list/apply；local REST adapter 僅 http://127.0.0.1:54321。無正式 route。`cat-pay-order-identity.mjs`：未掛載的真實會員/Studio owner 身份橋接，重用 verifiedAccountIdentity、已確認 email 與 active session、伺服器查 studio_members active owner；真實 DB 交易內再次核對 session/role、正式持有權及適用權限仍未整合，絕不將真實帳號與 synthetic actor 混用。
- `checkout-demo.html` / `cat-checkout-demo.js` 新增本機 127.0.0.1 明示 rehearsal=1，沿用四步 UI；合成收件資料、可選合成會員憑證，create 前保存原 request，失敗恢復同一 request；`pay-rehearsal.html` / client / UI 讀取 server 訂單、訪客查詢、會員與工作室清單、provider 指定單、事件操作與鎖定設計下載。角色由 DB 判定而不是切換選單。原 mock=1 獨立功能保留。仍須驗收 UI 初始化、跨角色隔離、異常/競態、REST RPC、私有 schema 權限及回歸。不是正式客戶端/正式管理後台。
- 本機入口 `tests/pay-rehearsal-harness.mjs`（僅綁 loopback 8768、禁止 form-action/外部連線）及 `tests/pay-rehearsal-actors.mjs`（僅生成合成 capability/SQL，禁止放 repo/CI）。之後在獨立 local Supabase 先由管理者安裝 candidate SQL（本批未執行），設定 PAY_DISPOSABLE_DB=1、PAY_REHEARSAL_LOCAL=1、PAY_REHEARSAL_DB_URL=http://127.0.0.1:54321、PAY_REHEARSAL_DB_SERVICE_KEY=本機服務端 key，執行 node tests/pay-rehearsal-harness.mjs；不需要 ECPay key。完全不需 DB 的舊 mock harness 8767 仍可用。
- 本批 runtime f980f8e0713dc40edeb7efd1f277fd6fa240282f：IMPLEMENTED_UNVERIFIED；未執行 SQL、未啟動 harness、未實測 UI/REST/Auth/CI、未建立正式資料。下一批繼續無金鑰正式候選：可信顏料/設計核驗、正式交易資料與 session/owner 權限契約、工作室既有介面接合、付款 adapter 與設定狀態頁，完成相關功能後一次集中安全/DB/browser驗收。外部綠界 stage、正式 key/migration/真實交易保持後置。


## PAY-AUTHORITY / STUDIO-PREVIEW｜2026-12-16 無金鑰連續開發
依 Owner「繼續」沿用前批開發先行、集中驗收後置。main 63b9764、PR29 draft；不手動執行或等待 CI，不安裝 SQL、不改正式環境/flags/金鑰、無實際收款或製作、其他 HOLD 保持。
- cat-pay-material.mjs：重用現有 V4 canonical/validateDesign 與 Studio studio_palette_versions/geometry；server 比對原設計公開色票與指定權威版本、拒絕不符/停用顏料及偽造實體 code，保留原設計 hash、render、配戴、數量、固定底材及三珍珠／耳設定；左右候選實體顏料、原版本與目前色票異動比對，manifest hash。包含被覆蓋筆畫，條紋衍生顏色暫保守列全部啟用顏料，非精確上色清單／實物可製作保證。人工核對須綁訂單、revision、designHash、manifestHash，並在權威 DB transaction 驗證後才有效；本批純契約不放行。
- cat-pay-order-candidate.mjs：獨立於 mock/rehearsal 的正式候選純契約，要求 server 端明確批准的候選價格/配送/付款政策及版本、可信色票、已驗 actor、收件格式；單訂單 guest HMAC、member ID、immutable design/material/price snapshot、分離私人收件資料、customer projection 去識別及金額。尚無 hosted handler/正式持久化 RPC/claim，未批准正式政策，未處理真實個資。cat-pay-work-packet.mjs 重算設計與顏料 hash，輸出只供預覽的製作交接包，不會寫 studio_orders、無正式製作授權。
- cat-pay-settings.mjs：僅顯示環境與金鑰是否存在、商店代號／HTTPS origin 格式、旗標請求狀態；productionAvailable 永遠 false，不輸出密鑰/商店代號內容、不提供 UI 寫入。cat-pay-provider.mjs：rehearsal synthetic adapter contract（注入 ledger）及 create/query/refund intent，stage/production fail closed；尚未接正式資料庫 ledger、付款查詢及退款外部 API。保留原 ECPay 協定模組與隔離 stage。
- studio.html 新增明示 ?pay-preview=1 且既有 owner 登入才可見「訂製與金流（候選）」分頁；cat-pay-studio-preview.mjs 以既有 api/session epoch、離頁/登出 reset 接合原工作室。api/studio.js 新增 pay-preview-status、pay-preview-material 只讀 POST，需 CAT_PAY_ADMIN_PREVIEW_ENABLED=1（未設定）、既有 active owner、verifiedAccountIdentity、CAT_CHECKOUT_ORIGIN 同源、cat_account_session_active、工作室 active owner 複核。只查設定或 Studio 權威色票，不寫正式訂單/製作單。原版面/一般入口不變；無原版本 UUID 時只比對現色票，不冒稱歷史來源已驗證。候選頁未部署/未以真實管理員登入測試。
- cat-pay-rehearsal-ui.mjs 顧客進度軌、異常暫停提示及單筆合成訪客查詢憑證下載（明示動作，不進網址）；仍是 local rehearsal，不是正式顧客訂單頁。
- tests/pay-authority-candidate.test.mjs 已編寫後續集中驗收用合成色票／竄改／政策／投影／核對／密鑰遮蔽／正式 adapter 關閉斷言，未執行。既有 CI/失敗證據不刪除；需最終 SHA 完整重驗，亦需補正式 RPC、權限、工作室瀏覽器與真機測試。
- 本批 runtime f398b1b86e28cc674f599c7eaddd5fc6391aef86 IMPLEMENTED_UNVERIFIED。下一批無金鑰優先：正式私有訂單、payment attempt/event/outbox/退款與對帳的原子持久化候選及 DB session/owner 授權，將顧客/工作室正式工作台連到同一權威服務；不可把合成角色/付款直接提升為真實授權。官方 stage、HTTPS 付款通知、實際 ECPay 金鑰、正式 migration/啟用後置。


## PAY-UI-BASELINE v1.1｜視覺封存（2026-12-16）
Owner 明確要求保留歷次模擬畫面，供後續視覺驗收對照。已將 5 張獨立 SVG 圖稿及逐 ID 狀態／驗收規則封存至 `docs/pay-ui-baseline/v1.1/README.md`，固定封存 SHA `e043a8ace997df24b3e981baa59692ef9a3032c5`。涵蓋四步結帳、購買流程、付款結果、三角色無金鑰及互動狀態、Studio 訂製與金流、製作資料卡、顧客進度。依原對話文案、元件、SVG 造型、色彩及狀態重建；不是原 ChatGPT 像素截圖，也不是網站實測截圖；版距、字型 fallback、符號及靜態快照為重建選擇，示意資料不等於正式政策。保留原 v1.0 `docs/PAY_UI_BASELINE.md`、歷史 CI 與所有 runtime，不覆寫參考稿。後續按對應 ID 保存最終 SHA、實機／瀏覽器、viewport、fixture、actual 截圖及差異，實際證據與設計圖分開，重大偏離須 owner 核准。此批僅文件／視覺封存，未進行 UI 或功能驗收，未更改正式站、金流、DB、費用與其他 HOLD。


## PAY-TX｜2026-12-16 正式交易資料庫候選／原子交易管理
Owner 明確批准本批無金鑰繼續開發、集中驗收後置。新增 `supabase/pay_transaction_candidate.sql`（非 migration、未安裝）、`cat-pay-transaction-service.mjs`（server-only 未掛載、本機 RPC）及 `docs/PAY_TRANSACTION_CANDIDATE.md`。九張私有候選表、RLS/最小權限、可信 policy/色票與不可變訂單快照、私人收件拆表、訪客 HMAC/一次歸戶、DB session/active owner 複核、會員/owner 分頁、owner summary、原子建單+attempt+held outbox、row lock/CAS/event journal、獨立 synthetic evidence/receipt、付款/退款唯一引用、取消後與 ATM 到期後入帳 hold、全額退款申請/核准/確認、雙 hash 核對及 held work_preview。候選只接受合成收件資料及 SIM 交易，manufacturingReleased=false，無正式交易、實際製作或 outbox dispatcher。單一付款嘗試、全額退款為現階段示意限制；正式 provider 查詢/關閉/退款及正式政策仍未核准。`tests/pay-transaction-fixture.sql`、`tests/pay-transaction-postgres.test.mjs` 已撰寫未執行，僅 disposable PostgreSQL/stub，尚需真實本機 Supabase Auth/RLS/REST 與完整集中驗收。runtime `c5c5c31a664cd2496815de7b085021e3ebdd7cdd`，測試候選 `998fdf11a06e4af1c6d41d3b56e84636cd3c284d`，IMPLEMENTED_UNVERIFIED。未手動啟動或等待 CI、未安裝 SQL、未部署、未更改 main/flags/金鑰/費用/其他 HOLD，PAY-UI-BASELINE v1.1 原稿保持不變。下一批接合顧客及既有 Studio 權威服務、製作交接與金流證據介接層；實際 ECPay stage/正式金鑰/正式 migration/啟用後置。


## PAY-TX-UI｜2026-12-16 顧客／Studio 權威工作台接合候選
Owner「繼續」：維持無金鑰開發、集中驗收後置。新增 loopback-only `cat-pay-transaction-http.mjs`、`cat-pay-tx-client.mjs`、`pay-tx.html`/page/workbench/CSS；四步結帳明示 tx=1 接同一權威候選交易服務；訪客單筆查詢與憑證、會員清單/歸戶、owner 統計/清單/詳情/原設計參考及顏料/事件、狀態操作、已核對的只讀製作交接包。使用本機測試 JWT 經 Supabase Auth 與 DB session/owner 複核，不存 JWT，不轉移正式 Studio token；正式 Studio 只補本機工作台入口，hosted UI/API 尚未接通。新增獨立本機 harness 8769 與 CLI 合成金流事件入口，未執行。詳細 `docs/PAY_TX_UI_CANDIDATE.md`。runtime 600621d1ad6480a9068ea312701d42289a9de033，IMPLEMENTED_UNVERIFIED；未安裝 SQL、未啟動、未進行本批驗收，無正式 DB/金流/製作/部署/main/費用/其他 HOLD 變更。圖稿 v1.1 不改，獨立 renderer 仍需核對。下一批繼續製作交接原子權威與 provider evidence 契約、正式接合閘門；外部交易、正式 key、正式 migration/啟用及集中驗收後置。


## PAY-RELEASE-EVIDENCE｜2026-12-16
延續 Owner 無金鑰開發、集中驗收後置。詳見 docs/PAY_RELEASE_EVIDENCE.md。runtime fc95362709fc17844e0e13521ee32b46af6bff0f，IMPLEMENTED_UNVERIFIED。交易候選新增私有 work_authorizations、owner 原子 authorize_work/CAS/雙 hash/合成入帳證據；製作步驟必須有效演練授權，退款或對帳異常同交易撤銷授權及 held work_preview，禁止自動重啟。始終 manufacturingReleased=false，不寫正式製作單。工作台新增授權狀態及動作；離線 ECPay ReturnURL 與 QueryTradeInfo 驗章/雙證據比對模組（無 transport/ACK/DB 寫入，不能入帳）。信用卡授權不等於實際撥款、官方 DoAction 不支援測試環境，真實退款及外部付款權威後置。已準備 DB/離線證據測試，未執行；SQL 未安裝，未部署，正式 main/DB/金鑰/費用/其他 HOLD 不變，PAY-UI-BASELINE v1.1 不改。下一批收尾無金鑰本機使用、正式介面候選及啟用前置契約；保留集中驗收與正式核准。


## PAY-KEYLESS-CLOSEOUT｜2026-12-16
Owner「繼續」：無金鑰整合收尾。runtime 196af66f73679af264bc0e997842393064676d52 IMPLEMENTED_UNVERIFIED。新增 local Auth password grant + server-memory session/HttpOnly capability、三合成帳號白名單、會員/owner DB 複核、登出及跨頁；結帳/工作台不再手貼 JWT，原請求與所有 authenticated API 綁定已驗 actor，跨帳號拒絕。owner queue RPC 與 summary 共用 predicate，統計卡/待對帳/退款待辦/異常可篩選分頁。新增 guarded fixture SQL generator（只產生文字、不執行）及 docs/PAY_KEYLESS_CLOSEOUT.md 本機手冊/正式啟用阻擋清單。新 fixture 僅全新本機 Supabase，不能代替正式 authority schema；正式 Studio/ACC/外部 provider persistence/正式 release/部署仍未接通，不能說只差 key。未跑 CI/SQL/實機、未建帳號、未部署，正式 main/DB/金鑰/費用/其他 HOLD/視覺基準不動。集中驗收仍後置，保留全部既有證據。


## PAY-HOSTED-CANDIDATE｜2026-12-16 正式介接候選及集中驗收準備
Owner「繼續」；延續無金鑰、集中驗收後置。runtime（含待驗收 workflow）ff7bd578fa8a3b2ca0e1a0c9dda02a4c510b2cd2，IMPLEMENTED_UNVERIFIED。
- api/checkout.js 與 cat-pay-hosted-boundary.mjs：實際部署入口只有 GET capabilities，固定 enabled/checkout/memberOrders/guestOrders/studioOrders/externalPayments/manufacturingReleased=false，所有 POST 及 callback 均拒絕。環境旗標或金鑰不能解除硬性禁用。未部署。另有未掛載、注入式 hosted read-only boundary，沿用 ACC HTTPS origin / 已驗身份與 account-context HMAC，owner 經既有 identity bridge；只允許查自己的訂單、owner 佇列/統計，嚴格投影及分頁，拒絕 candidate/SIM namespace。真實 readService/DB 權限仍未實作或安裝；注入式契約不是正式資料權威。
- account.html/client 新增預設隱藏「查看我的訂單」，僅既有 member 身份及 capability 同時可用才出現；orders.html/client/css 準備正式會員唯讀清單、詳情、進度與跨分頁身份變更清除，當前顯示未開放。未接真實結帳或正式寫入。Studio preview 新增讀取正式停用狀態，不提供正式交易操作。Vercel 設定只增加候選 API bundling/私人頁 headers，未部署或更動 env。
- cat-pay-ecpay-transport-candidate.mjs：離線注入 fixture transport，生成已簽章的 QueryTradeInfo request 並交叉核對通知與查詢；不使用預設 fetch、不得正式模式、結果永不入帳/放行。正式 provider transport、實際證據持久化與原子入帳、真實收件、正式製作釋放及退款仍未完成，不等於只差 key。
- tests/pay-hosted-boundary.test.mjs 及 .github/workflows/pay-consolidated-candidate.yml 已撰寫未執行；僅 manual workflow_dispatch，分組 syntax/offline contracts 與 disposable PostgreSQL。GitHub 要求 workflow 在 default branch 才能 dispatch；現階段可由 Codex 在隔離 checkout 執行同等命令，或集中驗收時另核准 CI 路徑，不為觸發而合併 main。既有 stage/browser workflow、未驗收/失敗紀錄保持；仍須完整 local Auth/REST、兩引擎/真機、V01–V09 圖稿、既有功能回歸及安全驗收。未啟動任何測試或 CI。
- 本批結束後凍結非必要無金鑰功能開發，集中驗收以實際缺口修正為主，勿無限增加候選層。正式政策、外部證據及正式寫入/授權需獨立實作與驗收；正式 key、正式交易/DB/migration/部署需 owner 核准。Supabase API grants/RLS 官方文件已查閱，changelog.md 無法讀取，後續補核對。main、正式 DB、費用、其他 HOLD、UI v1.1 不變。


## PAY-QA-01｜2026-12-16 集中驗收：已執行範圍 PASS
Owner「繼續」正式由開發收斂進入 QA-01，未新增功能。候選 runtime bcc652d6a719caacce6839bb2bb0de71ef3a53b3，main 63b97648f9d98ad69dabfc8ec8a35a134fa699d5。為避免合併 main 才能 dispatch，僅將 pay-consolidated-candidate.yml 加入候選 PR 的 path-filtered pull_request trigger。實際 GitHub Actions run 49715935731 兩工作均 success：offline-contracts job 153147544525，node --check 通過、20/20 tests PASS、0 fail；candidate-postgres job 153147545208，獨立 PostgreSQL16 cat_pay_tx_test、合成 auth/studio authority fixture、candidate SQL 成功 COMMIT、2/2 整合測試 PASS、0 fail、0 skip。實際 job log 已讀取。覆蓋並發4次建單、單一 recipient/attempt/outbox、私人資料隔離及 anon/authenticated/service_role 直接表拒絕、兩會員歸戶競爭、5次入帳重送與異 eventId 去重、金額衝突、付款後對帳/核對、授權前不可製作、3次授權去重、退款申請撤銷授權及 held outbox、4次退款重送、淨額守恆、owner/session 失效、取消後入帳及 provider reference 衝突回滾。預期拒絕的 SQL ERROR 屬負向測試，不是 CI failure。舊 stage/mock/browser CI run 49708655671 在 a2f2ce7（runtime 同前，workflow 變動前）4 jobs success；新 run 49715935647 的 protocol/stage-postgres success，兩瀏覽器 job 最後查詢仍 in_progress，不宣稱新 run 完整 PASS。QA-01 僅已執行測試範圍 PASS，不能推論真實 Supabase Auth/REST、owner queue 分頁、候選 ATM 到期、製作/退款競態全部通過。下一階段 QA-02 須補上述證據、真實獨立 local Supabase Auth/session/RLS/REST 與跨帳號安全；QA-03/04 UI v1.1/真機/全回歸仍待驗收。正式交易資料權威及外部綠界仍未完成；不合併 main，不安裝 hosted DB，不啟用、不變更正式金鑰/費用/其他 HOLD。


## PAY-QA-02｜2026-12-16 身份、權限與安全集中驗收（部分通過）
Owner「繼續」：僅驗收原範圍。新增 tests/pay-tx-security-http.test.mjs（實際 loopback HTTP，注入合成 Auth 回應，非真實 Supabase）及擴充 tests/pay-transaction-postgres.test.mjs：session/cookie、角色冒用、跨來源、同 cookie 帳號切換與舊身份阻擋、登出/逾期、owner queue/統計/分頁、ATM 取號前拒付/逾期/延遲入帳、製作與退款競態及撤銷。實際 CI 49716478344（8065f0f）offline 21/21、PostgreSQL16 3/3，0 fail/skip；最新 runtime 5024bba61f010726539bbcb8794baa4f1528e5eb run 49716562536 重驗 offline job 153149611758 21/21、PG job 153149611370 3/3，全通過且已讀 log。QA-01 舊版 run 49715935647 四 jobs（含 Chromium/WebKit）已確認全部 success。新增 tests/pay-tx-real-supabase.test.mjs 與同 workflow 的 local-supabase-auth-rest job 153149611734（固定 CLI 2.75.0、全新 runner local stack、只合成帳號、no hosted credentials）；最後查詢仍 in_progress / Start fresh isolated local stack，未取得真實 Auth/REST 測試結果，不列 PASS。無正式 DB、main、部署、金流或新付費服務變更；GitHub Actions 使用既有配額，未核對帳務。Supabase changelog.md 無法讀取；已參考官方 local CLI 指南 https://supabase.com/docs/guides/local-development/cli/getting-started 。下一批先讀 run 49716562536 最終結果、必要修正及重驗，再判定 QA-02 是否完成；QA-03/04 與正式介接/啟用仍後置。UI v1.1 不變。


## PAY-HANDOVER｜2026-12-16 最新交接入口
請先讀 `docs/PAY_HANDOVER_2026-12-16.md`。已查證 runtime 39214685b1e6148b68ad054b700e052d68d41210：QA02 run 49716562536 全成功（25/25）；QA03 run 49717429755 四 jobs success、21/21 offline、3/3 PG、雙引擎各 1/1 Auth/REST/browser、68 張 PNG（artifacts 16963060760/16962561627）；舊回歸 49717429784 四 jobs success。未人工檢視 PNG/manifest、真機及全功能 QA04 待完成。下一步直接比對圖稿與截圖，補缺口、集中 QA04；不重跑無變更的已驗收批次、不合併或啟用正式交易。最新交接文件優先於歷史 pending 狀態。此批只寫文件，不修改 runtime。

## PAY-QA-04｜開發期正式站受控驗收（2026-12-16，Owner 已核准）
Owner 說明正式站尚未對外開放、目前只有測試帳號，明確同意改採現有 Vercel + Supabase 受控驗收。此決策只取代 PAY 舊有「必須建立獨立本機環境、禁止任何部署」的驗收手段，不取消安全、備份、回退、CI、權限或其他 HOLD。現有主線仍須先通過相關 CI 再進正式站驗收；預覽自動部署可沿用既有 Git 整合，不建立長期平行主機、不提高方案或增加付費服務。實機交 Muse／人工。
- 本輪採已封存 v7r1（SHA-256 97e2cb6819c33027ec0a8f155150bcd96031ed3fab7a3b7d738baf921bc3b899），7 檔 373+/32−，遠端原始 20 hunks 精確核對。以完整 repo CI 集中驗收；先前隔離及 Muse v6 證據保留，不能延伸為 v7r1 PASS。相關 CI 紅燈或未執行須如實記錄，不降斷言，不重跑無關歷史 PASS。
- 正式基準：main 63b97648f9d98ad69dabfc8ec8a35a134fa699d5、Vercel production READY dpl_A8gybhLwF7UfdCZFndsZhNoFxhZC；Cat-studio DB PostgreSQL 17.12，唯讀盤點 auth.users=2、studio_members=1、studio_orders=0、studio_palette_versions=4、cat_account_items=0、gallery_works=3；33 public tables RLS enabled；candidate schema 不存在、ACC session RPC 存在。帳號性質依 Owner 說明，不由計數推斷；RLS enabled 不等於權限完備。正式資料非空，禁止 reset/drop 或安裝 disposable fixture。
- 正式受控測試限現有核准功能與合成資料、指定測試身份；不得因網址未宣傳假定不公開。交易測試仍需 server-side 測試身份白名單、HTTPS/同源/session/RLS、鎖定 palette/policy、獨立可識別測試資料、無外部付款／退款／正式製作副作用。不得將 loopback harness、local cookie、synthetic fixture 或 candidate SQL 直接掛成 hosted authority。先唯讀核對 schema/grants/backup/rollback，必要正式 migration 或 flags 改動仍須獨立明示核准；不得修改既有作品、色票、照片及校正資料。
- CI 保留臨時 PostgreSQL/Supabase 及 Chromium/WebKit，僅在 CI 做破壞性、競態、故障注入及全量權限測試；本機 Docker/CLI 不再是一般驗收前置。現有正式 ACC/Gallery/Studio、創作和下載可依實際權限做非破壞回歸。正式交易入口硬關閉、真實金流/退款/自動製作及其他 HOLD 不變；測試模式≠正式商業啟用。
- 下一步：先將 v7r1 一次提交既有 PR29，核對 CI 及 Preview；若 CI 全綠且安全閘門核對完成才推進 main/正式站受控回歸。Hosted 交易測試接合尚未完成，不把本機 B05 當 hosted PASS。正式真實金流啟用仍須另批准。既有計畫歷史完整保留。

## PAY QA04｜正式站受控測試訂單（2026-12-16）
PR29 已合併 2549f6ad，main b6b6cb8586b8dce43b545e14456791989a784043（UIUX-06 精確 PAY blob 凍結守門修正）。候選 9c86ce9d 九工作 PASS、雙引擎實際本機 Supabase 78 截圖；正式部署 MVP-06 與既有全站回歸 18 workflows PASS（含 UIUX-06 修正 49823233329）。Gallery worker 49822887158 renderer_failed 與 V23-02c 49823233589 coat guard FAIL 是 HOLD，保持失敗證據不恢復。正式 DB 唯讀確認 auth/session/studio/palette 欄位相容，備份/復原可用性未確認。下一步：docs/pay-hosted-test/hosted-test-order-candidate.sql 僅審查候選，重用既有已驗收交易 create/detail/list/quote_context 權威，獨立 test-only namespace，空白名單及政策，無匿名寫入、付款/退款/製作 API，合成收件資料、每測試會員20筆上限；新單核對現行色票，舊單重試不換版本。CI 加入同一 disposable PostgreSQL job，尚未驗收。不是完整 hosted checkout；未安裝正式 DB、未開 flags 或改 api/checkout.js。待 CI、正式備份與回退確認後，依 AGENTS 另行核准 migration/測試身份/旗標及 hosted HTTPS/ACC context adapter；真實金流與其他 HOLD 保持不變。

## PAY QA04｜Owner 常態非破壞性開發授權與正式資料層安裝（2026-12-16）
Owner 明確核准：「同意這項常態授權」。此決策取代 PAY QA04 舊有每次非破壞性 migration 必須另行核准的程序：通過相關 CI、確認目標、非破壞性及安裝前後資料/權限完整性後，可直接安裝於現有 Cat-studio Supabase 並建立可辨識合成測試資料；沿用既有 GitHub/Vercel，依驗收閘門推進。不授權刪除或覆寫既有資料、破壞性 DDL、真實付款/退款/製作放行、增加費用或恢復 HOLD；上述仍需明示批准。不得將常態授權解讀為一律可開放正式商業入口或解除安全限制。正式交易測試旗標、指定身份與 HTTP/UI 接合須依已核准範圍及實際安全驗收推進，禁止未驗證公開寫入。
- PR30 head e2c865a90e719734280406e38d17d3008d2a6181，CI 49826441498 四工作皆 success，PostgreSQL job 153522606307 原交易 3/3、新 hosted-test 1/1，含空白名單、重試、色票、跨帳號、上限併發與硬性 HOLD。
- 正式 Cat-studio (bbcnzswbsjbssdtjjitt) PostgreSQL 17.12、Free 方案；無已核實完整備份或實際還原證據，不能當作有自動每日備份。此次僅全新空 namespace、單一交易、無既有表/資料變更；保留原資料及停止入口的回退方式，不以全庫還原或刪除測試表作為自動回退。既有 33 public tables 筆數與內容摘要安裝前後 33/33 一致。完整備份/還原另行保留為尚未驗證；涉及既有資料的變更不得以此局部檢查取代備份。
- 已透過 Supabase apply_migration 成功安裝 `cat_pay_hosted_test_order_authority`，migration history version `20261216150510`，精確來源 `docs/pay-hosted-test/hosted-test-order-candidate.sql` blob `308a74b25ce0c8ec1bcf9658ccde5252ab8c1aa0`，未修改 SQL。七張 cat_pay_test_private tables 均空、RLS=true、anon/authenticated/service_role 無直接表權限；四 public RPC 均 SECURITY INVOKER、僅 service_role EXECUTE；正式 DB 角色負向執行 4/4 PASS（service_role 無效會員身份、guest、anon、authenticated 拒絕）。Security advisor 新區域 rls_enabled_no_policy INFO 屬預期（刻意不開直接資料表政策），不新增寬鬆 policy。其餘 advisor 不在此批修復範圍。
- 本次未 seed 白名單、價格、訂單；未掛正式 API、修改旗標或啟用金流/退款/製作。下一步完成 Hosted HTTPS/ACC context adapter 與實際正負向 CI，仍須正式站受控 HTTP/實機驗收；不將空 schema 安裝等同完整 hosted 交易 PASS。所有其他 HOLD 不變。

## PAY-QA04 A01–A06｜集中開發批次（Owner 已核准）
2026-12-16：採三階段分工 A ChatGPT 自主開發/CI/Supabase/Vercel、B Muse 集中正式網頁驗收、C Mason/斑斑最終真機與實體/商業政策人工驗收。無新專案、費用、HOLD 恢復；不重複未受影響的歷史 PASS，實機與 CI 分開記錄。
A01–A06 同一候選提交：新增 api/pay-test.js 獨立受控 HTTPS endpoint（原 api/checkout.js 硬關閉、無 provider/callback/refund/release）；嚴格 production environment + CAT_PAY_HOSTED_TEST_ENABLED=1 + existing CAT_ACCOUNT_ENABLED，exact origin/Host、ACC HttpOnly session/context、DB test allowlist/active owner、server-owned synthetic-v1 pricing (hosted-test-v1 800/80/0 max5)。已安裝 SQL 308a74b 完全不改；兩個現有確認帳號/1 owner/1 非工作室會員由唯讀計數確認，白名單/價格政策仍未 seed，flag 未修改。正式 studio_members authenticated SELECT=false，owner 用現有 Studio bearer 驗證 Auth/session，再由已安裝 RPC 原子核對 active owner/test role，不放寬 DB grants。
顧客入口 account.html 指定會員才出現；/?checkout-hosted-test=1 完整 editor→同源 quote/發布色票校驗→checkout-test.html 四步測試，與原 local checkout 分離。僅可填入固定合成資料，server 鎖定原設計/材料/價格，不連綠界。sessionStorage 獨立 snapshot/pending，使用穩定非授權 account binding 防跨帳號重試，原 requestId/token 保留、先 detail 查詢再重送原 body；完整回執後可由會員 orders.html 查回。跨帳號、登出、頁面隱藏清除顯示。studio.html?pay-test=1 使用既有 owner 登入、唯讀訂單與 NPR 設計/鎖定實體色號/工作預覽摘要，沒有正式製作操作。未新增 guest hosted 寫入或付款狀態操作。原本 local guest/會員流程 CI 保留。
集中 CI：現有 offline + PostgreSQL + real local Auth/REST Chromium/WebKit，加 hosted adapter fake HTTPS/Auth/REST negative/contracts、雙引擎實際 editor/checkout/模擬丟失回執/retry/跨帳號/owner module、UIUX-06 frozen backend gate（新增單一 exact blob api/pay-test.js，其餘不豁免）。Mock HTTPS 不等同真實正式站 Auth/REST，也不等同真機。CI 待實際結果；不宣稱 A01–A06 完成驗收。下一步同批 CI 全綠/修復後，再 seed 已核准的兩個現有測試身份及合成政策、核對 grants/資料、合併/正式部署、controlled flag/HTTP 正負向。Muse 待 A 全部完成一次性交付，真實金流/退款/製作 HOLD 不變。

### A01–A06 集中 CI 修正（2026-12-16）
418113d 集中 run 49834567369：offline 23/23、PG 4/4、Chromium（real local + mock HTTPS）、UIUX-06 PASS；WebKit real local PASS，新增 intercepted HTTPS 在 #catCheckoutDemo 保持 hidden 而 timeout，未證明原因，不當作產品 PASS。Stage 49834565897、display 49834565895 均 success。僅修正 QA fixture：兩引擎使用真實 loopback TLS、短期自簽憑證、Secure HttpOnly cookie、原始 request headers（不合成 Origin/Host/Cookie），外部網路封鎖，Auth/REST 仍為合成 fixture，記錄無秘密的 request status/headers presence。產品 handler、cookie、API/SQL、CI 安全閘門不變。未合併、未 seed/開旗標，待新 CI。

### A01–A06 第二輪 CI 修正（2026-12-16）
e67f3a0 run 49840343442：offline、PG、UIUX-06、WebKit（real local + loopback TLS）全 PASS，Chromium real local PASS，loopback TLS fixture 因瀏覽器自動重送同一個已提交請求並取得正常回執，測試仍等待 #resume 而 timeout。診斷紀錄顯示 create 200 丟失→create 200；不把此輪標記全綠。只修正測試：所有 transport replay 在手動恢復前均丟失回執，驗證重送 body 完全一致、已提交資料庫只有一筆、恢復後 create 次數不增加、另一帳號不可讀；兩引擎沿用真 TLS/實際 cookie。原產品程式與 SQL 不變。Stage 49840343348 / display 49840343564 均 PASS；未合併、未啟用正式站白名單或旗標。

## PAY-QA04｜Muse 階段 B 回收與 FIX-01～06 集中修正（2026-12-17 Asia/Taipei）
正式 main ac94b0d，部署 dpl_4oUZZ8r2iSpKDSHNgtHU9tiZzro5 READY，第三輪 CI 49843127230 與主線有效 16/16 PASS；Owner 已明示啟用測試旗標、兩身份與 hosted-test-v1（800/80/0），正式 Supabase 角色驗收 8/8。Muse ZIP SHA256 b81168ce92c10422ba38813ec591edd8023c7e4a027492bb5977b34f64e4c394 完整性核對；B01/03/04/05（匯入未驗）/07/08/09/10 PASS，B06 FAIL（收藏 P1），B02/B11 BLOCKED。DB 直接確認唯一測試單 9eb491d8-de24-4441-bb9b-593afd173496、880、pending、received/refunded=0、attempt pending 無 provider/ATM、held outbox 1、events 0、production orders 0、account items 0。保留原訂單，不再建立正式測試單。
FIX-01：明確收藏時先本機備份、固定快照、fresh session-mode、epoch/context/canvas 檢查、readback 比對身份/seq/name/design/render 後才顯示雲端成功，保留原 idempotency journal。FIX-02：既有 viewport transform 延伸桌面滑鼠 pan/zoom/reset；不修改設計。FIX-03：首頁草稿/JSON 入口，成功匯入進創作室。FIX-04：會員頁即時顯示測試資格。FIX-05：珍珠開關狀態對比及復原歷史提示。FIX-06：雙引擎 320/390/844/1280 viewport 與桌面 pan、不畫入、收藏初次 probe 失敗及讀回回歸。候選尚未 CI；真機仍待 C。原本 API/SQL/交易旗標、真實金流退款製作、其他 HOLD 不變。不得將候選/CI 等同正式站 Muse 複驗。


## PAY-QA04｜Muse 第二輪複驗與缺陷修正候選（2026-12-17 Asia/Taipei）
基準 main 48c237371d62d7575d6bb3491ef0a1c48e123382；Owner 回收證據 ZIP SHA-256 df07095eca09b793a7bc48cca2c58d72a73087e2f8be4372e933ad55785ab66f，ZIP CRC 完整。報告總判定 FAIL/BLOCKED。B06 P1：合成收藏確實保存、桌面手動刷新後查回，但手機同會話與桌面初次清單假空、登入確認卡住；FIX-03 P2：舊未命名草稿與已收藏作品提示混淆；桌面 JSON 匯入/草稿恢復、縮放平移、合資格入口、珍珠/復原/下載、會員既有訂單查詢依 Muse 報告 PASS。兩張縮放 PNG 位元相同（100%），不作 156% 獨立截圖證據。B11 hosted 四指定 viewport、無資格會員、owner 查回、手機 JSON 匯入與真機仍 BLOCKED；不將模擬證據冒充真機。正式 DB 唯讀查核 account_items=1、test_orders=1、pending 未放行=1、held outbox=1、studio_orders=0；保留全部資料，未新增訂單、未改 DB/flags。main 回歸 14 workflows 中 12 success、2 failure：GAL independent worker 49971887998/job154031908224 與 isolated DB 49971888050/job154031908428 均 renderer_failed（後者另 assertion）；不是 PAY CI 全綠，不解凍自動 renderer，現行藝廊路徑安全仍需保留失敗證據、核對是否僅 HOLD。
本候選最小變更：cat-account-collection.mjs 將導航/可見度/手動刷新合併排隊，避免 busy 丟失讀取及舊 epoch 清除新身份；新保存需 detail 及 list 投影確認同件 itemId/seq，初次空清單有界重試；登入鎖等待設上限，仍不降身份/授權/冪等。index.html 顯示實際 archived draft 名稱及備份時間，與收藏分離，不刪草稿。tests/account-browser.mjs 與 tests/pay-hosted-test-browser.test.mjs 新增 transient empty、首次讀回/直接導航、舊未命名草稿與已收藏並存的 fixture 回歸。候選 IMPLEMENTED_UNVERIFIED，非已定位全部 hosted 根因；需集中 CI、核對失敗後再合併及部署，Muse 僅複驗 B06/FIX03，已 PASS 不重做，剩餘 BLOCKED/C 依既有門檻；所有其他 HOLD/金流/費用不變。


## PAY-QA04｜R3 Muse evidence and Clay correction candidate（2026-12-17 Asia/Taipei）
R3 evidence ZIP SHA-256 bec0537cf6f99927befdb9e2e8ef096002f6a0057e631a1fb64e7d486e5d8ec4；CRC 正常，manifest 20/20 bytes+SHA-256 matches。正式基準 f6a0b52de8621fb2dc047e6295a3adb248f3e8e7，PR32 candidate 9/9 CI，main push 14/14 success（含原 HOLD renderer 測試；不解除 HOLD）。Muse R3 FAIL/BLOCKED：B06 首次讀回/切換/刷新 PASS，但原收藏快速保存後出現第一份裝置副本，帳號卡片假空或登入確認卡住；桌面草稿恢復、JSON 匯入、縮放操作 PASS，草稿同名區別與目前畫布名稱仍有 UX 問題；手機會話、四尺寸 hosted、無資格身份、owner、登出跨身份及真機 BLOCKED/NOT RUN。PNG 是本輪 PDF 第一頁轉圖，非原始 viewport 截圖，不擴張證據。未建立新訂單或新雲端作品，報告原合成收藏原內容重存，裝置新增副本一份；不刪資料。
原始碼確認缺陷：正式預設 Clay collectionCard 不含 .v42-quick；refreshDeviceCards() 卻無條件對 null 呼叫 .before()，可中斷登入/收藏刷新。以安全 anchor（legacy .v42-quick / Clay .clay-book-delete / append fallback）修復，刷新例外明確可重試、維持私有 DOM 清理及權限檢查；原收藏更新需核對 detail 及分頁 list itemId/seq，保留 CAS/冪等。首頁獨立裝置草稿備份標籤（不是帳號收藏、同名亦獨立），畫布名稱可辨識。tests/account-browser.mjs 增加正式預設 Clay 原收藏 quick-save、第一份裝置副本、刷新/reload/登出，雙引擎；hosted fixture 核對草稿身份與畫布名。候選未驗證，不宣告 hosted PASS；集中 CI 後才合併，保留合成作品及唯一測試訂單，不改 DB/flags/真實金流/製作/費用，其他 HOLD 不變。下一次 Muse 僅針對同一 B06 重現與草稿 UI、可取得的未驗項目；無憑證/裝置能力不可冒充 PASS。


## PAY-UX-01～06｜訂製優先流程（Owner 核准，2026-12-17）
Owner 實機回饋：完成繪圖後找不到下單付款，原 Clay 完成頁收藏/投稿優先、訂製藏於外觀摺疊並命名為下載作品。Owner 明確同意依建議修正 PAY-UX-01～06。基準 main b725f8c6dfbd62cb772a1ab0fc85b707d22f4aa6／PR33 9/9；R4 正式站 B06 核心缺陷 PASS、手機 JSON PASS，完整 hosted 身份/乾淨裝置、真機 C 仍未閉環；main 13/14，獨立 renderer_failed（HOLD），不重啟。PAY-QA04 結案暫停，先改善購買動線。
01 首頁商品定位與三步訂製、02 繪製後確認設計、03 完成頁以可見訂製 CTA 優先（不藏在 details），收藏/分享/外觀其次、04 裝置及私人帳號收藏提供既有快照訂製入口，會員投稿由原管理詳情讀原設計；保留取代確認/身份複核、不自行收藏或上傳訂單、05 既有受控 hosted 測試按鈕移至訂製頁首屏、資格未確認/拒絕給出明確文案，普通入口只提供人工洽詢與下載，不導向真實付款、06 Chromium/WebKit fixture 檢查首屏 CTA、四尺寸、既有結帳與重送、無資格及普通入口 fail-closed、收藏到訂製零額外寫入。NT$800 僅預計參考價，正式售價/運費未批准，不當作正式報價；測試 server quote 權威不變。原付款/退款/製作放行硬關閉；仍須原 HTTPS/同源/allowlist/身份/色票/合成資料 gate；不改 API/SQL/金鑰/旗標/配件規格/既有作品/新費用/其他 HOLD。保留 legacy comparison 路徑與既有 UI/安全回歸，修改僅 Clay customer flow。候選 IMPLEMENTED_UNVERIFIED，待集中 CI、正式 alias 與唯讀安全核對後再局部 hosted/真機驗收，不建立額外正式測試訂單。


## PAY-UX｜Owner 實機視覺與模擬結帳修正（2026-12-17）
PR34 candidate 8466dd0 9/9 PASS，main aff21e74f43cca041c0673d49e8ac1472dc54156 14/14 push success（獨立 renderer 仍 HOLD），正式 alias READY dpl_C3v4RVWRttV2QCmz4MRAvRRfDLDg。Owner 兩張截圖指出完成頁與訂製頁欠精緻、一般入口只到下載/私訊而沒有模擬結帳。沿用 PAY-UX-03/05/06，不另增功能範圍：完成頁取消厚重操作框、獨立估價及圓角主 CTA、次要功能低對比邊界；訂製頁保留顧客雙耳 SVG（獨立 ID prefix）、作品名/珍珠/預計價格，品牌參考實品與 PNG/JSON 收於預設關閉 disclosure；保留人工洽詢。普通 Clay top-level customer exact empty query 顯示「開始模擬結帳」，只沿用既有 checkout-demo.html 無 query 的本機 DEMO mode，以 sessionStorage 保存當次設計預覽；使用固定合成配送資料（readonly），不打任何 checkout/payment API、不建立 server/正式訂單、不收款、不連綠界。原 explicit hosted-test memberSession/allowlist、local tx/stage/mock gate 不變；非資格者仍不能進 hosted transaction；不改 API/DB/flags/金鑰/費用/正式付款/退款/製作與其他 HOLD。測試保留既有雙引擎 hosted 與收藏安全，新增普通訪客原設計雙耳、四尺寸、模擬 CTA 首屏、固定配送、完整 DEMO 成功及零 API/外部流量/額外訂單斷言；待 CI 實際結果，不宣稱 PASS。預計 NT$800 非正式報價。未建正式測試單，先凍結 PAY-QA04 結案至新版實機驗證。


### PAY-UX PR35｜WebKit 橫向回歸修正（2026-12-17）
候選 4527a283：ECPay 50018895234 4/4；PAY 50018895201 初次與重跑均 4/5，兩引擎 hosted HTTPS fixture（含普通訪客 DEMO、零付款/API 流量）通過，唯 WebKit account-browser 舊比較路徑 /?release=mvp 844×390 的 v55Finish3D 首屏斷言失敗（jobs 154186971729、154190522210）；非新結帳缺陷，確切失敗座標未被舊測試記錄。修正非 Clay 短橫向 previewRow 置於左側作品圖上方，與右欄命名/收藏/帳號訊息獨立；CSS 兩欄、44px 最低觸控、保留作品尺寸及全部既有操作。測試等待實際媒體條件與 DOM 就位、兩個 animation frame，保留五個控件首屏/44px 斷言並增加左右邊界與失敗座標。待新 exact head 集中 CI，不宣稱修復已通過。普通 DEMO、受控 hosted、API、DB、flags、金流、費用及 HOLD 不變；未合併、未部署。


## PAY-UX｜實機追蹤網址修正（2026-12-17）
PR35 candidate 691e047 9/9 PASS；main fec074fe846f420b665b4a7338650823a90d09e0，production READY dpl_5dGJTE8ngt71kMBN8DSFMY4U8cUt；push 13/14，MVP-06 deployed smoke 50026744184 因備份預設收合、舊測試未展開而 download timeout。Owner 實機截圖 URL `/?utm_source=chatgpt.com`，新版訂製頁存在但缺少 DEMO：原 ordinarySimulation 僅 candidateParams.size===0，行銷來源參數誤阻擋。修正普通 Clay 入口允許已知 UTM/廣告追蹤鍵與單一既有 pigment=flat/natural，不移除 URL、不放寬 hostedTest/localTx exact query、未知或交易控制參數不自動當普通模式；普通 DEMO 固定導往無 query 的 checkout-demo.html，無付款/訂單 API 或正式資料庫寫入。雙引擎測試新增 clean root、Instagram 多追蹤、pigment、混合 hosted/tx/未知參數拒絕及 Owner exact tracked link 完整四步，網路監控自導航前開始；正式 MVP-06 smoke 先展開備份再驗證 PNG/JSON、使用實際 UTM 入口並完成 DEMO。僅 PAY-UX 既有範圍，不啟用金流、不增費用、不修改 DB/flags/API 或 HOLD。待 exact candidate CI 與部署後 smoke，不宣稱已修復正式站。


## PAY-CFG 01–06｜Owner 核准金流後台與正式營運整備（2026-12-17）
Owner 對後台輸入/儲存綠界金鑰、營運政策與六項規劃回覆「可以」。正式範圍及驗收順序見 docs/PAY_CONFIG_PLAN.md；真實收款/退款/製作放行、費用、其他 HOLD 仍需明確獨立批准。基準 main 546eef2：PR36 9/9，MVP-06 deployed smoke 50032281308 success，main 13/14，獨立 renderer_failed HOLD（50032281342/job154232862337）。唯讀確認 Vault 0.3.2、service_role 有 decrypted view SELECT，故採 Vercel server AES-256-GCM 主金鑰加密後再 Vault 保存，不修改既有 Vault grants；測試/正式分離、版本/AAD/CAS/近期 owner session、immutable policy drafts。新增純模組、未安裝 SQL 與單元/真實 disposable Vault/Auth/REST 斷言，接入集中 CI。候選 IMPLEMENTED_UNVERIFIED；CFG02 HTTP/Studio UI 尚未接合、CFG03 資料層候選、CFG04–06 待推進。一次性 master key 尚未建立，未讀/寫既有秘密、未變更正式資料庫、金流、環境變數、費用或其他 HOLD。現階段不需要 Owner 提供 ECPay key；先通過核心測試再接後台。


### PAY-CFG｜第一輪 CI 與密文格式修正
候選 aba362f run 50040052646：offline-contracts、candidate-postgres、customer-regression success；兩個 local-supabase-auth-rest 失敗，Chromium 154259575842/WebKit 154259576703，首次並發儲存期待單一成功但實際0，尚無 Vault 成功證據。原 SQL 使用 PostgreSQL ARE 不支援的 `{1,512}`（官方上限255），為確定的缺陷、推定此次原因（舊 log 無 SQLSTATE，尚未閉環）。修正為 length 1..512 與合法字元分開檢查；保留密文長度界限、CAS、owner/近期 session 與 hard-off。不合格密文0長/513長/非法字元須 cfg_invalid 且 version仍0，並發敗方須 cfg_conflict；錯誤診斷僅 HTTP status/SQLSTATE/allowlisted label，不輸出 body/secret。新候選待集中 CI。未接正式 API/Studio UI、未安裝正式 SQL/金鑰、無 DB/flags/金流/費用/HOLD 變更。核心 Vault 寫入未通過前不將設定暴露給正式後台；通過後接 CFG02/03。


### CFG01 PASS、CFG02/03 接合候選（2026-12-17）
8d13082 集中 CI 50040924799 5/5 success；offline 26/26、Chromium 154262565972/WebKit 154262566085 均實際 isolated Vault/Auth/REST PASS（加密封裝、獨立環境、版本/CAS、無明文、近期 owner/撤權及政策驗證），ARE 修正有效。新候選新增獨立 api/pay-config.js（default off，固定 blob 379eb13a879530dc798cd0e7184dbf090859df4f、保留其餘 frozen gate），cat-pay-config-handler.mjs（production flag、exact HTTPS origin/host、verified provider token/live session、近期 password AMR、DB transaction 再驗 owner、body 4KB、safe projection、封裝後才 RPC、無 key read/enable/provider）、cat-pay-config-studio.mjs（studio.html?pay-config=1 exact opt-in Owner panel，普通/hosted test view 不變；測試/正式分離、完整三項 replacement、政策草稿、送出/錯誤/換頁/logout/pagehide 清空、readback/version conflict 不自動重送）；offline handler synthetic fetch 與雙引擎隔離 UI fixture 已加入集中 CI，尚未執行至最新 SHA。UI 尚未顯示 saved_at；正式部署/備份/主金鑰/實際 HTTP Auth/安全上線及官方 stage/正式金流均後置。無正式 SQL、flag、master/真實 ECPay key、費用或 HOLD 變動；CFG02/03 尚未宣告完成，先驗收本候選。正式付款 API 硬關閉。


### CFG01–03 合併／CFG04 官方 stage 協定候選（2026-12-17）
PR37 bf054f4 集中 CI 50047686961 5/5、display source 50047686967 1/1 PASS；離線28/28、雙引擎實際 disposable Vault/Auth/REST 與 synthetic browser settings PASS。main 92e07415c8e35f7bfb9503355f8643a0109ce908、production alias READY dpl_GVkEeXqMSxYvtXBpR9YUqd1zGX1W；正式 settings API default-off，未安裝 SQL、設定 master 或旗標、無真實憑證。CFG02/03 合併並非正式站實際金鑰可儲存。CFG04 候選依 AIO 官方 https://developers.ecpay.com.tw/2856/、2872/、2881/、2890/、5615/ 2026-12-17 查閱；使用該 AIO 直連測試 merchant 3002607，不混用其他產品文件的 2000132，不寫入任何公開或正式 key。cat-pay-official-stage-candidate.mjs 只產生固定 stage form/QueryTradeInfo/V5/QueryPaymentInfo 簽章請求與離線驗章；預留不同 PaymentInfoURL/ReturnURL，ATM RtnCode=2 僅取號候選，依交易日＋期限計算台灣曆日，拒絕金額/編號/簽章/方式/到期不符，不輸出完整 ATM 帳號，SimulatePaid=1 不入帳。QueryPaymentInfo 官方頁未明列成功碼，保留 atm_query_unverified，待實際官方回應；候選不執行 fetch、未建立 API/DB/頁面、不 ACK、不入帳或製作，未送任何外部交易。新增 tests/pay-official-stage-candidate.test.mjs 並納入 CI，待實際驗收。下一步受控 HTTPS stage 持久化、Owner 授權/限流/回呼原子保存、查詢 transport、官方信用卡/ATM測試，既有正式 API 保持硬關閉；正式 settings 安裝與主金鑰恢復/備份閘門仍待完成。所有 HOLD、費用及真實交易限制不變。


### CFG04 隔離診斷交易資料層與服務候選（2026-12-17）
23b014f run 50050204297 offline 31/31 PASS（CFG04 三項）、candidate-postgres PASS；其他 job 尚未完成時開始本批既有範圍開發，不將舊 SHA 結果套用新 SHA。新增 docs/pay-config/official-stage-qa-candidate.sql（非 migration、未安裝）：獨立 private schema、Owner allowlist 預設空、有效 session/active owner transaction recheck、固定合成 NT$880/ATM 3天（非正式售價/營運政策）、只存診斷 attempt，沒有顧客個資或設計，全球24h最多20/總100，idempotent create、最多32筆證據/單、row lock append-only replay、來源與分類 constraint、service-only invoker RPC/無直接表權限、manufacturing_released=false。cat-pay-official-stage-service.mjs：僅注入 repo 與可選 queryTransport，未掛載 HTTP；驗章/訂單比對後才保存摘要，持久化成功才 ACK，任何證據後不重新提供付款表單；query transport 未注入時關閉，沒有實際 fetch、無 provider raw payload/ATM 帳號儲存、測試證據永不視為付款權威。新增 PostgreSQL/服務測試併入原 CI；待 exact SHA 集中驗收，不宣稱本批通過。此為固定合成診斷交易，不是完整作品訂製單；後續待受控 HTTP raw callback/owner gate、實際 stage-only transport/限流、官方端到端及必要的人工作業，正式金流/設定 flags、正式 DB/金鑰、費用及 HOLD 均未修改。


### CFG04 HTTPS API 與查詢 transport 候選（2026-12-17）
f750b53 exact run 50051220864 5/5 PASS，offline 33/33、PostgreSQL job154297869516 isolated ledger ACL/CAS/replay/quota/no payment authority PASS；雙引擎及顧客回歸通過。新增 cat-pay-official-stage-handler.mjs、api/pay-stage.js（固定 blob 6ddcfc55133937bec576f47b256000132a689885，加入 exact frozen guard），僅 VERCEL_ENV=production + CAT_PAY_OFFICIAL_STAGE_ENABLED=1 才可用，官方 public stage merchant 3002607、獨立 CAT_PAY_STAGE_HASH_KEY/IV 伺服器設定，不讀 production credentials。Owner create/read/query exact HTTPS origin/host + provider/live-session，DB allowlist/owner recheck；callback raw UTF-8 32KiB、拒絕 parsed object/重複鍵、驗章先於 lookup、原子持久化後才回 1|OK；無真實支付權威（公開 stage key 非可信正式簽章）。獨立 CAT_PAY_OFFICIAL_STAGE_QUERY_ENABLED=1，DB 原子 reserve_query per-attempt 60秒/總10、全域100/24h，固定 stage HTTPS endpoint、POST、redirect error、12秒 timeout、32KiB streamed response，無自動重試。新增 handler/service/SQL quota tests，synthetic fetch 不接外部；最新版待集中 CI。官方 AIO docs 2856/、5615/、2881/ 本輪查閱，取號查詢成功碼仍待實際驗證，可能受大特店資格限制；Vercel raw body 實際 hosted 行為尚待驗證。尚未建立 checkout-stage.html return/Owner 操作頁、未安裝任何 stage SQL、未開 flag、未設定或使用真實/public stage keys、未連線 ECPay。後續先完成 CI、正式站隔離 preflight/操作頁及受控官方測試；正式 checkout、正式設定及其他 HOLD、費用維持原狀。


### CFG04 Owner 測試中心候選（2026-12-17）
0e9c7d3 exact run 50056714872 5/5 PASS，offline 36/36，Postgres job154316721462，Chromium/WebKit及顧客回歸通過。新增 cat-pay-official-stage-studio.mjs、studio.html?pay-stage=1 exact HTTPS top-level Owner opt-in（其他路由不變）、checkout-stage.html inert return（CSP/no-store/noindex、無 script/form、返回不視為付款），vercel.json 明確 includeFiles stage/config runtime。固定 NT$880 合成單信用卡/ATM，失敗保留原 UUID、同ID手動重試、不自動建立或送單、手動讀回；付款表單只允許固定官方 stage URL/精確欄位/回呼/金額/簽章形狀，單次使用者手勢 native POST 新分頁，原頁保留診斷、不用真實卡或轉帳；離頁清除欄位，無 localStorage/sessionStorage token/key。查詢需手動操作並重新讀證據，全部結果不具正式付款/製作權威。新增雙引擎瀏覽器測試（攔截全部 provider POST、檢查同ID重試/viewport/實際 form 導航/回傳頁/錯誤 production URL/角色拒絕）；最新尚待 CI，未證明實際瀏覽器 POST 或 Vercel raw body。未安裝正式 SQL、未設定 flag/keys、未實際連線綠界、未新增費用或解除 HOLD。下一步 exact SHA 驗收後合併 default-off，再受控 hosted preflight、隔離 stage 設定與官方測試。正式收款與 settings 儲存尚未啟用。


### CFG05-A｜程式完整性優先：版本鎖定與付款證據候選（2026-12-17）
Owner 指示先不管 Vercel，先完成程式完整性。PR38 已合併 db47d47，candidate 1c1e3af 與 main 無檔案差異；50062925661 5/5、offline 36/36、display 50062927325 1/1，實際官方 stage 未測。正式站仍 92e0741、Vercel quota，延後部署/hosted/migration/flags/金鑰/官方實測，不因延期降低安全門檻。新增 cat-pay-production-candidate.mjs：production reviewed policy pin（不是啟用）、既有可信 V4/色票/實體色號/收件驗證與 server pricing、滿額免運、版本與 policy hash 鎖定、歷史 AES-GCM envelope exact mode/version/merchant 驗證、固定 query request 與雙來源驗章/金額/交易/方式/日期比對、simulation/錯配 HOLD。純候選、不連外、不掛 HTTP、不寫 DB、不授權入帳/製作；既有上限5與本批 home delivery 契約保守維持，不偷偷接受未支援 maxQuantity 或人工配送政策。新增合成單元測試進既有集中 CI。此批 IMPLEMENTED_UNVERIFIED；尚未有 DB 原子核准/attempt pin、訂單持久化、可信 transport/回呼持久化及真實交易權威，下一批完成這些核心接合後再集中驗收。正式 /api/checkout.js 保持硬關閉、其他 HOLD/費用不變。


### CFG05-B｜隔離交易候選原子 ledger（2026-12-17）
新增 production-ledger-candidate.sql，嚴格 disposable fixture guard（不是正式 migration）、獨立 private/RLS、無 table grants，Owner 近期 session 核對與不可變 review，精確 credential/policy FK，建立訂單時在同交易核對目前 review、server price、合成收件資料及可信 palette，重送先讀舊 pin 不因輪替重建；既有 attempt 精確歷史 Vault 封裝只由 service-role 讀取。付款通知及查詢的已驗章摘要按 order lock append-only、digest 去重、雙來源一致才 diagnostic matched，矛盾即 HOLD，received=0/manufacturing=false 永不入帳。新增 real disposable Vault/Auth/REST QA（併入原雙引擎），驗證權限、價格竄改、並發、金鑰輪替、舊單回讀、simulation/replay/mismatch，尚待 exact SHA CI；不裝正式 DB、不使用外部綠界、不掛正式 API、不接受真實收件資料。此為完整性開發候選，並非正式訂單 authority；下一批接可信 server transport、回呼與真正交易狀態機前仍需完成隔離測試、安全 review、既有 checkout/held work 整合。維持正式 checkout hard-off，Vercel/正式環境後置，其他 HOLD/費用不變。


### CFG05-C｜回呼與查詢服務接合（2026-12-17）
上一版 6a1b689 CI 50073564282 5/5 全綠，offline 39/39、兩個 real disposable Vault/Auth/REST 日誌確認 CFG05 ledger PASS。新增 cat-pay-production-service.mjs 未掛載的 server-only service：回呼 raw parse/歷史 credential pin/簽章與金額核對/原子 record 成功才 1|OK；查詢只由驗證 owner/server 呼叫、DB transaction recheck session/owner/order，先 reserve quota（每單60秒、總10、全球24h 100）才固定 ECPay query URL POST，明確注入 fetch、禁止 redirect、12秒/32KiB 限制、無自動重試；網路/寫入失敗不 ACK、不更新付款、不放行。新增離線與真實 disposable DB+intercepted query transport 回歸，保留既有所有測試。未掛正式 HTTP、未連綠界、未安裝正式 DB。新候選 IMPLEMENTED_UNVERIFIED，待 exact CI。下一批 CFG05-D 付款狀態/對帳/held handoff；真正正式交易權威、啟用閘門、正式結帳 UI 仍未完成。Vercel/正式部署與實測後置，費用與其他 HOLD 不變。


### CFG05-D｜隔離付款狀態、對帳與 held 製作預覽（2026-12-17）
52e25a0 exact CI 50077741476 已核對 offline 42/42、candidate-postgres success；另外三 job 仍執行，不先宣告 C 全綠。新增不可變 lifecycle event、revision CAS、pending/awaiting_confirmation/matched_evidence_candidate/exception/cancelled/expired/late_evidence 診斷狀態；明確不等於 paid，received=0、manufacturing=false、acceptNewPayments=false。跨單同 merchant/provider trade、矛盾證據、較新 query 否認均 HOLD；序列 ordinal 保留證據時序，舊 digest replay 不改 revision、不覆寫新證據，明示 SimulatePaid query 排除。Owner 交易內 session/role/ownership、取消僅本地 closure 不呼叫 provider，ATM 到期須依固定政策台灣曆日過期；信用卡不得假定到期。設計/材料 hash 與 exact revision 綁人工審核，證據有變或跨單矛盾即撤銷預覽資格；沿用既有 previewWorkPacket 再 hash 驗證，無個資/金鑰、無正式製作單。新增 offline 與 disposable 真實 Vault/Auth/REST tests（並發 review、重送、跨單、late、矛盾、held packet），尚待新 exact CI。仍是 fixture-only，未建真正收款/退款/製作權威、未掛正式 checkout；下一批 E 接隔離結帳與後台 UI/安全入口，後續正式 authority/啟用契約必須在 CFG06 前完成，正式外部驗收暫置。不改 Vercel/正式 DB/flags/費用/其他 HOLD。


### CFG05-D 修正（2026-12-17）
52e25a0 run 50077741476 5/5 PASS。d901ab4 run 50078788792 3/5，兩 isolated Supabase job 154393548514/154393548640 psql syntax error near object；追溯為 JS replacement string 的 $' 特殊展開導致 lifecycle SQL 重複插入。從 C 單一基線重建 D lifecycle table/function、record CAS 與 RPC；使用 callback replacement，核對 single BEGIN/COMMIT、unique function、paired dollar tags。保持 D 原測試及限制不變，待新 SHA CI，非 Vercel 問題。


### CFG05-E1｜管理驗收介面與隔離 HTTP（2026-12-17）
修復 D 後候選繼續：新增 unmounted disposable HTTP adapter（exact HTTPS origin/host、identity injection、Owner/DB ACL、嚴格 action/body、query 由已授權訂單解析 trade、callback raw/ACK、固定錯誤投影）；現有 /api/checkout.js 不變且硬關閉。studio.html?pay-candidate=1 exact Owner opt-in 管理面板，訂單 ID 查詢、付款診斷、同 event ID 人工重試、版本審核、本地取消/到期、held work 摘要；證據衝突移除預覽，登出/離頁清除，無真實付款/退款/製作按鈕。候選 state 加入 server-owned trade/total/method。新增 unit、real disposable RPC→handler、雙引擎 intercepted UI tests；尚待 exact CI。E1 不是完整顧客正式結帳：E2 接 server-owned quote/create、會員/訪客權限與顧客 UI，後續正式持久化/啟用權威仍必須完成，既有 checkout-test 維持。無 Vercel/正式 DB/keys/費用/HOLD 變更。


### CFG05-E2A｜隔離顧客報價／建單／讀取（2026-12-17）
D fix 88a723d run 50080309862 5/5 PASS；E1 4b432df run 50080942699 4/5，WebKit 日誌 E1 browser PASS 但既有 calibrated-inspiration 頁面切換 access control error，補 networkidle 等候，不刪除錯誤檢查，根因待再驗證。新增 customer binding private/RLS 與 service-only RPC，member live session/ownership、guest per-order HMAC，拒絕跨身份讀取/重送；抽取不對外授權 create core，舊 Owner RPC 仍核對 Owner。server review/palette/version/價格/免運與 exact historical envelope，原 request id 重試跨輪替保持原單，active palette/active owner/current version 原子確認，fixture global 100/member 20 caps。服務及 unmounted HTTPS customer handler 只接受合成資料，member identity 失敗不 downgrade guest，回應不含金鑰/PII/guest token；新增 offline 與 real disposable Vault/Auth/REST tests。未開正式 checkout 或任何 provider transport；顧客 UI handoff、list/claim、真正正式入帳/退款/啟用權威未完成。新 CI 待驗，Vercel/正式 DB/flags/費用/HOLD 不變。


### CFG05-E2B｜隔離顧客結帳、復原及會員整合（2026-12-17）
75ca85a run 50084430099 已查四 job PASS（offline/Postgres/Chromium/WebKit），顧客 regression 執行中；display PASS。新增 exact HTTPS top-level editor checkout-candidate=1 導向 checkout-candidate.html，與既有公開／hosted 模式隔離，重新核對 palette/geometry，保留原設計雙耳預覽，不直接收款。明確選 member/guest、server quote/滿額運費/製作預估、固定合成配送、確認後同 UUID 建單；sessionStorage pending 持久化、先 detail 再原 body retry、完成清除 body，guest capability 僅同頁暫存及人工保管，不放 URL。Member server HMAC binding 綁已驗證身份，每個 member RPC 前核對，失效不降級 guest。新增 member list（20 cap）及一次性 guest claim 原子轉移，原 guest hash 清除、跨帳號拒絕、相同會員重試可讀回。新增離線、disposable DB、intercepted browser UI tests；仍待 exact CI。未掛正式 checkout、未使用真實 PII/金鑰/綠界，正式入帳/退款/製作及啟用權威留 CFG05-F；Vercel/正式 DB/flags/費用/HOLD 不變。

### CFG05-F1｜隔離交易帳務與退款／製作授權契約（2026-12-17）
E2B a87ab7d exact 50087190130 offline、candidate-postgres PASS，其餘執行中；stage 50087190084 3/4、display 50087190171 PASS；E2A 50084430099 4/5 完成、customer regression 未完，不先宣告 PASS。新增 fixture-only append-only financial_events（private/RLS/no direct grants）、金融與證據雙 revision CAS、相同事件重送、唯一 merchant/provider payment ref 及 synthetic refund ref、固定完整金額守恆。Owner 近期 live session 審核雙來源一致的付款證據後才記 syntheticReceived，遲到款可記帳但不得製作；獨立製作 authorization 必須已人工 review、相同證據版本、未退款且 matched，後續證據或 refund request 撤銷資格。會員／訪客以實際 ownership 提出全額合成退款，Owner 核准僅 approved_held，不 dispatch；只有未掛 HTTP 的 fixture 確認 synthetic refund，原金額留存、禁止重複入帳/退款。所有真正 received/refunded=0、manufacturingReleased=false、acceptNewPayments=false。加入 offline + disposable DB tests（並發、角色、版本、守恆、撤銷），待 exact CI。此為帳務核心程式隔離演練，非正式扣款、請款、撥款、退款、製作或正式 migration。F2 尚須完成正式 readiness/activation 契約、停新單但保舊單回呼、正式 provider form/capture/refund 邊界與風險 review；真正外部驗收／費用／商業政策／個資處理仍須 Owner 獨立核准。Vercel、正式 DB、flags、keys、其他 HOLD 不變。


### CFG05-F2｜隔離啟用閘門與正式協定邊界（2026-12-17）
E2A 75ca85a 50084430099 5/5、E2B a87ab7d 50087190130 5/5 PASS；F1 86c3a3e 50088256639 offline/Postgres/customer regression PASS，雙引擎尚待。新增 private append-only release_events/form_reservations、Owner fresh session prepare/arm（synthetic exact 8 proof digests+scope，30min expiry、current review/policy/key owner pin）、valid Owner emergency pause、CAS/replay、rotation/expiry stale、單筆原子 reservation（同 order 只能一次、無 MAC/付款欄位），舊單 callback/query/finance 不依賴新單 gate。實際 acceptNewPayments/externalPayments/manufacturingReleased 永 false。正式 AIO/DoAction 純協定規劃參考 https://developers.ecpay.com.tw/2885/、2894/：C=請款、N=授權放棄、E=取消關帳、R=退刷；E 後先 query 再決策，ATM manual、unknown/stale/partial/ambiguous/auto-close window fail closed，RtnCode=1 不當作銀行確認。無簽章可提交表單、無退款 transport、無真實外部操作。新增 unit + disposable Auth/REST CAS/rotation/pause/parallel reservation tests，待 exact CI。F2 完成隔離契約，不能宣告正式收款程式完整；CFG06 需先集中核對所有缺口：真正非 fixture 正式 schema migration、PII 保留／加密、權威付款/請款/退款 evidence 及 durable outbox/unknown outcome、實際 server-owned release adapter 與 checkout mount、管理/顧客退款與製作 UI、商業政策、備份/恢復、官方 stage 與獨立真實 canary 授權。先 code-only gap review，不擅自開始外部驗收或解 HOLD。無 Vercel/正式 DB/keys/flags/費用變更。


### CFG06｜集中驗收與程式完整性審查（2026-12-17）
4438cfc exact 50089977495 5/5 (offline 51/51, actual disposable dual engine + customer regression), 50089977461 4/4, 50089977514 1/1；合計 10/10 PASS。新增 docs/pay-config/CFG06-CODE-AUDIT.md，區分隔離驗收 PASS 與正式程式 NO-GO；修正 stale pause / reserve final revision、ATM 未有取號證據不得判定到期、已取消與操作取消分離、CreditDetail gwsr/CheckCode prerequisites、退款後禁止重審、UI 過期回應防護、全表/RPC grants 驗收。新 CI pending。G01–G08 仍明列，先實作既有計畫的真實程式權威/遷移草案/整合，不增功能或做外部操作；Vercel、正式資料庫、真實交易、費用及 HOLD 不變。


### CFG06 批次 A｜正式交易核心第一批實作（2026-12-18）
8baa3de exact 50093252331 5/5、50093252352 4/4、50093252321 1/1 PASS。新增獨立非 fixture 的 production-authority-migration.sql 草案（無正式安裝、空 approval/gate、無 activation RPC）、正式訂單／加密 recipient／attempt／query reservation／evidence／money events／refund request／credit action/outcome 表、service-only RPC、live owner/member session recheck、server price/palette pin、historical Vault envelope、HMAC input digest、單次付款表單 reservation。新增 cat-pay-live-private/provider/core/repository.mjs：AES-GCM order/purpose/key AAD，正式 AIO signed fields/ATM/NeedExtraPaidInfo，簽章 callback 保存後 ACK，固定 TLS query transport、信用卡明細 query/gwsr、C/N/E/R 簽章與不確定 outcome 保存；authorization 不等於 capture，capture 不等於 bank payout，退款請求不等於退款確認；未掛正式 route、不發送 mutation。加入離線與 real disposable Auth/REST exact migration tests，合成資料、DBA fixture approval 僅 local。剩餘 A：獨立審查 SQL/evidence/credit action transitions（目前每單僅允許一次 action，後續 capture→refund、E→N 須核准 fresh query 才可繼續）、實際服務 HTTP identity adapter、PII retention purge/ATM readback、退款確認/late evidence/unknown recovery 測試、商業/個資政策實際核准與 bank payout/ATM manual refund 權威。不得宣告 G01–G04 完成；B 的 activation/UI/runtime 整合尚未開始。Vercel、正式 DB、真實金鑰、費用、G07 與其他 HOLD 不變。


### CFG06-A｜正式核心修正、HTTP 與保留期限（2026-12-18）
b8e8711 run 50099587553 3/5；dual local REST failure in create_order (154467332551/154467333049 ledger_unavailable), offline/Postgres/customer regression PASS；stage 4/4, display 1/1 PASS。靜態發現 PostgreSQL regexp `{1,3500}` 超出 255 repetition bound；改 char class+length，新增 disposable-only safe SQLSTATE diagnostic，不輸出 body/message/PII。正式 evidence 查詢依 reservation id 去重（相同 provider 回應可屬不同查詢），callback 仍 digest dedup；latest reserved query 未返回不能新入帳，後續負向查詢使既存帳務 hold；credit detail full-only DB 約束。credit action 仍禁止同類重送，C→R、E→N 只有較新的 provider query 證明先前狀態才可建立不同 action（尚需完整 action recovery QA）。新增 unmounted live HTTP identity boundary（verified JWT/live session/owner/password AMR, explicit guest/member, member HMAC session binding, exact origin/host, raw callback ACK, no credit mutation endpoint, signed form default-off）。新增 verified ATM customer read、Owner explicit purge expired terminal refunded/voided recipient max100，保留訂單/帳務及 access log；未排程、未核准保存期限，fulfillment 完成後 purge/ATM account lifecycle 尚待接合。新增 refund evidence、retention、HTTP tests。新 exact CI pending；根因與修正待證據，不能宣告 A PASS。No live checkout mount, actual external calls, migration install, keys, costs, HOLD change. Remaining: exact CI, formal refund dispatch manual authority/independent approval, complete ATM retention and fulfillment privacy, production config migration packaging and B UI/activation/role integration. G07 HOLD。


### CFG06-A｜集中 CI 修正及連續金融事件驗收（2026-12-18）
c8d336b run 50105518259 3/5；both local jobs 154488256508/154488257193 migration SQL line329 syntax error at end of input (CASE expression after IS DISTINCT FROM missing parentheses), not hosted infrastructure. 修正 parenthesized CASE，保留 regex length fix。將同一份 production-authority-migration.sql 及 config SQL 加入 fast candidate-postgres job，使用明確 cat_pay_tx_test Auth/Vault stub only；新增 default-closed/RLS/RPC/regexp smoke，real Supabase dual engine 仍為 required，不能用 stub 替代。Credit action 新增 latest payment query complete/positive guard；ATM read 要求單一 distinct signed digest，不顯示相互衝突帳號。新增 real disposable QA C reserve→unknown→same kind deny→fresh verified capture→R reserve→accepted_unconfirmed→same kind deny→fresh verified refund→balance zero/recipient purge；auto-close window 則確認拒絕且明列 reserve 路徑未驗，無 provider mutation/外部 calls。保留前一批 exact test，不宣告修正 PASS 直到新 CI。批次 A 仍待 exact CI/remaining privacy and credit evidence review，B/G07 未啟動；Vercel、正式 DB、真實交易、費用/HOLD 不變。


### CFG06｜A 核心驗收 PASS，B1 啟用控制（2026-12-18）
A exact 8b2be1e: CI 50130637436 5/5 (offline 56/56 job154576710728, fast PostgreSQL job154576710537, actual disposable WebKit154576709867/Chromium154576710652 explicit ATM guest issuance/read ACL/dual payment/purge/replay PASS, sequential C unknown/same-action denial/fresh capture/R acceptance/confirmed refund PASS), stage 50130637359 4/4, display 50130637405 1/1；10/10 PASS。A core verified, not live provider/production approval. f1a01f9 fast fixture reuse, 8b2be1e ATM private ciphertext table/immutable evidence purge tested. B1 25d756b: add release_events RLS private, service-only release_context/apply, empty gate default, separate prepare/arm CAS, owner fresh session, exact current credential/policy/owner/expiry, emergency pause stale revision and without verifier key, no old-order callback/query shutoff. cat-pay-live-release.mjs independently configured Ed25519 public key verifies exact signed manifest (commit/origin/versions/policy hash/commercial/privacy/retention, stage/backup/recovery/merchant/security/runtime/independent owner approval digests, 30-minute max attestation lease), no signer in shipped runtime; owner explicit REVIEW/ENABLE_PRODUCTION_PAYMENTS confirmation. Test-only ephemeral key in disposable QA replaces direct DBA gate seed; real proof/keys not supplied. DB trusts server verification, direct privileged service compromise is not protected. B1 new CI pending; exact build/runtime pin must also be rechecked at HTTP composition (including release lease after deploy), durable signed attestation retention, owner UI and verified owner AMR wiring still B. No real activation, actual financial mutations, manufacturing release, production DB/migration installation, Vercel, fees, G07 or other HOLD changes. Next B2 existing G06/G08: member list/claim, owner order queue/read/work preview, runtime wiring with default-off and raw callback/identity, customer and studio UI, recovery and fulfillment privacy; consolidate exact CI. No invented business policy or signed external evidence.


### CFG06｜B1/B2 exact CI 通過；B2.1 競態及證據完整性補強（2026-12-18）
- B1 25d756b6815719f0ff458975c13b2cc2ffc696d9：50136284134 5/5、50136283992 4/4、50136284122 1/1 全部 success，10/10（兩個真實 disposable Supabase Auth/REST browser jobs 154596586566、154596587168）。
- B2 b5392eba9188f2e2cbac9a5b1adc191852e3c037：50137240207 5/5、50137239952 4/4、50137239953 1/1 全部 success，10/10（Chromium 154599955111、WebKit 154599955548、PostgreSQL 154599955733、offline 154599955914）。會員認領、舊訪客憑證拒絕、分頁、Owner 查閱及純設計審核/revision 已驗；屬隔離候選，不是正式支付驗收。
- B2.1 review 發現 ownership TOCTOU：access_order 必須與 claim/order mutation 使用同一 transaction advisory lock，context existing/new lookup 亦於鎖內；補入 runtime order projection UUID 驗證。QA-only lock barrier 在 disposable DB 先取得 authority lock 等五個請求（舊 guest detail/form/refund/ATM、另一會員 claim）排隊後先認領，逐一要求 not_found；不會在正式 migration 建立 barrier。查詢 reservation 自身增加 revision，使未完成新查詢立即撤銷舊 review；最新 payment 必須 positive、Credit latest detail 必須 closed 且金額一致才可新 review；顯式相反 credit detail 不覆寫歷史 money events，標記 conflict。加測 pending query 拒絕設計審核，更新後需新明示 review，再由 refund request 失效。B2.1 JS syntax pass；新 CI 待驗，SQL/並發尚不可宣告 PASS。製造放行恆 false；未修改正式 DB、未呼叫真實 provider、未啟用 checkout、無 Vercel/費用/HOLD 變更。下一批續既有 G06/G08：durable query failure/unknown recovery、runtime identity/attestation binding、顧客與 Owner UX；G07 HOLD 保留。


### G08｜查詢不確定性日誌候選（2026-12-18）
B2.1 exact 1aca4926937b1fcba9d53133503d20c835b90634：50140020555 offline 154609682161、fast PostgreSQL 154609682580 success，dual local Supabase and customer regression pending at checkpoint；50140020376/50140020742 also pending. G08 code adds private RLS query_failures immutable first diagnostic (request_preparation/transport_or_response/record_unconfirmed), service-only bound RPC, duplicate event explicit query_already_reserved/no second transport; failed response cannot change money ledger and no raw data persisted. Lost DB ACK after evidence committed does not mark it failed. Owner redacted latest 20 query journal states reserved/observed/unknown_or_failed with bounded stage; actual pending reservation cannot be retried automatically and review remains invalid until new positive evidence. G08 disposable QA adds synthetic throw, repeat same event transport count=1, unchanged confirmed refund/balance, lost ACK existing evidence not overwritten. JS syntax passed locally; full candidate CI and actual SQL/REST pending. No production calls, DB migration execution, live route mount, dispatch or manufacturing permission. Next existing G06/G08 runtime identity/cookies, signed readiness persistence/exact runtime checks, customer/Owner UX and later consolidated QA; external G07 still HOLD.


### CFG06｜B3-B5 runtime/顧客及 Studio 服務候選（2026-12-18）
- B2.1 1aca492: 50140020555 5/5、50140020742 4/4、50140020376 1/1 PASS；G08 bd7e7e6: 50140510235 5/5 (154611401174/154611401883 local WebKit/Chromium, 154611401802 PostgreSQL, 154611401838 offline, 154611401984 regression)、50140510311 4/4、50140510727 1/1 PASS. Exact isolated candidate CI 10/10 each; not live approval.
- B3 unmounted cat-pay-live-runtime: ACC HttpOnly access cookie (reject duplicate and bearer crossover), owner bearer + server membership + provider verified identity/live session + existing fresh password AMR. Persist signed release manifest and signature in private release event; verify current build/origin/policy/signature/lease every guarded context/create/form; atomic runtime hash/revision guard under authority advisory lock. Default new payments false; historic detail/callback still separately available if composed, query transport explicitly injected only, no mutation dispatch. Legacy service-only candidate RPCs remain for disposable tests; service-role compromise not covered. api/checkout.js unchanged hard-off; raw Vercel adapter/configuration and real release external evidence remain HOLD.
- B4 checkout-live=1 opt-in editor handoff -> checkout-live.html (not default, no test/candidate fallback), actual recipient form after server quote, no recipient/session bearer in browser storage; recovery metadata only with detail-first/no auto-create retry after unknown; member cookie, guest access/claim/list pagination, explicit one-time signed form reservation + exact provider URL, return is not proof, ATM lookup/refund request only. Lost create not found remains held for reconciliation, no auto reset. Guest capability is tab-local sensitive recovery metadata. No true payment was initiated. Customer candidate does not support automatic resume of a lost form reservation or form issuance from old lookup without recovery metadata.
- B5 pay-live=1 explicit Studio candidate panel: paginated list, specific order, separate payment facts, latest query/evidence journal, material list/raw design, explicit revision-bound review only, fresh owner recipient access for customer support, no actual work release, charge/refund dispatch or shipping action. Existing candidate/demo/stage unchanged. Visual rendering of work-packet design beyond raw design/materials pending; actual delivery and refund handling still HOLD. B3-B5 JS syntax locally checked, added real disposable SQL/REST guarded tests, composed runtime auth mock and synthetic TLS browser tests for lost create/no PII and owner ACL; exact new CI pending. External G07 remains HOLD. No production DB installation, Vercel activity, money movement, manufacturing, added fees or changes to approved scope. Next B6 code/UX verification of remaining interactions, fix CI based on evidence, final acceptance before any requested release.


### CFG06 B3–B5 isolated CI checkpoint — 2026-12-19
- Exact tested HEAD `0df05fdb28ddc874f29884631f4c319a4ba2e4aa`: consolidated 50424255726 (5/5), ECPay 50424255777 (4/4), display 50424255721 (1/1), all 10 jobs PASS.
- `a5ffcd4` repaired duplicated migration SQL caused by replacement-string expansion; isolated migration passed, ACL assertion failed (four public SECURITY DEFINER functions). `0df05fd` moved privileged implementations to private schema with service-only grants and public SECURITY INVOKER wrappers; existing ACL test unchanged and passed.
- This is isolated candidate CI evidence, not production release or complete UX acceptance. B6 remaining interaction review and external G07 evidence remain pending/HOLD. No production DB changes, real payment/refund/manufacturing, active deployment or added cost authorized. User confirmed branch automatic deployment disabled; not independently verified. Draft PR #39 remains unmerged; production NO-GO.


### CFG06-B6 candidate checkpoint
- B6-03: isolated opaque-origin original snapshot preview, ephemeral blob URL, source/nonce checks, abort cleanup, explicit unavailable fallback. Synthetic missing-render regression added; positive visual parity and CI pending.
- B6-01/02/04/05/06 previously submitted; full regression pending. All HOLD remain; no production activation, deployment or DB changes.


### CFG06-B6 regression checkpoint
- Exact HEAD `97dea7dfeae0e52d4e42e5e13359f7e3a5a1c8be`: all 10 CI jobs PASS (50426156942, 50426156973, 50426156893). Includes missing-render fallback, not positive visual parity.
- `c6c5bb3ea61b5c5e928b56545cda6073e209e150` adds positive snapshot decode, dimensions, iframe removal and blob revocation browser assertions. New CI pending; privacy race and pre-send recovery targeted regression still pending. No release approval; all HOLD remain.


### CFG06-B6 targeted regression
- Added synthetic storage quota failure before create dispatch (zero create calls, no recovery coordinates, fresh quote required), and delayed recipient response across hidden/visible transition (no private data rendered). CI pending. All HOLD unchanged.


### CFG06 final acceptance checkpoint (not closed)
- `109bc8657e1570f8b3d6d6a96cd9ad14e9fe9d61`: 8/10 jobs PASS; consolidated 50427057187 Chromium/WebKit failed at hosted browser test parse (duplicate `art` declaration). Both local Auth/REST and QA03 steps passed before parse failure; targeted browser assertions NOT_RUN.
- `b43c9a4032bd51e2b11bfdc4c3a82a8b9fb2ca7e` renames duplicate locator without weakening assertions; rerun pending. Final self-review and acceptance not closed. G07 and production HOLD unchanged.


### CFG06 browser regression checkpoint
- b43c9a4 WebKit reached positive snapshot decode, dimensions, iframe removal and pre-dispatch recovery assertions; failed at line 305 waiting for recipient request. Test lacked explicit confirmation acceptance; Playwright defaults to dismissing dialogs. Explicitly accept only the synthetic recipient confirmation and establish visible initial state before exercising hidden/visible race. No product guard or assertion removed. Rerun required; all HOLD remain.


### CFG06 B3–B6 isolated candidate closure — 2026-12-19
- Exact tested HEAD `07c54471d7a656dd4fd69dab6c8e7f37ac26c414`: 10/10 PASS, consolidated 50428041289 (5/5), ECPay 50428041231 (4/4), display 50428041307 (1/1). Includes positive preview, pre-dispatch storage failure, delayed recipient visibility race and resource cleanup in both browser jobs.
- Targeted self-review: api/checkout.js remains disabled; runtime explicit opt-in and signed revision guard; handler role/origin/session binding and fresh owner authentication; release verifies Ed25519, commit/origin/configuration/expiry; Studio owner/session epoch and visibility guard; opaque preview source/nonce and abort cleanup. Prior isolated ACL, financial conservation and replay tests passed. No independent reviewer or production environment verification claimed.
- B3–B6 isolated candidate acceptance PASS; external G07, production deployment/migration, real payment/refund/manufacturing and merge remain HOLD/NO-GO. Draft PR #39 remains unmerged. This documentation-only checkpoint does not change tested executable code; any new CI is separate evidence. No new tasks authorized.


### CFG06 production code deployment checkpoint — 2026-12-19
- Owner explicitly authorized only main merge and Vercel production code deployment. PR #39 merged at `26551ade1dea85b212ec670e310dee8dcf90f648`; candidate `f11b09f` CI 10/10 PASS (50428875681, 50428875684, 50428875744).
- Vercel production `dpl_G8f6Ww33nPuLfFRhv7bkukhppTzt` READY, main SHA matches, canonical alias catstudio-ivory.vercel.app confirmed. Previous READY deployment `dpl_67nND18k25kbGSfECuNWzA8avqma` retained as rollback target. No rollback executed.
- Deployed source api/checkout.js and cat-pay-hosted-boundary.mjs hard-disable payment; public HTTP capability probe inaccessible to available web tool, live HTTP check NOT_RUN, assigned to Muse. No production migration, flags, real payment/refund/manufacturing or G07 activation. Muse controlled regression pending. No added paid services. Documentation-only update should not be mistaken for executable changes.


### MUSE-FIX01 checkpoint — 2026-12-19
- User-supplied Muse report: M00 live HTTP 200 all capabilities false PASS; M01/M03 desktop PASS with P3 notes; M02 list identification FAIL and grey thumbnail P2; M04 owner BLOCKED_ENV; mobile and console/network not verified. No P0/P1 reported. All transaction HOLD remain.
- UX-01 partial: fixed product category and existing createdAt shown; hosted list SQL omits quantity, so explicit detail link wording rather than inventing quantity or changing production SQL. UX-02 shared test label clarified, pending validation unchanged. UX-10 Studio title matches 5.0.4. Remaining UX-03–09 and quantity strategy pending. CI not run; no main merge or production deployment authorized for this candidate.


### MUSE-FIX01 creative copy checkpoint — 2026-12-19
UX-04 bucket hint distinguishes closed-area fill and whole-stroke recolor; UX-05 existing device draft entry and restore confirmation disclose undo/redo reset; UX-06 customer finish CTA changed to preview ordering. No drawing engine, storage schema, price, checkout handler or flags changed. UX-01 quantity, UX-03 thumbnails, UX-07 mobile, UX-08 intermittent navigation, UX-09 identity display remain open. CI and real-device verification pending. No main merge or production changes; all HOLD remain.


### MUSE-FIX01 thumbnail and identity checkpoint — 2026-12-19
UX-03 partial: private thumbnail pipeline previously silently swallowed fetch/render failures and lacked image decode failure handling; add explicit waiting/failure states and guarded image callbacks with URL cleanup. Actual QA04 root cause not reproduced; no extra requests or persistence. UX-09 partial: existing verified session updates header account label; no identity exposed. CI pending; no main merge, production DB/flags or transaction changes. UX-01 quantity, UX-07 mobile, UX-08 navigation and actual QA04 reproduction remain open.


### MUSE-FIX01 mobile candidate checkpoint — 2026-12-19
UX-07 candidate mobile minimum 44px targets for palette/tools/menu; viewport layout and actual touch pending. UX-08 transient navigation not reproduced, no speculative changes. UX-01 quantity absent from existing list projection; no schema or N+1 requests added. UX-03 actual QA04 failure and UX-09 footer pending. Submit draft PR for consolidated existing CI, no merge/deploy authorization. All HOLD remain.


### MUSE-FIX01 CI correction — 2026-12-19
Exact e631bfd: display 50434262258 PASS, ECPay 50434262247 4/4 PASS; consolidated 50434262366 Chromium job 155614940597 failed at hosted browser line 99 expecting old CTA /我要訂製/ while actual approved text 預覽訂製流程. Local Auth/REST preceding step passed. WebKit pending at observation. Update exact CTA assertion (not loosen), add draft history disclosure assertion, retain all journey and safety checks. New CI pending. All HOLD remain.


### MUSE-FIX01 QA2 correction — 2026-12-19
Exact e4f4049: 8/10 PASS; consolidated 50434682764 Chromium and WebKit fail at line 77 draft disclosure. Prior replacement affected collection label only, not homepage label. Correct both labels, preserve independent backup identity wording and undo/redo disclosure; retain strict regression assertions. New CI pending; no merge/deployment or transaction activation.


### MUSE-FIX01 production release checkpoint — 2026-12-19
Owner approved PR #40 merge and production code deployment only. Tested HEAD 7bccdd0a486b671867ae791ce332c6696cd3e8bc CI 10/10 PASS (50435131829, 50435131852, 50435131851); evidence PR #40 comment 7859936445. Merge c3605b290741c047368d83d97a9eb79749c84e29; Vercel dpl_Ei4FKVMDiKCaH5xkEbxdhzpBRB3g READY production canonical alias catstudio-ivory.vercel.app exact SHA verified, no alias error. Previous READY dpl_vtBVu3ebuUzZv9WHPYYySfL4AHPc rollback reference. Checkout hard-disabled source verified; new production HTTP probe and runtime logs not verified, Muse supplemental acceptance pending. UX01 quantity, UX03 QA04 thumbnail root cause, UX08 navigation, UX09 footer, owner and actual mobile remain open. No production migration, flags, real payment/refund/manufacturing, G07 or new paid service. Documentation-only checkpoint, automatic Git deployment may follow; executable version unchanged.


### MUSE-FIX02 candidate — 2026-12-19
Muse UAT supplied by owner: M00 all false PASS; UX04/05/06/10 PASS, UX08/09 P2 reproduced, stale bucket toast P3. UX01/02/03 account, owner, mobile and console/network BLOCKED_ENV. Candidate reserves startup navigation row, uses neutral account labels before verified identity, replaces stale toast on successful fast bucket path. No auth authority, drawing geometry, DB or transaction changes. Actual first-frame layout and toast regression still require browser evidence; CI pending. All HOLD remain; no merge/deploy authorization for this branch.


### MUSE-FIX02 QA checkpoint — 2026-12-19
Add isolated Chromium/WebKit delayed session-mode test: neutral header/footer before verified member response, then verified labels. Existing full browser journey retained. First-frame geometry and bucket stale-toast dedicated regression still pending; no PASS claimed. Draft PR requested for consolidated CI; no merge/deploy or transaction authorization.


### MUSE-FIX02 QA3 — 2026-12-19
745a340 CI 8/9 PASS; WebKit job 155631000840 failed final pageerror assertion on calibrated-inspiration access control, not identity assertions. Cause not proven; retain strict error assertion. Candidate adds inert startup placeholder and matching mobile header grid, tests delayed startup and actual bucket rejection/recolor feedback, drains identity page requests before closing. New CI pending. No merge/deploy or HOLD change.


### MUSE-FIX02 VERIFY correction — 2026-12-19
 e27aa5d Chromium job 155633843828 failed because new test referenced closure-private state via page.evaluate. Startup/identity assertions reached subsequent drawing step. Replace private state access with actual palette/tool selection and SVG pointer clicks; preserve exact success toast assertion. Coordinates require CI verification. No production code change, no merge/deploy or HOLD change.


### MUSE-FIX02 VERIFY3 — 2026-12-19
6a98e03 CI 7/9; both browsers timed out waiting for a second pigment. Source tests/pay-stage-fixture.mjs confirms exactly one trusted pigment (cream). Preserve transaction fixture and use actual closed brush loop then open-region rejection and enclosed fill, exact success toast. No production code changes; coordinates and CI still unverified. All HOLD unchanged.


### MUSE-FIX02 CLOSE — 2026-12-19
7887b5a CI 9/9 PASS (50441282775, 50441282766), evidence PR #41 comment 7860654675. Targeted self-review found refresh exception can clear authChecked without repainting labels. Extract label-only render helper and call in existing exception handler; synthetic one-shot DOM render failure tests neutral labels and recovery on refresh. No authorization, DB, payment or deployment change. New exact-HEAD CI pending; production/mobile/owner and remaining UX limitations unchanged.


### MUSE-FIX02 production release — 2026-12-19
Owner authorized PR #41 merge and Vercel production deployment only. Exact candidate 94743cb9c176b808f8c01f489c9f833deb1aaf98 CI 9/9 PASS (50442265902, 50442265856), evidence PR #41 comment 7860777597. Merge fcf0ed5d47a11b9d9093ea5f8b32c0bb0478088d has zero file differences from tested candidate. Vercel dpl_6jzxw63n44tFkWhC39Jh7vUySWMJ READY production, canonical alias catstudio-ivory.vercel.app, exact merge SHA, aliasError null. Previous READY dpl_Gza5RjPGpV2kd3PoG6NrxptyF5cB rollback reference (no rollback authorized). Runtime HTTP/logs and Muse production UAT not yet verified. UX01 quantity, UX03 thumbnail root cause, controlled member/owner and physical mobile remain open. No production Supabase change, real payment/refund/manufacturing, G07, paid service or HOLD release. Documentation-only checkpoint may trigger automatic Git deployment; executable content unchanged.


### MUSE-FIX03 candidate — 2026-12-19
Muse production UAT fcf0ed5: M00 and bucket PASS, desktop first-frame header P2 persists, footer neutral labels improved. Source shows startup placeholder removed before asynchronous account/gallery capability resolution. Add inert desktop neutral labels until each capability resolves; preserve actual hidden links until authorized, mobile menu unchanged. Add desktop delayed startup/capability visibility and hit-test regression. Candidate CI pending; no production changes or HOLD release. Remaining UAT blockers unchanged.


### MOB-FIX01 — mobile canvas stability + brush responsiveness (2026-12-19)
Owner Mason reproduces two P2 issues on physical iPhone production 438080f; MOB-01 vertical scroll changes drawing scale/jitter; MOB-02 brush trails finger, strokes continuous. Muse source analysis partially confirmed: compact mobile stage used 100dvh under a height media query, now retains width-based height and allows scrolling on short screens. Natural mode already had incremental path updates after mounting a stroke; flat mode and initial full SVG rebuild remained expensive. Candidate preserves completed SVG/decoded pigment tiles at mobile brush start using canonical NPR/flat attributes, updates only pending paths, and reuses one inverse coordinate matrix per coalesced event. No renderer/calibration/appearance, design schema, 2D hardware, payment/DB/API/env/dependency changes. Regression in hosted loopback Chromium/WebKit: same-width height changes/scroll, natural+flat initial and ongoing DOM identity, coalesced CTM reads, canonical undo/redo, cancellation, pinch and reset; existing editor and payment safety checks retained. CI and actual iPhone Safari retest pending; synthetic events/viewport emulation are not real device performance evidence. MUSE-FIX03 owner-reported desktop first frame and header/footer consistency accepted within test scope; mobile, controlled account/owner, quantity/thumbnail and Console/Network keep their prior incomplete status. No merge or production deploy before explicit new owner approval. Production remains 438080f; all existing HOLDs remain, no commercial launch.

### MOB-FIX01 R2 · PR #43 · 2026-12-19
Mason reports iPhone acceptance FAIL on the modified build despite f84aada CI 9/9 (50494802430, 50494802383). The head no longer changed scale on scroll, but interrupted strokes, sluggish drawing, pinch and page scrolling are release blockers. Exact URL/device trace not supplied. Withdraw the prior release recommendation. Baseline main and production remain 438080f. No approval to merge or deploy production.
R2 candidate on fix/mob-01-02-mobile-drawing preserves width-based stage sizing, uses stable mobile editor minimum height and allows vertical swipes over the swatch strip. Touch brush feedback uses a clipped, temporary plain-color canvas. Committed paths still use the original smoothing, pigment and saved data. Draft writes/history remain synchronous, secondary thumbnails and hidden legacy code wait for an idle gap. Pinch coalesces updates per animation frame with a final flush. Distinguish descendant capture transfer from actual cancellation and keep two-finger gestures out of artwork. No measured iPhone root cause, latency or FPS claim. Existing CI coverage retained, plus mobile touch input, repeated strokes, lost capture, cancellation, pinch and scroll regression. R2 validation pending. Actual iPhone Safari testing required before accepting the fix. No backend, SQL, API, payment, refund, production release, flag, dependency or commercial changes. All HOLDs remain in effect.


## CAT LAB｜正式訂製與接單候選版（基準 ebc44fe）

feature/checkout-fulfilment 將一般畫室接到三步訂製與查單，新增 owner 訂單桌與獨立訂單資料層。使用本機 PostgreSQL 17.12、瀏覽器模擬與假金流，8 路重送只建一單、入帳一次、認領一次通知。既有金流離線檢查 60/60 通過。正式站新增暫停新建單的防火牆規則，僅以 GET 確認分流。未部署正式碼或安裝正式 SQL。詳見 [操作說明](docs/cat-pay/SHOP-ACCEPTANCE.md)。

PR #71 第一版 61a8cbc 的 shop-flow、shop-ledger 在 Actions 52873070751 通過，本機整合驗收 18/18。首次 Preview 因 checkout includeFiles 超出 256 字元被拒，改用 cat-shop-*.mjs 收納同一組模組並在 CI 檢查長度與必要檔案。其他回歸仍有紅燈，維持草稿與正式入口暫停。

cc39542 Preview 已 READY。補查未找到原單時，重選門市現在沿用原請求識別並恢復新選店結果，兩個瀏覽器同步驗證報價更新、重選、丟失回應和原單續付。查單與接單均顯示系統確認時間，取貨資訊標出來源，付款中斷提供聯絡入口，不自動解除未決訂單。舊模擬頁取消製作承諾，Stage、mock 和 rehearsal 使用各自隔離測試合約的價格與配送。無正式付款、正式 DB 或主分支異動。

## CAT LAB｜A 批次回歸與商用部署盤點

PR #71 基準 44b4671。五個首頁檔案、兩個 CMS 入口及結帳入口分別比對已合併的 69aecbb、c0baafe、079ae94，其餘歷史檢查保留。修正舊介面重複命名與工具隱藏、320 × 568 登入按鈕超出首屏，以及隔離交易頁計價及顯示。更新目前導覽、收藏與三步訂製的驗收，另測舊模擬頁。一般入口不啟用金流。Windows 本機 Chrome 顧客回歸 32/32，Chromium 合成帳號與 HTTPS 測試通過。完整 Supabase 與 WebKit 以同一提交 CI 為準。商用與費用決策見 [操作說明](docs/cat-pay/SHOP-ACCEPTANCE.md)，無正式站或訂閱變更。


## PR #71｜2026-12-31 校色與接單驗收

[PR #71](https://github.com/KL-4ndroid/cat_studio/pull/71) 基準 1c186ce。14 個狀態成功，沿用 [shop](https://github.com/KL-4ndroid/cat_studio/actions/runs/52944151516)、[顧客與資料庫](https://github.com/KL-4ndroid/cat_studio/actions/runs/52944151526)、[協定](https://github.com/KL-4ndroid/cat_studio/actions/runs/52944151501) 的未受影響證據。[校色](https://github.com/KL-4ndroid/cat_studio/actions/runs/52944142872/job/163917447929) 及本機 Node v26.13.0 精確比對失敗，語法通過、單元 16/17。校色快照及 studio-render.js 仍為 105.42、55.33、35.33。3580bbe6 → 21d516ab 改為 55.34、35.34，9e8e7bcc → 9bb408c0 改為 105.43，三者均早於本 PR。

本機 Chrome 模擬 1280 及 390。校色瀏覽器及備份通過。手機 bucket 改從「更多」實際開啟花色，照片測試將預覽置中並確認指標命中，避免誤按固定儲存鍵。兩個腳本修正後通過，含發佈色和製作顏料分離、離線及錯配。保留全部原斷言。

隔離 PostgreSQL 17 以實際 RPC 重現 ATM 入帳先取得行鎖、取號回應誤回 0|FAIL。改為核對資料庫回傳的同一筆已付款紀錄，重送不再提供轉帳資料，錯誤綠界單號拒絕。本機新增情境與既有結帳整合 2/2 通過。登入、綠界與郵件均為合成替身。此處為提交前紀錄，後續以同一 SHA 的 Actions 為準。


## PR #71｜核准還原 CAT6 凍結座標及調整驗收順序（2026-12-31）

基準 fada5b1e，[校色 16/17](https://github.com/KL-4ndroid/cat_studio/actions/runs/52975062240/job/164020159090)，另有 14 項成功，包括 [shop-flow 20/20 及 shop-ledger](https://github.com/KL-4ndroid/cat_studio/actions/runs/52975067913)。依 Owner 核准，在 index.html 的 headPath 將 52、128、188（零起算）還原為 105.42、55.33、35.33。差異為 3 bytes。未更動斷言及工作流程。node --check cat-calibration-v1.mjs 及原單元測試 17/17 通過。本機 Chrome 顧客 bucket 兩種入口、兩種尺寸及發布色／實際顏料分離、錯配、離線通過。其餘由分支 CI 核對。未修改正式環境。

0a78a67d 的 [calibration](https://github.com/KL-4ndroid/cat_studio/actions/runs/52980392561/job/164037851386) 已越過原文比對，校色頁面兩尺寸與桌機填色通過。手機重著色讀到前色 orange，預期 caramel。未在本機降速連續切色重現。測試改用手機觸控選色並驗證 aria-pressed 及色號，單次點擊 SVG 後確認收到該次 pointerup 再讀草稿，保留原斷言。本機兩種入口、兩尺寸及發布色檢查通過。商品程式未變。

15de3350 [校色工作](https://github.com/KL-4ndroid/cat_studio/actions/runs/52981015360/job/164039913240) 顯示 Konva canvas 覆蓋 SVG，先前本機攔截外連只走到 SVG 備援。載入同版本 Konva 9.3.16 後用 0a78a67d 的操作重現第二次填色失效。SVG 接管第一指捕捉，Konva 收不到放開，下一指被當成雙指。修正為由 Konva 接回指標，縮放時取消先前的指標，單獨更新編輯器腳本快取版號。測試以實際最上層接收觸控，檢查已放開、雙指不落色、連續換色及原斷言。本機 Konva 兩種入口兩尺寸與發布色、離線、SVG 備援手機重著色通過。

## 2026-12-31 至 2027-01-01｜PR #71 接單資料層與 B2C 模擬驗收

- 5af8b8a0。[校色 52985160557 / 164053741921](https://github.com/KL-4ndroid/cat_studio/actions/runs/52985160557/job/164053741921)、[接單 52985166129 / 164060968795](https://github.com/KL-4ndroid/cat_studio/actions/runs/52985166129/job/164060968795) 與 [帳本 164060972583](https://github.com/KL-4ndroid/cat_studio/actions/runs/52985166129/job/164060972583) 成功。shop-flow 首次在瀏覽器安裝階段取消，只重跑該工作。
- 備份、基本復原、資料及權限核對完成後，依常態授權安裝 cat_shop_checkout_fulfilment 20261231151918。原有 91 表資料摘要、522 項既有授權與定義摘要一致。新增兩表 RLS、無直讀，九支對外 RPC 只允許服務角色。詳見 ACCEPTANCE.md。
- 2027-01-01 實際 Preview Chromium 及 WebKit 唯讀預覽通過。PR 手機編輯器作品另核對發布版本 3 和 21 色，隔離 PostgreSQL 17 的兩筆模擬訂單已回滾。新增本機 UNIMART 固定門市驗收，兩個引擎都能在原分頁保留作品和規格。未接外部綠界，未開入口。
- 2027-01-01 20:12（臺灣）依 Owner 已指定的會員與物流方式，為本分支 Preview 預存白名單、UNIMART、Stage 模式及固定分支結帳來源。原有 81 筆設定未變。未設定測試特店，未部署。

## 官方 Stage 受控部署（2027-01-01）

使用同一 SHA 5af8b8a0，Vercel 僅新增分支 Preview 測試設定並部署，保留既有 85 筆設定。CMS revision 3 可用，帳號註冊與一般寫入停用。匿名建單及 owner 查詢遭拒。官方 UNIMART 固定門市實際回傳經本機 returnStore 通過。未以空白選店回傳的 503 當成有效回傳證據。既有 15 項 CI 結果沿用。

本批修正會員頁把舊 /api/pay-test 關閉誤顯為整體測試停用的提示。舊測試入口不可用時隱藏其提示，保留新版會員查單。將表單解析錯誤轉為 invalid_callback 的 400，維持付款及 ATM 回應。僅執行本機相關 API 1/1 與查單瀏覽器 3/3。未調整權限或已付款判斷。

## PR #71 綠界實測與付款完成頁（2027-01-02）

79b798a4 的外部測試已完成兩筆信用卡情境與一筆 ATM 取號，工作室已核對。這一批前端保留明細，會員已付款僅一個主按鈕，協助區預設收合。修正 WebKit 取消清除後的焦點回復。本機 node --test tests/shop-result-browser.mjs 通過 3/3。付款判斷、查詢權限及資料層不變。

[22ac3be1 的 shop-flow](https://github.com/KL-4ndroid/cat_studio/actions/runs/53195592730/job/164730736664) 21/21 通過。實測 owner 補查尚未付款時清單消失。在 Chromium 320 重現後，修正未付款的回應處理，保留既有清單與分頁，不新增遠端請求。其餘錯誤仍清除資料。

## 2027-01-02 ｜ UX-01、02 ｜ A 批本機驗收

A01–A07 使用現有 Playwright 與本機 Konva 9.3.16，node --test tests/ux-browser.mjs 7/7。Chromium 1280×720 取消、復原、儲存失敗重試、保留改名前原件、切換模擬會員及返回。Chromium 320、1280 與 WebKit 390 模擬藝廊初載、空清單、分享和撤回，另在 320 測 8 秒逾時及遲到回應。舊 CI 01 初始導覽錯誤已在隔離測試修正，未複跑 Linux CI 與舊 WebKit CMS。其餘 11 項未改判，無真機或雲端操作。

## 2027-01-02 ｜ UX-03–05 ｜ B 批本機驗收

B01–B08。4 組導覽與鍵盤測試及 9 組結帳、3 組收據測試通過。涵蓋 Chromium 320、390、1280 與 WebKit 390。增加讀取接單狀態的 GET 次數斷言，保留預覽零送單。會員不呈現訪客輸入區，原有關閉協助清除敏感輸入的測試移至訪客流程。收據增測 404、無效日期、單一主動作及會員保護。僅本機攔截回應，未使用綠界或真機。

## 2027-01-02 ｜ UX-06、07 ｜ C 批及整合驗收

C01–05 與 A、B 批合併跑 node --test tests/ux-browser.mjs tests/shop-result-browser.mjs tests/shop-checkout-browser.mjs 通過 27/27。追加省略導覽標記、雙耳合成圖模擬後，node --test --test-name-pattern=A0 tests/ux-browser.mjs 8/8。兩次重疊 7 組。Chromium 1280 縮放、平移、視圖復位及雙耳資料比對，另在 WebKit 390、Chromium 320 取消／確認清除與復原。320×568 規格漏選、左右切換、一副、1 到 5 支、改回 1 支、門市／ATM 保留及核對焦點通過。收據證據遮訂單編號，僅合成資料。未連接實際金流、變更權限、接單或解除 HOLD。

## 2027-01-02 ｜ UX-01～07 ｜ PR #72 發布驗證

原分支 f450adcf 隔離瀏覽器 28/28 通過。藝廊 Linux CI 53311509720 已能載入，Chromium 停在舊淺桃色斷言，WebKit 缺本機 CMS。依 71dc6ed7 精確檢查梅色、文字色及切換狀態，隔離公開 CMS 讀取。編輯器先提供既有介面再啟動，恢復原算圖測試的唯一定位，保留所有算圖與安全斷言。以 PR 最新檢查和正式部署 SHA 核對發布，真機另驗。無正式交易、設定或 HOLD 變動。

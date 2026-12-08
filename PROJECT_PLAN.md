# CAT STUDIO / CAT LAB — 永久開發總計畫 Rev.23
2026-12-07；規劃輸入 main f4603092e153022f1befbe25d2c5f303ed983d3d。本檔統一現行任務順序，既有詳細路線不重寫。
| 階段 | 狀態 | 詳細依據 |
|---|---|---|
| V5.0–5.4 雲端、規則、製作工作、範本 | 既有基礎；不得等同正式交易 | [原路線](ROADMAP_V52_V58.md) |
| V5.5 / V2.x 視覺、3D | 工程/歷史路徑保留；顧客 3D 暫緩 | [原商業路線](docs/ROADMAP_V25_V29_COMMERCE.md) |
| NPR-FINAL | 已合併，使用者已批准視覺與效能；鎖定 | [NPR](docs/NPR_01_NATURAL_PIGMENT.md) |
| RELEASE-FINAL / UX-FINAL | MVP 顧客端手動訂製已整合；真機驗收證據待補 | [MVP](docs/CUSTOMER_MVP_RELEASE.md)、[UIUX](docs/ROADMAP_UIUX_2_COMPLETION.md) |
| PHOTO-06 | v152 已安裝；獨立 DB 測試與展示照 CI 通過 | [雲端規格](docs/UIUX_14E_PHYSICAL_CLOUD.md) |
| COLOR-FINAL | PR #19 已合併；COLOR CI 通過；main 首次 6/7、同 SHA 重跑後 7/7 | [HANDOVER](HANDOVER.md) |
| HANDOVER-01 | 八份永久文件已提交、內容及連結核對通過；完整隔離 CI 已通過 | [驗收](ACCEPTANCE.md) |
| HANDOVER-02 / CI-RECOVERY | schema parity 154/154；登入導覽競態、歷史路由、隔離 DB 修復完整驗收 24/24 PASS；PR #20 已合併，main 合併後 23/23 workflows PASS | [HANDOVER](HANDOVER.md) |
| CAT GALLERY | GAL-00 已立項／規劃，GAL-01 純契約 15/15 PASS；GAL-02a PASS；GAL-02b-2 WebP PASS；GAL-02b-3 PASS；GAL-02b-4a PASS；GAL-02 隔離核心 PASS；GAL-03a PASS；GAL-03b-1 PASS；GAL-03 隔離 PASS；GAL-04a PASS；GAL-04b PASS；GAL-04c 核心 PASS，追加回歸待驗；GAL-04 隔離 PASS；GAL-05a 候選待驗收；獨立免購買作品藝廊 | [GALLERY_PLAN](GALLERY_PLAN.md) |
| V5.7 COMMERCE | HOLD，未啟用 | [COMMERCE_PLAN](COMMERCE_PLAN.md) |
| STUDIO PRODUCTION / V5.6 深化與 V5.8 | 後續；依既有規則與工作單延伸，不自動改既有歷史 | [原路線](ROADMAP_V52_V58.md) |
現行順序（使用者 2026-12-07 批准）：GAL-00 → GAL-01～08；其他未完成項目（V5.7、V5.6、STUDIO PRODUCTION、C07 深化、V5.8、V2.9 營運分析等）全部 HOLD，舊交易順序保留於 COMMERCE_PLAN.md，不自動恢復。GAL 自身安全與發布驗收仍須完成；MVP 下載保留。

PRE-COMMERCE：main CI 全綠、0 open PR、19/19 歷史分支無獨有 commit；實際刪除待有 DELETE refs 的授權介面。清理完成前不啟動 COM-01。參見 HANDOVER.md。

GAL-00 純文件；不啟動正式 DB/公開功能。歷史分支清理尚未完成，不影響規劃，不假稱已清理。

GAL-01 詳見 [契約](docs/GALLERY_CONTRACT_V1.md)；候選隔離分支，未合併。

## GAL-01 純契約驗收紀錄
GAL-01 候選 699b3dc1f0ee0a15aeca72a826bc2d633a0b379f，CI #47773050096 / job 146473741372 SUCCESS，完整 job log 已取回核對：15 tests、15 pass、0 fail/cancelled/skipped/todo。PR #21 draft，mergeable=true，base ad22108dd1c3a3153c60d4440e6254d4ba20efdf。純契約層驗收完成；無 API/DB/UI、正式 flags、真實媒體核對或大型 upload 驗收，不將 oracle 當實際 Auth/RLS/Storage。原 24 jobs 待整合前重跑，保留 Draft。
下一批 GAL-02：隔離 additive schema、服務端授權/冪等與 CAS、媒體驗證及投影、預設 OFF；不改正式資料庫，不恢復其他 HOLD 工作。

## GAL-02a 候選（2026-12-07）
新增 gallery_schema_v1.sql 候選（五張獨立 RLS 表、私有 gallery bucket、四個 service-only security invoker RPC）、同 request 冪等/管理 hash/CAS/審核與發布分離、獨立撤回與 rate gate；只有 verified media proof + 存在私有物件才能發布。新增 isolated local-stack 真實 Auth/REST/Storage 測試，CLI pin v2.79.0，CI 生成 disposable migration，不安裝 hosted。測試 proof 是合成 fixture，不代表實際 renderer correspondence。GAL-02a 待 CI，GAL-02b API/真實 media verifier/大型上傳/旗標尚未實作；無正式 DB 或 runtime 改動。參見 docs/GALLERY_DB_V1.md。

## GAL-02b-1｜API 候選
GAL-02a 71b9326 CI 47782525231/job146504688906 SUCCESS，5/5 groups（完整 logs 已讀），契約 CI 47782525303/job146504688821 15/15。新增 api/gallery.js / cat-gallery-api.mjs：分離 server flags default OFF、固定同源 JSON POST、guest HMAC、owner Auth + RPC membership、inline submit/revise/manage-read/withdraw/revoke、detail/current media hash read，公開 publish 仍無 HTTP handler；只讀公開媒體再次檢查當前版本。新增 service-only manage_read/public_media RPC；修訂每日20及試用總量1000候選上限。隔離 CI 擴充實際 handler 測試，合成 proof 僅 fixture；大型 staged upload、可信 renderer proof、完整 list、媒體上傳/照片與正式配置尚未實作，GAL-02 未完成。正式 main/DB/flags 不動。

## 2026-12-07 使用者決策｜純設計故事藝廊（優先於本文件舊版條文）
- 取消公開實體照片、後補照片、製作中/購買標記、照片授權、照片分類、藝廊訂單關聯；不觸碰既有官方19款實照、校正或製作資料。原始 V4 JSON 私有、故事/暱稱/公開及複作授權、同一公開 ID、審核與撤回保留。
- 每個不同設計外觀僅一張靜態雙耳 WebP，候選 1024×512、quality90、alpha100、目標50–150KB（待19款真實2D視覺/大小測試，不保證），不保存中間 PNG；同作品相同 designHash+render 版本重用已核驗圖，故事/作者/名稱修改無需再渲染，仍須新審核與發布。不同作品不做全域去重，避免跨作者存取；舊外觀按歷史版本保留且不可公開讀取。公開只讀靜態圖、12件游標分頁/延遲載入、no-store 撤回保護；不在藝廊即時渲染。
- GAL-02b-2 改為輕量作品儲存、WebP 預渲染與大型 JSON 私有傳輸；GAL-06 改為圖片重用、19款視覺品質與列表效能驗收，不開發實體照片。現有渲染器必須可信重現或人工核對後才可寫 proof；本批 encoder 只驗位元與尺寸，不宣稱核驗設計一致性。大型 staged upload、可信 renderer proof、公開列表與實際 UI 尚未完成；publish route 仍關閉。
- 上輪 CI 47784291192/job146510530813 在 schema install 失敗（兩 RPC dollar delimiter 被字串 replacement 轉成單 $）。本批修復四處，新增分隔符回歸；契約/隔離 CI 待查。候選 SQL 未安裝正式 DB，main 不動。

## GAL-02b-3｜大型 JSON 安全傳輸候選
上一批 189be87 CI 47815385212/job146616137026 完整 log SUCCESS、7/7 groups；19/19 contract CI 47815385191 已確認。新增 private gallery_stages/gallery_stage_chunks 與 service-only invoker RPC，512000 bytes/chunk、950001–64065536 bytes raw submission、SHA256 per chunk/full, 24h TTL、每來源3次/day、128131072 bytes pending reservation cap；大檔旗標 GALLERY_LARGE_UPLOAD_ENABLED default OFF。只清除臨時未完成/已提交 chunk bytes，不刪正式作品；完整 V4 驗證、原 request/credential/CAS 交易式提交、重送同 receipt。新增真實 loopback >950KB V4 測試、負向與 unit bounds；64MB 極限/hosted request/DB memory/timeout 尚未驗證，不能宣稱正式支援；實際可信預渲染 proof 尚未實作，publish route 保持關閉。純設計 WebP、官方19圖鑑與所有 HOLD 不變。新 CI 待核對。
## GAL-02b-4a｜原始渲染器可信重現候選
81d6a82 上輪 CI 47816872996/job146621169362 SUCCESS，完整 log 8/8 groups；47816872956/job146621169725 20/20。已盤點 index.html NPR Canvas、paintCatDisplay/designArtwork/shareDesignArtwork，calibration renderer 不等同顧客 NPR。新增 cat-gallery-render-bridge.js + cat-gallery-render-runner.mjs 與 gallery-render.yml；只由 pinned local checkout 注入 closure，沒有改 index.html、公開路由或顧客 UI；隔離瀏覽器使用實際原始渲染器，JSON 先完整驗證，temporarily bind palette/geometry/state/display and restore finally，不接受任意 SVG 或 URL。19 個官方原始 2D recipe（不是現行雲端校正版或實拍）× Chromium/WebKit，單張 1024×512 WebP、像素差/透明度/非空/鼻子、同 engine 可重現、雙耳、NPR/flat/pearls、原稿/localStorage 不變。CI 待驗證；本批不是正式可信服務部署、未新增 proof writer、publish API 仍禁用。後續 GAL-02b-4b 要將已驗的固定 renderer 版本與 server-side owner verification、private WebP 寫入及 CAS proof transaction 綁定；實際 64MB/hosted limits、19款目視、真機留待驗收。其他 HOLD、正式資料不動。

## GAL-02b-4b｜可信 worker 與發布候選
6f746ee CI 47818055214 Chromium job146625171868 / WebKit job146625171277 SUCCESS，各19/19 + deterministic/asymmetric/NPR/pearls/原稿；WebP 11586–16110 bytes、MAE .8411–.9597；隔離 CI 47818054884/job146625169862 8/8 PASS，完整 logs 已核對。新增 cat-gallery-render-core.mjs（原已測渲染 primitive 抽出）、cat-gallery-render-worker.mjs（server-only orchestrator）、service-only render_input/render_commit/publish_verified RPC、proof renderer_sha，owner 審核後才讀取 snapshot，CAS/原始 hash/私有 WebP bytes read-back、pin 符合才可獨立 owner publish；新增 GALLERY_PUBLISH_ENABLED default OFF 與 GALLERY_RENDERER_SHA。無公開 proof upload API、無正式 worker service 或 secrets。隔離 CI 以真實 original renderer + Supabase Storage/Auth/RPC/HTTP 驗證候選；實際部署可信 worker 的完整 checkout/asset/engine pin、執行資源限制、job lease/retry/orphan cleanup、owner 操作、目視與 hosted/64MB 邊界仍是發布閘門。不能以 CI fixture proof 取代正式核驗，正式 DB/main/flags 不動。CI 待核對。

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

## 2026-12-08｜COZY-10（D08）
Cozy Craft UI/UX 候選已完成主要功能；COZY-09 既有產品23 jobs與 frozen visual step通過，V23-02c strict 67/75 FAIL/HOLD。使用者批准分流：COZY-10 產品隔離24 jobs及Cozy雙引擎 → 合併 PR22（原版預設）→ CAT GALLERY #21 對齊及 COZY-06；V23-02c/COMMERCE 保持 HOLD。最新產品 WebKit NPR 取樣失敗仍待同 SHA 重跑及新候選完整驗收，不預先合併。詳 [COZY 計畫](docs/COZY_CRAFT_PLAN.md)；真機/hosted/正式照片獨立未驗。

## GAL-SYNC-01｜2026-12-08｜Cozy Craft 已合併，作品牆重新對齊
正式 main 07759d9388866bb1ad9a7478eb7bc126d11520dd，PR22 已合併，tree 1972190c572e82b7228f73071ad5d54e9b0c24af 等於驗收候選 5e756c6；產品 #47997156258 24/24、Cozy #47997156238 2/2 PASS；main push 12套中11 PASS、visual #48000580049 唯一 strict HOLD failure。V23-02c 67/75 未發布；D08 生效。Gallery 來源 eacdc3f6c2c6123002d6026c053fef8533ed2699（共同基準 ad22108dd1c3a3153c60d4440e6254d4ba20efdf），前次 contract #47891682387、share #47891682431、isolated DB #47891682140 SUCCESS；不將舊 SHA 結果冒充整合後驗收。保留 gallery 48 個非重疊 blob、四份 append 歷史完整及 PROJECT_PLAN 的 GAL 最新修訂，合併 index 三處原 gallery patch 至 main，保留 Cozy 全部邏輯。雙 parent merge 只更新 feature/cat-gallery，PR21 draft；無正式 DB/migration/flag/交易/發布寫入。整合後 CI 尚待核對；須再次驗收產品/Cozy/作品牆，舊 release freeze gate 對新 gallery API/SQL 的適用範圍須獨立審核，不得放寬既有資料或渲染門檻。下一批 GAL-SYNC-02/03、COZY-06，之後 GAL-05b。真機、worker/scheduler、正式照片/公開授權仍未驗。

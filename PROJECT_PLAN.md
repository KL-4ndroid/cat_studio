# CAT STUDIO / CAT LAB — 永久開發總計畫 Rev.23

## 集中實作／集中 CI 驗收（2026-12-09，SCOPE-B-01 執行規則）
Owner 要求：CI 驗收集中進行，不必每完成一小部分就驗收；盡可能完成數個相關功能後一次驗收。
- 先按已批准的現行範圍把相依功能、介面接合、必要測試、已知修正及文件整合為可驗收的完整批次；可在批次內做快速語法/靜態/局部自檢，不以每項小改動分別推送遠端、啟動昂貴的完整 CI 或要求 owner 驗收。用一次原子 Git tree/commit/ref 更新提交一個完整批次；不為延遲 CI 而關閉既有工作流程、使用 skip-ci、移除測試或放寬斷言。
- 同一批次的相關 CI 可並行啟動；完成後集中讀取結果、合併診斷問題，一次修正同批已知缺陷再提交驗收。不必每個紅燈各自重跑；僅在確認暫時性環境故障時針對失敗 job 重跑。必要安全/資料遷移前置檢查不延後；涉及不可逆或需核准的操作仍先滿足各自門檻。
- 目前將 GAL-07c-3 剩餘實作/回歸及 GAL-07c-4 已授權的雲端整合準備合成下一個集中批次（含必要現行 B 資料結構/功能審查、完整分支 CI 覆蓋、核心 HTTP/Storage 驗收準備）；合併 main 前對 exact SHA 核對現行相關完整 CI。既有 GitHub workflows 的 branch/path filters 仍有效，未觸發的 workflow 不算通過。僅在批次完整時做必要的分支觸發覆蓋修正，不重啟已 HOLD 的 Docker/複作/大型上傳等工作。
- 真實雲端新增 SQL 安裝、公開旗標與正式發布仍需既定核准及基本備份/安全條件；不把不同環境的驗收混算。GAL-07d 仍一次集中真機；GAL-08 仍須 owner 批准。不得藉集中驗收增添未批准功能、任務、服務或里程碑。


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


## BASE-LOCK-01｜顧客底材鎖定（2026-12-08）
Owner 明確要求暫停修改貓咪底色，固定既有2D未上色底材 #E9D9C8（不是 cream 色票 #F6EFE0）。MVP 2D 顧客端隱藏/停用 v42Base、阻擋底色 slot/select 直接事件及照片採色換底色，保留畫筆/油漆/橡皮擦；重新開始回原底材，靈感轉盤改成固定底材上三個可編輯形狀筆畫。保留既有收藏、公開/複作與工作室提供的完整花色快照原貌，不進行批次重染；此為現有完整設計的相容例外，並非新換底色功能。legacy/工程/admin renderer不改，不改 schema/顏料/正式資料庫與公開flags。Cozy browser 新增 hidden/disabled、直接事件不改 draft、原始SVG fill與筆畫後底材驗證。尚待完整CI；基準 f917cd7，main 308dab2，GAL-06b 待驗證。V23-02c/COMMERCE HOLD。


## GAL-07c-3｜B 輕量人工核對後端候選（2026-12-09）
SCOPE-B-01；基準 main be20399，另由穩定 main 建 feature/cat-gallery-lite，舊feature/cat-gallery e4cf2a9凍結不動。新增 additive supabase/gallery_manual_review.sql（原已安裝 v1 不改）：私有RLS gallery_manual_candidates 只允許service select/insert、一作品一版固定 normalized media hash，管理碼/CAS/阻擋版/審核狀態，active owner private input，manual_review 以 exact design/content/media hash 綁定明確人工確認與 proof.manual_verified=true/renderer_sha=null；manual_publish 必須同版本人工 proof 與對應 approve actor，原 auto RPC/pin不改。API GALLERY_MANUAL_REVIEW_ENABLED default OFF；guest manual-image 先normalize既有PNG/WebP encoder、限制inline base64與尺寸、reserve再create-only storage/readback/二次reserve，owner input/image/review需真實Auth與RPC owner check、精確雜湊/確認、publish獨立，manual mode 強制關large/remix及舊自動preview route。未新增套件。舊 baseline 12項catalog與完整loopback regression先執行，再安裝 B additive candidate（CLI migration new）及獨立真實 REST/Auth/Storage 負向/流程測試；凍結舊backend diff僅精確新增這一個SQL。測試合成圖僅證明API/資料狀態及人工確認閘門，不代表人眼核對設計一致性。B UI尚未實作（顧客端產圖/上傳與重送、可信工作室原始設計獨立預覽及人工比對）；舊UI不接新endpoint；新CI待驗，不能開manual flag。尚未核對新增schema完整雲端備份/正式migration批准，不安裝真實DB、不動任何正式env/flags/部署，不恢復HOLD、不增加新里程碑。
- 64bfbad 候選自檢修正：原 loopback 最後1000 scale fixture會超過既有1000-work intake cap，B真實投稿測試移到原 catalog/role/recovery通過後、scale前；不修改容量/原斷言，不清除原fixture。CLI建migration後延遲安裝，限定RUNNER_TEMP與源檔內容相同，PostgREST readiness只等PGRST202。圖片解碼前先用 scoped manage_read 核對憑證/seq/latest/submitted，仍在寫入時以manual_reserve重新CAS。新CI待查，未安裝 hosted。


## GAL-07c-3｜B 顧客投稿接合（2026-12-09）
400bb6f #48230622110/job148053221217 FAIL：原資料庫/角色/renderer/復原/25件feed已PASS；B missing-image approve預期409實際404。修正manual-owner-review必須ready且有效hash才讀bytes；不調低測試。顧客完成頁使用既有shareDesignArtwork同步抓取當前雙耳SVG，1024x512、canvas產生WebP（瀏覽器若回PNG仍驗限675000bytes），保留原設計及顏料/配件，不變更筆畫。manual capability限定B，產圖/固定pending後才顯示備份及送出；submit receipt→manual-image同管理碼/版本；失敗重試相同JSON與圖片，不回報部分投稿成功。Recovery V2 包含固定圖片及JSON/hash、不含管理碼，舊V1解析保留，B缺圖舊備份拒絕重送並告知保留；B投稿/管理隱藏複作授權。新增client transport/retry/backup negative control於原loopback CI，不新增套件/任務。工作室原始設計獨立預覽與人工核對UI仍未接合，真機SVG raster/視覺未驗，尚未合併或安裝正式SQL/啟用 flags。所有HOLD不動。

## GAL-07c-3｜B 工作室人工比對接合（2026-12-09）
403ad74 #48231500674 calibration SUCCESS、#48231500891 isolated DB SUCCESS；log PASS immutable image retry/no-token recovery V2/legacy recovery、manual candidate normalization/reservation/real private Storage/owner confirmation/separate publish/withdrawal/held deny，1000 works P95 14ms (loopback)。本批工作室沿用原Studio owner session與清單/版本/審核；在B capability下取得指定 immutable revision及 normalized candidate，檢核WebP SHA256，單次 opaque-origin sandbox iframe（allow-scripts only、no same-origin/storage access、no credentials/design URL、read-only branch before draft/cloud boot、connect-src none、只傳同source/nonce的Blob raster）使用原2D renderer重建同版自然/純色與珍珠參考圖；顧客端也重用同一 temporary in-memory artwork helper，保留原renderer fixture及auto route。工作室雙圖均解碼成功才開啟人工確認，刷新/離開清除比對狀態及URL，明確勾選才審核，審核後獨立發布；缺圖/失敗拒絕approve/publish，保留有metadata的拒絕路徑。不宣稱自動一致性。新增既有isolated DB CI中的實際Chromium browser mock API+真原renderer檢查，測nonblank raster、草稿storage不變、人工勾選/刷新重置/獨立發布/缺圖拒絕/清除。尚待新CI，實機及雲端B SQL安裝未執行；未新增依賴、主機、付費服務或計畫項目。所有HOLD維持。

## GAL-07c-3｜已接合候選通過與集中驗收策略（2026-12-09）
338d14e 三套 push CI 全 SUCCESS：#48232232146 isolated DB（job148058643651）、#48232232149 Studio physical candidate regression、#48232232135 calibration。實際 log PASS immutable image retry/no-token V2/legacy recovery、真實 loopback 私有 Storage/manual proof/獨立發布/撤回/held deny、實際 Chromium opaque-origin 原2D raster nonblank/草稿不變/人工確認/refresh reset/分離發布/missing image fail closed。1000作品 P95 15ms（loopback，非真實雲端）。此證明 Chromium browser 合成驗收及三套已觸發CI，非全產品24/24或所有workflow、非真機與 hosted B E2E。main be20399仍未變更；舊feature/cat-gallery e4cf2a9保持HOLD。此次僅寫入集中實作/集中驗收規則（未修改 workflow、未啟動其他功能開發）。後續單一批次整合GAL-07c-3剩餘必要回歸與GAL-07c-4準備，再一次驗收；原正式B migration未安裝、flags未開、無新增付費資源。所有HOLD維持。


## GAL-07c-3 / 07c-4｜集中驗收批次（2026-12-09）
SCOPE-B-01 與 e1da9d2 集中CI規則；338d14e 三套已觸發CI SUCCESS（#48232232146 DB+實際Chromium人工核對、#48232232149 Studio physical、#48232232135 calibration；1000作品 P95 15ms loopback）。本批一次提交：既有 product handover 24-job、Cozy、contract、gallery-share雙引擎、hosted-disabled 分支觸發覆蓋B；local-stack原有保持，不新增workflow、不觸發獨立auto worker。gallery-share加入實際顧客畫筆→圖片→失敗重送→同引擎owner原設計參考圖像素比對及原草稿不變，沿用Chromium/WebKit；真實loopback B metadata-only修訂重用同圖但舊content hash及舊approval不能發新版本，重新確認/審核/發布/撤回。保留既有斷言。新增唯讀 gallery_manual_preflight.sql（9表31RPC、14 checks、manual provenance約束及candidate column immutability；local transaction drift負測試），原v1 audit不變；精確更新凍結backend路徑白名單。B release evidence explicit route B 使用manual-review/cloud-backup，舊auto route不變。真實Supabase fresh readonly v1 audit12/12，Studio20表，works/revisions/events/proofs/queue/media均0、manual未裝、ledger gallery_schema_v1 20261209003151；官方 API grants/RLS 文件已核對，changelog.md 無法讀取（本批未變更provider API或schema migration）。更新既有operator packet：受保護候選部署實際HTTP/Storage、基本備份及post-install核驗，尚需B migration獨立核准；不將正式公開站作匿名測試、不主動部署、不改flags/DB。新exact SHA CI 待驗，未合併。所有HOLD維持，無新增任務、服務或套件。

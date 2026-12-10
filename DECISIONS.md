# 重要設計決策（現行優先）

## SCOPE-B-01｜Owner 核准 B：輕量創作平台／範圍鎖定（2026-12-09，最高優先現行決策）
使用者明確指示：「採用B方案，並且確保不再額外增加其他多餘的任務，當前被暫置的任務都維持暫置，不能再額外插入進來，除非我同意。」
- 執行白名單：先將已立項 CAT GALLERY 收斂為純設計輕量藝廊；保留免登入創作、既有收藏／PNG／JSON／人工訂製、既有工作室及官方19款。藝廊僅保留明確投稿同意、作品名/選填故事與匿名或暱稱、私有原始設計、單張靜態設計圖、owner 人工核對審核及獨立發布、列表/詳情/分享、管理與撤回。沿用現有功能，避免重構。
- GAL-07c-3b/3c 自動渲染 Docker/scheduler/常駐主機改為 HOLD；複作、超過一般 inline 容量的大型投稿、完整跨專案災難復原演練改為 HOLD（保留基本備份/可復原性核對及已完成局部復原證據）。相關功能旗標保持 OFF，不承諾已支持大檔。保留所有程式、SQL、歷史、CI 證據及資料；不刪或降級安全機制。
- 其他已暫置的全部維持 HOLD，包括 V23-02c/3D、V5.7/COM-01～06、V5.6/STUDIO PRODUCTION、C07/V2.7、V2.6、V2.8、V2.9、V5.8、進階材質配件、歷史分支清理。先前提議 GAL-09/10/11、LAB-JOURNAL、個人色票、花紋變形或其他新功能不因選擇 B 自動立項；如原本暫置仍暫置，不將「優先改善繪圖」解讀成授權全部 UX 新功能。B 完成後只優先處理已授權且有實際證據的既有繪圖操作問題；新功能、範圍擴張、HOLD 恢復須 owner 明確同意。未經批准不得新增中間里程碑、額外工具、套件、重構、付費主機或自動化工作。
- 保留 Cozy Craft 唯一顧客外觀、2D、固定底材 #E9D9C8、已批准 NPR 自然/純色與珍珠開關、不擅改顧客筆畫或顏色、不恢復 AI、3D、公開實體照片或交易。
- 以下歷史計畫仍保留查閱；如與 SCOPE-B-01 衝突，以本節為準。不得把歷史待辦、CI 的已暫置模組紅燈或新建議自動排入現行工作。保留失敗證據，不把 HOLD 說成 PASS；現行啟用路徑的安全與回歸仍必須通過。任何真正阻礙現行範圍的新增工作先說明影響，超出白名單需取得同意，不自行插入。

2026-12-07 Rev.1
- D01 已批准 NPR-02.2 PERF 視覺與流暢度：相對 NPR-02 紋理尺度 10%、振幅 15%、edge 25%、coat 100%（歷史規格見 docs/NPR_01_NATURAL_PIGMENT.md）；不重新解讀為改顏料 alpha。MVP 自然/純色切換；保護歷史 renderer、資料、金鼻珍珠；自然渲染不等於實體色量測。
- D02 顧客端 Concept1 2D 空白創作、珍珠可開關，保留左右耳、畫筆/油漆/橡皮擦、收藏、PNG/JSON；工程 3D 保留但不恢復顧客 3D；無 AI 自動辨識。舊路線中 3D 顧客流程已被後續決策取代。
- D03 PHOTO-06：原照私有、已核驗 bytes/hash、獨立展示衍生檔、append-only 版本和發布事件；回退指向歷史，不覆寫原檔。色票/花色/圖片的發布相互獨立。
- D04 COLOR：展示 HEX 與製作 pigmentId 分離；歷史色票與作品快照不重算；三照片人工取樣、ΔE00 僅輔助，不能自動批准；停用顏料需核對已發布花色。只接受 owner 明確發布。
- D05 交易：QDM 負責商品結帳/付款，CAT STUDIO 負責設計快照/製作狀態；收件不等於付款。新方案為候選，未獲上線授權；MVP 下載 fallback 保留。不得將已存在的 studio_submit 誤稱正式交易。
- D06 開發：保留既有文件為歷史細節；根目錄永久文件為導航及現行優先級。文件候選不以未觸發 CI 假稱通過；失敗回歸先處理；此次同 SHA 重跑已全綠，保留首次逾時風險及未觸發全站回歸限制。

- D07 使用者批准 CAT GALLERY 構想及計畫制定；其他未完成項目先暫緩（含 COMMERCE）。免購買/無會員/無實體照可分享，故事選填、預設私有、owner 審核及明確發布；可撤回、照片後補、複作另授權；不恢復3D/AI、不做社群排名。公開製作狀態另同意，非必要。細節為 GAL 候選計畫，正式啟用另批准。

## GAL-02b-2｜純設計藝廊決策與候選驗收（2026-12-07）
使用者批准取消藝廊實體照片、製作中／訂單展示、照片及製作狀態授權，改為私有 V4 JSON＋單張雙耳 WebP＋故事。此決策優先於上述歷史規格，官方19款實照、校色與製作資料不變。候選 189be871d7b08c31267285becdaa18bab6318510 修復前一輪 CI 47784291192 SQL delimiter 失敗，移除 gallery-only photo/stage 欄位與 API，新增 WebP encoder（1024×512 quality90，僅驗 raster bytes）、同作品相同 designHash+render 的核驗證據重用、版本與撤回圖片保護。CI 47815385191/job146616136573 完整 log 19/19 PASS、0 fail/skipped；隔離 CI 47815385212 尚待確認。大型 JSON staging、可信 renderer correspondence、19款實際視覺與列表效能仍待驗收；不開 publish route，不啟用正式 flags/DB，PR21 draft，main 不動。GAL-06 改為 WebP 重用、品質及效能驗收；其他 HOLD 不變。

- D08（2026-12-08 owner 明確同意）Cozy Craft 與 V23-02c 材質實驗發布分流：原始 Concept1 為預設、Cozy Craft 為可逆選用外觀；既有產品全站24 jobs + Cozy雙引擎必須通過，保留 frozen visual 50/25/75/15、75筆候選完整性、金屬 core 零差及候選 releaseEligible=false。V23-02c HOLD 原完整75/75嚴格門檻獨立 workflow，紅燈如實記錄，不再阻擋無關產品發布；不允許把未通過實驗發布，不改閾值或3D顧客政策。若產品隔離/基準失敗仍阻擋。CAT GALLERY #21 後續對齊整合，公開 flags/DB 另批准。任何本輪 WebKit NPR 等產品失敗仍阻擋。

## GAL-SYNC-01｜2026-12-08
Cozy Craft 已合併 main 07759d9388866bb1ad9a7478eb7bc126d11520dd；產品 CI #47997156258 24/24、Cozy #47997156238 2/2 PASS，main 合併後 11/12 workflows SUCCESS，唯一失敗為 D08 獨立 V23-02c HOLD。Gallery 原分支 eacdc3f6c2c6123002d6026c053fef8533ed2699，與 main 共同基準 ad22108d。保留雙方歷史及功能、正式公開/DB/flags 不啟用。整合後須重驗，不能以舊 CI 替代。V23-02c、COMMERCE 仍 HOLD。


## COZY-ONLY-01｜唯一顧客外觀（2026-12-08，owner 決策 D09）
正式採用 Cozy Craft 作為 CAT LAB 顧客 MVP 唯一外觀；D09 覆蓋 D08 的 Classic 預設/可選外觀條款，但保留產品與 V23-02c 嚴格 HOLD 分流。基準 aac3830eff06c85787a61f0ea2abd02190e42cda 的產品 #48045927120、Cozy #48045927099、Contract #48045927106（31/31）、DB #48045927291、整合 #48045927315 全 SUCCESS。候選移除外觀選單及偏好讀寫，舊 theme=classic 仍進入 Cozy，CSS 載入失敗保持創作可用並顯示提示；工程 legacy/共用基礎 CSS 不刪。調整 Cozy、MVP、Gallery 投稿測試的外觀假設，保留繪圖/undo/下載/收藏/授權測試。維持 feature/cat-gallery PR21 draft，正式 main/DB/flags 不動；新 SHA 完整 CI 待驗，通過後接 GAL-05b-3。V23-02c/COMMERCE HOLD。


## BASE-LOCK-01｜顧客底材鎖定（2026-12-08）
Owner 明確要求暫停修改貓咪底色，固定既有2D未上色底材 #E9D9C8（不是 cream 色票 #F6EFE0）。MVP 2D 顧客端隱藏/停用 v42Base、阻擋底色 slot/select 直接事件及照片採色換底色，保留畫筆/油漆/橡皮擦；重新開始回原底材，靈感轉盤改成固定底材上三個可編輯形狀筆畫。保留既有收藏、公開/複作與工作室提供的完整花色快照原貌，不進行批次重染；此為現有完整設計的相容例外，並非新換底色功能。legacy/工程/admin renderer不改，不改 schema/顏料/正式資料庫與公開flags。Cozy browser 新增 hidden/disabled、直接事件不改 draft、原始SVG fill與筆畫後底材驗證。尚待完整CI；基準 f917cd7，main 308dab2，GAL-06b 待驗證。V23-02c/COMMERCE HOLD。


## GAL-PERF｜Owner 核准 B 藝廊效能集中修正（2026-12-10）
Owner 已確認 b00dd0e 公開藝廊可正常顯示，回報速度慢，明確授權 Turbo 四項（GAL-PERF-01~04，隸屬既有 GAL-07c-4/07d，不恢復其他 HOLD）。基準：實際 B deployment b00dd0e READY region iad1、Supabase ap-southeast-1 ACTIVE_HEALTHY，兩張已發布 WebP 10842/19248 bytes、平均15045、總30090；非圖片容量瓶頸證據，區域往返為合理推定。前端初次 capabilities→list/detail 2 個串行 HTTP；每張圖 cold 3 provider calls（RPC→Storage→RPC），no-store。未取得真實瀏覽器 timing，不能聲稱基準秒數。上輪 48454481963 30/32，兩引擎 public test failure：WebKit intercepted cookie fixture 未能進 feed，Chromium recovery 沿用 withdrawn=true 導致全圖404；改用實際 loopback HTTP Set-Cookie/401/retry/無 owner credential regression，保留舊匿名/撤回/flag-off/批次斷言，不假造通過。
候選：vercel.json 單區 sin1（B 分支自動 Git Preview；不改 project settings 或 main，包含 studio/gallery functions；依 Vercel region docs https://vercel.com/docs/functions/configuring-functions/region，無新資源/升級）；新 public bootstrap GET 合併 capabilities+list/detail，disabled/invalid fail closed 不查作品，原 routes 保留。B public bytes process-local LRU max64/8MiB/TTL60s，key=provider+immutable key+hash，僅 cold SHA/RIFF/post-read CAS 成功後存；每次 hit 仍 fresh DB eligibility RPC，未公開/撤回/關 flag 不能命中；no-store、私有 bucket、無公開 URL/CDN、無私人原稿或 owner token、無 persistent browser cache。Cold仍3 calls，warm1，首次2->1 HTTP；無 instance 命中保證；既有已下載副本與最後查驗到 response 的競態不可追回。首屏2(手機)/3(桌面) eager、第一張高 priority、其餘 lazy；靜態 Skeleton、固定2:1，保留12/page 60 DOM cap；visibility/pagehide clear 與 pageshow/visibilitychange 共用一次 fresh bootstrap，無 stale 作品。Server-Timing (gallery dur/cache hit/miss)、隔離 real loopback provider count/timing、雙引擎 protected cookie/首屏/flag off/撤回/scale 及原安全 regression；目標首圖1.5s、首屏2s、warm1s，尚無 hosted 時間證據。已存在兩件作品保留，不做實際資料變更、migration、公開 flags、備份（HOLD）、新付費服務或正式發布。待新 CI、Preview sin1 確認、實際 cold/warm 首屏量測、詳細/分享/撤回及原一次性實機驗收。

## ECO-01–05｜Owner 核准永續營運候選（2026-12-10）
Owner「一次完成 ECO-01 至 ECO-05，再恢復原先正式驗收」。Turbo 實際速度 Owner PASS、sin1 READY；基準 bbc12f5 CI 48461257366 30/32，兩引擎 public/protected Cookie 已過但 artwork UI 測試將 skeleton .work 誤計入 getComputedStyle，僅限定 #cgGrid 真實卡片，不放寬尺寸/像素條件。ECO-01：manual caps imageBatch、viewport IntersectionObserver rootMargin180、單併發、24ms聚合、mobile最多4/desktop6，GET image-batch 1–6 unique id/revision、每圖256KiB、總 raw<=1.5MiB，單圖保留；非公開404不 fallback、429/401/403/404不 fan-out、其他錯誤有限單圖 fallback；取消/換頁/隱藏撤銷 object URLs；無永久客戶快取。每項 fresh RPC + immutable SHA bytes + 批次末再次查驗（包含 hit），不把 batch 當單次 DB RPC；單圖原 warm=1 cold=3。ECO-02：同 instance 相同 key/hash pending bytes promise 合併，16 unique cold cap、原64/8MiB/60s cache，權限不共用。ECO-03：可信 Vercel IP HMAC、600 weighted units/60s、2048 buckets、429 Retry-After，僅 B public read，無 DB 限流額外查詢；無 header 不共用匿名桶；非全域、非費用硬上限，Vercel read-only 確認 default Firewall、未改 project-wide/paid 設定。ECO-04：owner read-only operator SQL 統計容量/待清理候選，明確非可刪資格，無刪除/排程/DB migration。ECO-05：Studio 收合資源區手動查詢 owner-resources，既有 active owner RPC 保護，只傳本 instance cache counters，帳戶真實 usage 未取得、提供平台入口及50/70/85/95%人工警戒。隔離測試加入 batch exact bytes/404/limit/roles/10 cold concurrent coalescing/50及100並行/withdraw、10000 B SQL metadata-only fixture（rollback；非實際物件或人工證據）、10000 browser 前120抽樣與原100/1000完整遍歷；雙引擎真實 loopback protected cookie/batch/429。尚未取得新 CI 結果、實際 hosted p95/帳戶額度，不宣稱通過或固定降費。無新增服務、費用、DB 寫入、env、正式 flags 或 main 修改，備份及其他 HOLD 原狀。完成集中 CI/受控 Preview 效能確認才恢復原 GAL-07c-4/07d/08，原 gate 不省略。

## CAT-ACCOUNT 批次 A 接續（2026-12-10 Asia/Taipei；IN_PROGRESS，非完成）
Owner 明確核准 CAT-ACCOUNT-PLAN-v1.0.md 的 ACC-01~07，SCOPE-ACC-01 為 SCOPE-B-01 的有限例外，其他 HOLD 不變。main be20399c2d2867057a10d7f0da538a3f3eae0295；GAL-08 PR #23 draft、未合併，基礎 ff0e84893713756be9e4a893cb1532b808289206，與已驗收 0d27da06c55989c9bcf4a2b64b6c5aba5ab46bfb 僅五份 Markdown 不同。CI 48465974317 32/32 為既有 PR 紀錄，當次 connector 首頁重讀 30/30 SUCCESS；Owner 10/10 保留。正式 GAL-08 發布 gate 仍未全解除。新獨立 feature/cat-account 分支；不修改 B 候選或 main。
ACC-01 IN_PROGRESS：新增 cat-account-auth.mjs、tests/account-auth.test.mjs（server-only 身份基礎，未接 API、UI 或 flags）。本地 Node v22.16.0 使用合成 provider/session fixture 執行 node --test tests/account-auth.test.mjs：8/8 PASS，非真 Auth 或 DB 驗收。預期 blob SHA 95a32a39e6f1c187edd3bb351c24b7891f61bf81 與 5bddfe4221083c70871a02a21e62d41582117011；推送後核對。ACC-02 IN_PROGRESS（唯讀 preflight，未實作 migration）；ACC-03~07 PLANNED。Cat-studio hosted ref bbcnzswbsjbssdtjjitt ACTIVE_HEALTHY ap-southeast-1；SELECT catalog/count：cat_account_items 不存在、auth.sessions 存在、9 gallery tables/38 functions、0 未開 RLS gallery tables、0 anon/authenticated 可執行 gallery functions、3 works、1 auth user/1 active studio member。未取得實際 signup/email confirmation/redirect/SMTP/限流設定，不宣稱已核驗。
現有 api/studio.js 以 /auth/v1/user + active studio_members 驗證；帳號模組不授予 Studio 權限。Gallery guest credentialHash 在 server，現有 SQL manage_read/revise/transition/rotate/stage/manual reserve/stored/upload_gate/metadata/revise_story 等需完整盤點與同交易 ownership 鎖；不能先認領再以舊 RPC 繞過。此輪未安裝正式 migration、未建真實帳號、未開 signup、未改 SMTP、flags、正式部署或費用，不重新啟動 HOLD。隔離環境無 git clone DNS、Supabase CLI、Docker 或 psql；無真 local Auth/DB/migration/race 證據。下一步仍是批次 A：完成 session/callback/UI、CLI 建 migration、原子 claim/所有舊路徑拒絕及真隔離測試，之後集中 CI；不先進批次 B，不要求 Owner 零散實機驗收。完整規格以專案來源 CAT-ACCOUNT-PLAN-v1.0.md 為準。

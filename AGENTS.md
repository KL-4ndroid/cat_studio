# CAT STUDIO / CAT LAB — 永久開發規範

## PAY QA04｜Owner 常態非破壞性開發授權與正式資料層安裝（2026-12-16）
Owner 明確核准：「同意這項常態授權」。此決策取代 PAY QA04 舊有每次非破壞性 migration 必須另行核准的程序：通過相關 CI、確認目標、非破壞性及安裝前後資料/權限完整性後，可直接安裝於現有 Cat-studio Supabase 並建立可辨識合成測試資料；沿用既有 GitHub/Vercel，依驗收閘門推進。不授權刪除或覆寫既有資料、破壞性 DDL、真實付款/退款/製作放行、增加費用或恢復 HOLD；上述仍需明示批准。不得將常態授權解讀為一律可開放正式商業入口或解除安全限制。正式交易測試旗標、指定身份與 HTTP/UI 接合須依已核准範圍及實際安全驗收推進，禁止未驗證公開寫入。
- PR30 head e2c865a90e719734280406e38d17d3008d2a6181，CI 49826441498 四工作皆 success，PostgreSQL job 153522606307 原交易 3/3、新 hosted-test 1/1，含空白名單、重試、色票、跨帳號、上限併發與硬性 HOLD。
- 正式 Cat-studio (bbcnzswbsjbssdtjjitt) PostgreSQL 17.12、Free 方案；無已核實完整備份或實際還原證據，不能當作有自動每日備份。此次僅全新空 namespace、單一交易、無既有表/資料變更；保留原資料及停止入口的回退方式，不以全庫還原或刪除測試表作為自動回退。既有 33 public tables 筆數與內容摘要安裝前後 33/33 一致。完整備份/還原另行保留為尚未驗證；涉及既有資料的變更不得以此局部檢查取代備份。
- 已透過 Supabase apply_migration 成功安裝 `cat_pay_hosted_test_order_authority`，migration history version `20261216150510`，精確來源 `docs/pay-hosted-test/hosted-test-order-candidate.sql` blob `308a74b25ce0c8ec1bcf9658ccde5252ab8c1aa0`，未修改 SQL。七張 cat_pay_test_private tables 均空、RLS=true、anon/authenticated/service_role 無直接表權限；四 public RPC 均 SECURITY INVOKER、僅 service_role EXECUTE；正式 DB 角色負向執行 4/4 PASS（service_role 無效會員身份、guest、anon、authenticated 拒絕）。Security advisor 新區域 rls_enabled_no_policy INFO 屬預期（刻意不開直接資料表政策），不新增寬鬆 policy。其餘 advisor 不在此批修復範圍。
- 本次未 seed 白名單、價格、訂單；未掛正式 API、修改旗標或啟用金流/退款/製作。下一步完成 Hosted HTTPS/ACC context adapter 與實際正負向 CI，仍須正式站受控 HTTP/實機驗收；不將空 schema 安裝等同完整 hosted 交易 PASS。所有其他 HOLD 不變。


## PAY-QA-04｜開發期正式站受控驗收（2026-12-16，Owner 已核准）
Owner 說明正式站尚未對外開放、目前只有測試帳號，明確同意改採現有 Vercel + Supabase 受控驗收。此決策只取代 PAY 舊有「必須建立獨立本機環境、禁止任何部署」的驗收手段，不取消安全、備份、回退、CI、權限或其他 HOLD。現有主線仍須先通過相關 CI 再進正式站驗收；預覽自動部署可沿用既有 Git 整合，不建立長期平行主機、不提高方案或增加付費服務。實機交 Muse／人工。
- 本輪採已封存 v7r1（SHA-256 97e2cb6819c33027ec0a8f155150bcd96031ed3fab7a3b7d738baf921bc3b899），7 檔 373+/32−，遠端原始 20 hunks 精確核對。以完整 repo CI 集中驗收；先前隔離及 Muse v6 證據保留，不能延伸為 v7r1 PASS。相關 CI 紅燈或未執行須如實記錄，不降斷言，不重跑無關歷史 PASS。
- 正式基準：main 63b97648f9d98ad69dabfc8ec8a35a134fa699d5、Vercel production READY dpl_A8gybhLwF7UfdCZFndsZhNoFxhZC；Cat-studio DB PostgreSQL 17.12，唯讀盤點 auth.users=2、studio_members=1、studio_orders=0、studio_palette_versions=4、cat_account_items=0、gallery_works=3；33 public tables RLS enabled；candidate schema 不存在、ACC session RPC 存在。帳號性質依 Owner 說明，不由計數推斷；RLS enabled 不等於權限完備。正式資料非空，禁止 reset/drop 或安裝 disposable fixture。
- 正式受控測試限現有核准功能與合成資料、指定測試身份；不得因網址未宣傳假定不公開。交易測試仍需 server-side 測試身份白名單、HTTPS/同源/session/RLS、鎖定 palette/policy、獨立可識別測試資料、無外部付款／退款／正式製作副作用。不得將 loopback harness、local cookie、synthetic fixture 或 candidate SQL 直接掛成 hosted authority。先唯讀核對 schema/grants/backup/rollback，必要正式 migration 或 flags 改動仍須獨立明示核准；不得修改既有作品、色票、照片及校正資料。
- CI 保留臨時 PostgreSQL/Supabase 及 Chromium/WebKit，僅在 CI 做破壞性、競態、故障注入及全量權限測試；本機 Docker/CLI 不再是一般驗收前置。現有正式 ACC/Gallery/Studio、創作和下載可依實際權限做非破壞回歸。正式交易入口硬關閉、真實金流/退款/自動製作及其他 HOLD 不變；測試模式≠正式商業啟用。
- 下一步：先將 v7r1 一次提交既有 PR29，核對 CI 及 Preview；若 CI 全綠且安全閘門核對完成才推進 main/正式站受控回歸。Hosted 交易測試接合尚未完成，不把本機 B05 當 hosted PASS。正式真實金流啟用仍須另批准。既有計畫歷史完整保留。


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

2026-12-07 | HANDOVER-01 | Rev.1
每次接手先讀本檔、PROJECT_PLAN.md、HANDOVER.md、DECISIONS.md、ACCEPTANCE.md、SYSTEM_ARCHITECTURE.md、COMMERCE_PLAN.md、GALLERY_PLAN.md、DEVELOPMENT_LOG.md。以 GitHub 遠端實際 SHA、PR、Actions 完整日誌、資料庫唯讀查核為準，不以聊天或舊文件宣稱完成。既有詳細規格保留，歷史決策若與 DECISIONS.md 衝突，以最新明示批准為準。
- 每批確認 main 與工作分支/並行變更；最小差異、隔離測試分支，完整回歸通過後才合併。禁止 force push、重置 main、降低斷言或跳過失敗測試。
- 鎖定已批准 NPR 自然紋理、透明度、比例、顏色與效能；保留自然/純色開關、2D、珍珠開關、空白創作、左右耳、收藏及下載；顧客端不恢復 3D，不加入 AI 自動辨識。
- 不覆寫/刪除顧客作品、色票快照、校正版本、原照。展示色與製作顏料分離；色票與正式展示發布須 owner 明確操作。審核不等於發布。
- 正式 DB、金流、交易、雲端旗標、QDM webhook 設定及真實訂單不得擅自寫入/啟用。禁止真實測試訂單；只在隔離環境測試，migration 生產安裝另需批准、備份與回退計畫。不得將任何憑證/個資放入 repo、前端、CI 日誌。
- GitHub CI 優先；Vercel preview 額度/部署失敗不阻塞程式開發，但不得宣稱部署或正式交易已驗收。實機與模擬分別記錄。
- 每批更新 PROJECT_PLAN / HANDOVER / DEVELOPMENT_LOG；變更決策、架構、驗收或交易契約時同步維護對應檔案。以實際結果記錄 commit、PR、CI run/job ID、未通過/未執行、下一批及人工事項。完成即核對遠端；不虛構測試或背景工作。

- CAT GALLERY 依 GALLERY_PLAN.md 獨立開發；公開預設否、免購買免會員、故事選填、owner 審核/發布、可撤回與獨立照片授權。禁止公開內部訂單或管理憑證；正式 gallery flags/migration 須另獲批准。

## GAL-02b-2｜純設計藝廊決策與候選驗收（2026-12-07）
使用者批准取消藝廊實體照片、製作中／訂單展示、照片及製作狀態授權，改為私有 V4 JSON＋單張雙耳 WebP＋故事。此決策優先於上述歷史規格，官方19款實照、校色與製作資料不變。候選 189be871d7b08c31267285becdaa18bab6318510 修復前一輪 CI 47784291192 SQL delimiter 失敗，移除 gallery-only photo/stage 欄位與 API，新增 WebP encoder（1024×512 quality90，僅驗 raster bytes）、同作品相同 designHash+render 的核驗證據重用、版本與撤回圖片保護。CI 47815385191/job146616136573 完整 log 19/19 PASS、0 fail/skipped；隔離 CI 47815385212 尚待確認。大型 JSON staging、可信 renderer correspondence、19款實際視覺與列表效能仍待驗收；不開 publish route，不啟用正式 flags/DB，PR21 draft，main 不動。GAL-06 改為 WebP 重用、品質及效能驗收；其他 HOLD 不變。

## PAY-QA04 A01–A06｜集中開發批次（Owner 已核准）
2026-12-16：採三階段分工 A ChatGPT 自主開發/CI/Supabase/Vercel、B Muse 集中正式網頁驗收、C Mason/斑斑最終真機與實體/商業政策人工驗收。無新專案、費用、HOLD 恢復；不重複未受影響的歷史 PASS，實機與 CI 分開記錄。
A01–A06 同一候選提交：新增 api/pay-test.js 獨立受控 HTTPS endpoint（原 api/checkout.js 硬關閉、無 provider/callback/refund/release）；嚴格 production environment + CAT_PAY_HOSTED_TEST_ENABLED=1 + existing CAT_ACCOUNT_ENABLED，exact origin/Host、ACC HttpOnly session/context、DB test allowlist/active owner、server-owned synthetic-v1 pricing (hosted-test-v1 800/80/0 max5)。已安裝 SQL 308a74b 完全不改；兩個現有確認帳號/1 owner/1 非工作室會員由唯讀計數確認，白名單/價格政策仍未 seed，flag 未修改。正式 studio_members authenticated SELECT=false，owner 用現有 Studio bearer 驗證 Auth/session，再由已安裝 RPC 原子核對 active owner/test role，不放寬 DB grants。
顧客入口 account.html 指定會員才出現；/?checkout-hosted-test=1 完整 editor→同源 quote/發布色票校驗→checkout-test.html 四步測試，與原 local checkout 分離。僅可填入固定合成資料，server 鎖定原設計/材料/價格，不連綠界。sessionStorage 獨立 snapshot/pending，使用穩定非授權 account binding 防跨帳號重試，原 requestId/token 保留、先 detail 查詢再重送原 body；完整回執後可由會員 orders.html 查回。跨帳號、登出、頁面隱藏清除顯示。studio.html?pay-test=1 使用既有 owner 登入、唯讀訂單與 NPR 設計/鎖定實體色號/工作預覽摘要，沒有正式製作操作。未新增 guest hosted 寫入或付款狀態操作。原本 local guest/會員流程 CI 保留。
集中 CI：現有 offline + PostgreSQL + real local Auth/REST Chromium/WebKit，加 hosted adapter fake HTTPS/Auth/REST negative/contracts、雙引擎實際 editor/checkout/模擬丟失回執/retry/跨帳號/owner module、UIUX-06 frozen backend gate（新增單一 exact blob api/pay-test.js，其餘不豁免）。Mock HTTPS 不等同真實正式站 Auth/REST，也不等同真機。CI 待實際結果；不宣稱 A01–A06 完成驗收。下一步同批 CI 全綠/修復後，再 seed 已核准的兩個現有測試身份及合成政策、核對 grants/資料、合併/正式部署、controlled flag/HTTP 正負向。Muse 待 A 全部完成一次性交付，真實金流/退款/製作 HOLD 不變。

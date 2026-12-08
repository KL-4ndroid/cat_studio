# COZY-01｜Cozy Craft Studio 設計系統與候選
2026-12-08｜owner 核准方向；基準 4c2b27072b42605d9bdca661faafda216f14ce2d。採單一 feature/cozy-craft，候選未發布；?release=mvp&theme=cozy 顯式啟用，其他 route 不載入 CSS。CAT GALLERY #21 index.html 同檔，僅新增獨立 head loader，合併前查雙方 patch。
## 設計規範
保留 Concept1 奶油紙白 #F7F3EC、暖象牙 #FFFDF9、栗棕 #78614B、正文 #514638；鼠尾草 #DDE8D9 / #36503A / #647D65 為 active 狀態，珊瑚 #E7C6B9、蜂蜜金 #E8D8A8 保留後續低頻回饋；不改任何顏料或畫布背景。圓角 14 / 20，選取外框清楚，44px 控制不變。原創介面，不使用遊戲素材。
better-ui / better-motion / better-colors / better-accessibility：按壓 .96、150ms；高頻工具不做進場；完成標題 380ms 小距離淡入；prefers-reduced-motion 關閉候選動效；不動畫化筆畫、配色、畫布或增加動畫依賴。未實作斑斑、收藏星光、手帳重新布局或公開作品牆。
## 任務
- COZY-01 tokens 與 opt-in CSS：實作。
- COZY-02 真實既有工作台視覺候選：首批 CSS 實作；未調整結構、畫布及工具位置，等待實際四尺寸截圖。
- COZY-03a 控制按壓、選取、完成微動效：首批實作；待實測。
- COZY-04 完成/收藏手帳；05 斑斑引導及圖鑑；06 gallery 合併後協調；07 全站回歸、效能、真機：待驗收/實作。
## 閘門
專屬隔離 Chromium CI 比較 320×568、390×844、844×390、1280×900 原版與候選：畫布尺寸、背景、溢出、觸控、草稿、筆畫工具、鍵盤焦點、收藏、reduced-motion、無 POST/3D、截圖。未經 CI 不宣稱通過；後續 WebKit、既有 24 jobs 與真機、人工視覺驗收。V23-02c HOLD，原 D 與 NPR freeze 仍維持；歷史候選失敗不假稱綠燈。

## COZY-03b / 04a（第二批）
- 首版 #47978265335 job147180991048 artifact16130234538：4/4 PASS，32張實際圖；四尺寸 baseline/cozy 畫布幾何與背景相同，無水平溢出。人工檢視 390px 原版/候選編輯、繪製、完成、收藏 8張，風格差異主要為綠色選取、圓角；收藏單張卡偏窄，分享與訂製主色競爭。main 4c2b270 的9套觸發 CI 全部 SUCCESS。
- 完成頁：原創小金星標記與650ms一次性進場，未進作品圖/PNG；收藏按鈕鼠尾草，分享次要，訂製原入口及手工提醒不改。依既有 cat-collection-result 成功事件才顯示綠色成功狀態及280ms回饋；失敗/改名不假成功，reduced motion 不播放。無額外依賴、無新儲存。
- 收藏手帳：手機430px以下單欄完整作品卡、44px繼續畫/刪除按鈕、收藏數量、可讀標題。原資料、圖形、刪除確認不變。未加日期/角色圖；不假造 BANBAN 素材。
- 保留第一版所有專項斷言，追加 quota failure/retry、reduced motion、實際成功動效、收藏布局與溢出檢查。第二批仍待 CI 與視覺審查，不合併 main。

## COZY-02b / 04b（第三批）
- 第二批 #47978903724 artifact16130493674：4/4 PASS；另 #47978903563 花色校正 SUCCESS。36 張實際截圖，390px 人工檢視編輯、完成、收藏成功、手帳；畫布尺寸、位置、背景及各工具觸控尺寸與 baseline 完全相同，無水平溢出。畫布不動。
- 根據畫面觀察，工具圖示加粗、選中工具底部細緻陰影；真實色票以局部非互動勾選標記補強選中色（不改 RGB、無圖示覆蓋整色票）。全色票抽屜亦一致；保留鍵盤、aria-pressed、原拖曳/繪圖，無新動畫。
- 顯式 cozy 候選內將既有訂製按鈕移到作品命名之後、收藏分享之前；附下載及人工確認簡短指引。原手工製作提醒及下載 panel 仍在原 orderArea，保留原 aria/focus/下載處理，不新增送單，不重複按鈕。390×844 首屏能否完整顯示 CTA 由 CI 檢查；320 短螢幕允許自然捲動。
- 增加實際色票背景/選中狀態、手機抽屜、CTA DOM 順序/觸控/首屏/焦點、原 JSON 下載與 pair 不變測試；原測試不刪除。新 CI 尚未驗收。PR#21 核對，新增區段未碰觸 share mount；合併前須重查 main 與 draft。未使用 BANBAN 非正式素材。

## COZY-04b 驗收修正 / COZY-05a（第四批）
- 第三批 #47979885754 job147186334417 四尺寸均在新測試的 .c1-finish-order details count===1 停止；實際 production check 包含原本就存在的巢狀「原始筆畫提醒」details（index refreshProductionCheck），故 selector 不正確。此前色票、抽屜、CTA 唯一、390 首屏、展開焦點等 assertions 已跑過，但後續下載/收藏未執行，不算通過。#47979885738 校正 SUCCESS。
- 修正 assertion 為唯一直接子層 details、summary 的手工製作提醒、等待初步分析完成並確認提醒內容；原 JSON/筆畫/收藏/動效驗收不刪除。此為精準檢查而非移除提醒或降低門檻。
- COZY-05a：原 shortcut 文案不硬稱19個實品；顯式候選使用「貓咪花色靈感簿」，空白畫布自由創作與使用花色入口清楚區分。以 data-theme=cozy 限定原模組文案、卡片、標籤與按鈕，不改作品、顏料、照片、翻牌排程、供應可見性、拒絕覆寫及原版文案。原 module 版本 cache bust。未添加未核准 BANBAN 圖像、音效、教學覆蓋或新儲存。
- 新專項測試包含圖鑑 reduced motion、44px、取消覆寫保持 pair、確認套用才變更；其餘 gate 保持。候選未驗收，未合併 main。CAT GALLERY #21 tail mount 鄰近，合併前重新核對。

## COZY-05b（第五批）
- 第四批 #47980373739 job147187950017 4/4 在下載後 pair 與 drawn 比較失敗：log 唯一顯示差異 draftTitle ''→'Cozy QA'，命名 input 本就 syncPair。外層製作提醒 selector 及訂製入口 assertions 已通過；後續未跑，不宣稱 4/4 通過。三套實體校正/資料/雲端 API CI #47980373709/#47980373688/#47980373748 SUCCESS。
- 不略過完整 pair：命名後斷言僅 title 改變；再核對下載前後完整 named snapshot，以及 JSON title/left/right/code；保留所有畫布與覆寫保護。等待套用後實際儲存新作品名，而非只等已在編輯頁的焦點。
- 空白畫布的畫筆狀態利用既有 v42Hint，文字「先挑個顏色，再畫第一筆。」；不加教學 overlay、按鈕、持久偏好或新高度，不攔截繪圖，非空白/其他工具仍原提示。只在 opt-in cozy 生效。新增初始文案 assertion。未取得正式 BANBAN master 資產，不自行生成替代角色。第五批待新 CI。

## COZY-07a｜候選收斂與跨引擎驗收（第六批，僅測試）
- 第五批 7d52f5c #47980949332 artifact16132556344：4/4 PASS；#47980949347 calibration SUCCESS。已實際下載 report.json 及46張 PNG，四尺寸 metrics baseline==cozy（畫布寬高、top、背景、各主工具尺寸、overflow 全等），320/390/844/1280；人工檢視390七張 editor、palette-sheet、finish、order-handoff、saved、collection、inspiration。390 訂製首屏可見；圖鑑是 mock offline 2D 草稿，不能代表正式實品或真機。前兩輪 selector、title 修正已由原完整 assertions 驗證。
- 封存第五批產品 runtime，僅調整 test/workflow/doc。COZY CI matrix Chromium + WebKit，保留四尺寸 baseline/cozy 全部 assertions，新增 theme CSS 只在 cozy route 載入的檢查；每引擎另跑原 tests/mvp-05-browser.mjs 完整自然顏料 journey + 48 筆畫刷/擦 stress（390/1280），只加 CAT_THEME=cozy opt-in route，既有 assertions/預設 CI 路線不改。兩 suite 即使一個失敗也執行另一個且整體失敗；分引擎上傳原圖/報告。
- 未宣稱第六批已通過、真機效能提升或 WebKit 等同 iOS 實機；不合併 main。COZY-06 等 CAT GALLERY #21 整合，正式 BANBAN 素材及 theme UI 切換尚未實作。V23-02c HOLD。

## COZY-07b｜跨引擎測試前置修復
- 第六批 #47981719909 Chromium job147192356360 FAIL：390/1280 已跑至 NPR editor/preview/finish toggle、live normal brush、composed SVG/erase/undo、deterministic render 均 PASS，PNG 比對 ENOENT（缺 chromium-*-order-flat.png）。WebKit job147192356370 查核時仍執行中；未宣稱壓力測試通過。
- 原 MVP workflow 先純色再自然，COZY-07a 漏掉前置純色 journey。本次只修改專項 CI 與測試路由，先 CAT_THEME=cozy CAT_PIGMENT=flat 再 default；兩者皆顯式 release=mvp&theme=cozy，flat 明示 pigment=flat。保留同引擎 PNG 比對 >100 pixels、所有原 gate、自然 48 筆 stress；所有 suite 執行且任一失敗則整體失敗。無 runtime 改動，待 CI。

## COZY-08a｜即時外觀切換（第八批）
- #47982009798 Chromium 147193313728、WebKit 147193313191 均 SUCCESS；四尺寸專項 + 390/1280 純色與自然完整 MVP journey + 48 筆刷/擦壓測通過；PNG 差異 Chromium 3310/3310、WebKit 3518/3463。實驗室模擬非真機。基準 23d18f0，main 4c2b270，PR21/22 open。
- MVP 保留 classic 預設，URL theme=classic/cozy 顯式覆蓋偏好；獨立 mb-cat-ui-theme-v1 僅保存外觀。工作台下方既有草稿區增加兩個 44px 選項，無彈窗，不佔畫布；既有專注/抽屜時隱藏，繪畫、雙指、dialog、inert 或非 editor 禁止切換，CSS 首次按需載入，失敗留原版。history.replaceState 不導航；不呼叫 renderAll/refresh42/syncPair/new42，不動顏料、配件、筆畫、復原、資料庫。完成頁既有節點可逆搬移，圖鑑已載入及未來卡片即時更新文案，不重載照片或排程。
- 原專項 gates 保留，新增雙向切換完整 pair、SVG identity/markup/viewBox、色票/NPR、undo/redo、既有 finish/gallery 位置與標題、已掛載圖鑑文字回復及覆寫保護。首批未驗收，尚待冷啟動 classic→cozy/偏好重開、儲存/載入失敗測試和真機；不合併 main，不動 CAT GALLERY #21。未取得 BANBAN master 素材。

## COZY-08b｜例外保護與冷啟動回歸
- #47986111288 Chromium job147206855403、WebKit job147206854972 均 SUCCESS；#47986111289 實品 catalog、#47986111188 cloud API、#47986111093 calibration SUCCESS。上一批 theme 雙向切換與原完整純色/NPR/stress 已驗收。
- 保留 lazy CSS：首次與初始偏好載入增加8秒超時、失敗清除 link、回復 classic、明確狀態、可重試；載入 listener 在 append 前註冊，清除 timeout/listener，不重新整理。偏好寫入失敗仍可切換，不動作品儲存。既有切換 guard 不變。
- 兩引擎各追加獨立390px可靠性 journey：首次 CSS request abort、重試、重開偏好、顯式 classic override、僅偏好 key quota error、進行中畫筆阻擋、完成後切換與 undo/redo、初始 CSS request abort 後重試、legacy 隔離。比對完整 pair / SVG / viewBox / 收藏，原四尺寸及 MVP gates 不刪除。8秒 timeout 實際逾時分支尚未單獨注入測試；真機及真實照片未驗收。未合併 main。

- 同批靜態複核：legacy 不啟用 bucketCandidate，隔離驗收改用既有 MVP 測試的 legacy boot ready 條件而不是等待不存在的 bucket；仍斷言無 cozy class/控制/樣式。初始 CSS 超時/失敗清除後遲到的 error 不應影響新 link；初始失敗後空白畫布提示也回復 classic。未等待前一提交跑完即修正明確測試缺陷，最新提交才是本輪驗收基準。

## COZY-09｜全站回歸／發布候選凍結
- 636bc096 #47992448048 Chromium job147227680439 / WebKit job147227680749 SUCCESS；#47992448135 calibration SUCCESS。COZY-08b 9項 reliability、四尺寸、原 MVP flat/natural 及 stress 全通過。main 4c2b27072b42605d9bdca661faafda216f14ce2d 未移動；PR22 mergeable=true、draft、head 636bc09625d9a0fc5812ae10b8dee91c19cc3374。PR21 index head/style、footer、末端 share mount，與 Cozy 鄰近且同檔；本次不搬入 gallery、其 root docs 不改，避免平行 append conflict。合併後 #21 必須重新對齊 main 並驗收。
- 僅測試/文件：原 handover-regression.yml 23 reusable workflows / 24 jobs 新增 feature/cozy-craft trigger，所有原 gate 保留；含仍 HOLD 的 V23-02c coat candidate（已知 67/75 FAIL，絕不改成通過或移除該測試）。3套 hosted smoke 不在 aggregate；真機、正式照片及 BANBAN 素材未驗。若 coat 仍 FAIL，另列已知未發布實驗阻礙，不能稱全綠或逕自合併。另在原 COZY CI 加入真實8秒 lazy CSS request stall、timeout fallback、完整快照不變、重試；不改產品 runtime。
- 下一批：讀兩套完整 CI logs/artifacts、比對所有 freeze 路徑、重查 PR21/22/main；確保所有適用 release gate 通過。原版仍為預設，未合併、無正式資料庫/顏料/交易/公開 flag 寫入。根目錄總計畫、交接與 log 待合併時和 GAL 並行文件協調，以本文件為本批精確紀錄。

## COZY-09b｜完整回歸結果與材質 HOLD 診斷
- b5cec6a #47994508161：23/24 jobs SUCCESS，僅 visual-quality-v22 job147234492026 FAIL；#47994508212 Chromium 147234491471、WebKit 147234491030 SUCCESS（含實際8秒逾時、完整 MVP flat/natural、48筆 stress）。已通過 release gate、兩引擎 baseline、效能、資料庫 local-stack、SQL、照片、校正及管理者回歸。
- 原始 artifact16138966435 batch.json/browser.log 已下載核對完整既有 baseline predicate：50/50 technical、25/25 stress、75/75 presentation、15/15 bottom、0 pageerror、releaseEligible=false。V23-02c 75 cases 執行完整、67 PASS/8 FAIL，皆亮度/飽和守門或改善量，core 0 failures；候選 releaseEligible=false。原 workflow 先 throw coat gate，導致 baseline 最後 assertion 未在該次 CI 執行。這不是全綠，不將 artifact 離線核對冒充 job 成功。
- 本批只將既有 frozen baseline assertion 移到渲染步驟末尾，新增獨立命名 strict coat gate step，原兩條 coat assertions 原文保留，always() 確保仍檢查；若基準渲染/報告失敗仍保持整體失敗，若 coat 67/75 仍保持 job 失敗。無 continue-on-error、無調整閾值、無產品 runtime 改動、無解除 HOLD。aggregate 新增該 workflow path trigger，重新驗證明確步驟結果。main 未合併。正式發布是否與暫停中的實驗閘門分開需明確決策；不將失敗標記改為成功。

## COZY-10｜D08 正式分流（owner 已批准）
- ee8f05a #47996126376 23/24 jobs PASS，visual job147239780676 frozen render step SUCCESS、strict HOLD FAIL；Cozy #47996126345 Chromium SUCCESS，WebKit job147239779394 1280 natural sample range=0 coverage=0（tile true）FAIL。前序多次通過但不推定根因，已提交同 SHA job rerun，保留 first-attempt。產品失敗仍阻擋。
- 原 reusable visual workflow 新增 explicit gate=product/strict，預設 strict，既有 main visual push/手動仍 strict。product 仍執行原完整渲染/截圖/報告，並驗證未發布、75 rows、changedRows/金屬core零差；原 strict 75/75 閘門不變，獨立 held-coat-study.yml 同 cozy SHA 執行，保持 FAIL，不計為產品通過。aggregate 24 jobs scope product，Cozy 專項不改。無 runtime 修改、無閾值降低；最新候選 CI 待查，未合併。同步 D08、總計畫、交接、驗收、LOG；PR21 root docs 需後續合併協調。


## COZY-ONLY-01｜唯一顧客外觀（2026-12-08，owner 決策 D09）
正式採用 Cozy Craft 作為 CAT LAB 顧客 MVP 唯一外觀；D09 覆蓋 D08 的 Classic 預設/可選外觀條款，但保留產品與 V23-02c 嚴格 HOLD 分流。基準 aac3830eff06c85787a61f0ea2abd02190e42cda 的產品 #48045927120、Cozy #48045927099、Contract #48045927106（31/31）、DB #48045927291、整合 #48045927315 全 SUCCESS。候選移除外觀選單及偏好讀寫，舊 theme=classic 仍進入 Cozy，CSS 載入失敗保持創作可用並顯示提示；工程 legacy/共用基礎 CSS 不刪。調整 Cozy、MVP、Gallery 投稿測試的外觀假設，保留繪圖/undo/下載/收藏/授權測試。維持 feature/cat-gallery PR21 draft，正式 main/DB/flags 不動；新 SHA 完整 CI 待驗，通過後接 GAL-05b-3。V23-02c/COMMERCE HOLD。


## COZY-ONLY-01-R1｜草稿恢復驗收修正（2026-12-08）
基準 db84fa80447e2b25b2f81bdea7dc972bc9d7dbd7；Gallery integration #48064554274、contract #48064554243、DB #48064554347、original renderer #48064554210、calibration #48064554369、share #48064554230 SUCCESS。Cozy Chromium job147471038445 FAIL，完整 log 指向 tests/cozy-01-browser.mjs:110，reload 後 active canvas drawing=[]，原產品啟動機制將未收藏草稿保存至 mb-cat-v43-previous-draft 並開空白畫布，原測試錯把 reload 等同直接恢復。修正測試檢查完整 archive 左右耳/geometry/palette/title、實際點擊恢復後 pair 全等、收藏不變，補真實 CSS 8s timeout 及 archive guard。不更改 runtime 或草稿政策；新候選 CI 待驗，PR21 draft，main/DB/flags 不動。GAL-05b-3 接合盤查已記錄 PR21 comment 7517665700；待所有產品 gate 通過再改 runtime。V23-02c/COMMERCE HOLD。


## COZY-ONLY-01-R2｜緊湊完成頁首屏修復（2026-12-08）
R1 f44cd1d4ce65c1536a119eaed3bfc384c5ab4474 Cozy #48065239697 2/2 PASS（草稿 archive/恢復/CSS timeout）；產品 #48065239523 23/24，唯一 UIUX-06 job147473462797 FAIL，30/32 cases，320×568 MVP 收藏/分享在首屏外、844×390 MVP 珍珠/收藏/分享在首屏外。Cozy 提前訂製列＋NPR/珍珠堆疊使小視窗控制高度增大；修正只在 compact viewport 將訂製列放到主要操作之後（DOM/鍵盤順序一致），兩欄切換＋兩欄收藏分享、維持44px、保留正常尺寸訂製優先與提示，極小直向完成預覽略縮。原 UIUX-06 gate 不修改；Cozy test 新增 compact 四控首屏與正常尺寸訂製優先。無畫布/顏料/renderer/DB/flags 修改，PR21 draft，新 CI 待驗。GAL-05b-3 仍待全產品 gate；V23-02c/COMMERCE HOLD。

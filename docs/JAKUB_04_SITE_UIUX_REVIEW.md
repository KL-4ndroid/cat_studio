# JAKUB-04｜CAT LAB 全站 UI/UX 審查（來源與歷史畫面階段）
2026-12-08 Asia/Taipei。依 owner 本次指示，V23-02c HOLD；不修改著色器、不取消既有 CI 或自動鎖定材質。基準 main 01bc2d9463d2e059ef4d82eb34a8f8b2df18c967；Vercel production READY 對應同 SHA，deployment dpl_HfB7WqvXDTwpaBxBwvSBc9awgLD6（僅部署狀態）。CAT GALLERY draft PR #21 繼續隔離，不改其 index/studio/根文件。本輪不做產品實作或 DB 寫入。

## 範圍／證據等級
- 正式 index.html 顧客入口即空白創作；繪圖、左右耳、色票/工具、靈感圖鑑、參考照片、預覽、完成、收藏/匯入、分享、手動訂製。studio.html 登入、製作單、色票管理、實體校正、照片管理、發布狀態；另盤點工程花色/配件校正及材質 QA 頁。CAT GALLERY 草稿依 GALLERY_PLAN.md 僅檢查介面規格邊界，不當作已公開站。
- 讀取本專案 cat-lab-ui-quality、better-interface 與七個 domain SKILL.md，使用 evidence-first 原則。未執行 user-invoked interface-review/break/state-machine、未安裝新依賴。
- 對照 6c1885df8670ad0338effdff044d13985de1f659 至基準的 GitHub diff；顧客 index/CSS/modules 與 studio runtime 無差異，工程 visual-quality-v22.html / shader / workflow 有變，故既有顧客/校正截圖可作同程式歷史證據，而非當前正式環境重測。
- CI 原始證據：#47758790751 artifact 16033735477 九尺寸 release（實際檢視 320/390/1280 的 editor/palette/more/finish/handoff/share/preview 代表圖）；#47758790388 artifact 16033098735 Chromium natural/flat 390/1280 PASS；#47758790373 artifact 16033496040 6 項 inspiration PASS（draft、mock、real、pause/reduced motion）；#47758790676 artifact 16033182382 calibration 390/1280/本機照片/客端截圖。#47758790513 studio physical SUCCESS（本輪查詢 run 狀態，未重新讀全部 logs/無截圖 artifact）。#47758790381 COLOR-FINAL SUCCESS，非本次無障礙認證。
- 本機 DNS 無法連正式站或 raw GitHub；未執行新瀏覽器、鍵盤/讀屏走查、200% zoom、真機、正式登入/寫入或完整空白/失敗狀態重測。校正歷史截圖有中文字形缺失，不能推斷真實使用者裝置也缺字。所有問題標示 source／history／hypothesis；不能給全站 Approve。

## Findings（依影響排序）
| ID | 優先 | 領域／證據 | 目前問題 | 建議 |
|---|---|---|---|---|
| J01 | P1 | accessibility；index.html:1405,1424,1694,1992 | show42 隱藏舊 section 並 scrollTo，通用切換沒有移焦到新畫面；完成/返回/收藏路徑需鍵盤驗證 | 新畫面 heading/region tabindex=-1，轉場後聚焦；保留 modal 返回焦點與畫布捲動；不要每筆 render 搶焦點 |
| J02 | P1 | writing/accessibility；index.html:983,1100,1114 | 匯入失敗/儲存失敗 toast 2600ms 後隱藏，匯入失敗無持續的修正提示；草稿另已有長效 status，保留 | 匯入欄/收藏狀態持久 inline error、清楚格式/重試/匯出指引；保留 toast 給成功回饋。驗證無資料遺失與重試 |
| J03 | P1 待證實 | accessibility；index.html:451,1217,1220,1222 | 油漆與畫筆共用 pointer 事件；尚未找到可用鍵盤選擇離散油漆區的等效路徑 | 驗證油漆/預設區可用鍵盤（自由畫筆屬路徑相依，不強行要求逐筆鍵盤模仿）；以不改筆畫或顏料的最小方案處理 |
| J04 | P2 | layout/typography；cat-ui-concept1.css:132-147；release 320x568-mvp-editor.png,390x844-mvp-editor.png,320x568-mvp-more.png | 320 將預覽/完成搬到頂部，11px 文字；390 主操作在底部。工具抽屜同時呈現色票搜尋與更多工具，容易增加辨識負擔；不是已證實裁切 | 保留 44px 與畫布面積；以共同任務順序精簡工具抽屜、短文字，讓預覽/完成位置策略可預期；320/390/橫向逐一比較 |
| J05 | P2 | writing/layout；index.html:2083-2094；390x844-mvp-finish-on.png,390x844-mvp-manual-handoff.png | 完成後收藏/分享/手工提醒/訂製兩檔多層訊息；PNG/JSON 說明重複，需要閱讀較多才能交接 | 以「保存作品 → 詢問訂製」層級，下載兩檔與聯絡指引一個區塊；保留原設計碼、檔案契約、非訂單/非付款聲明；不假造自動發送 |
| J06 | P2 | layout/writing；index.html:1458；cat-inspiration-v1.mjs:51,74；inspiration mobile-drafts.png/real-desktop.png | 直接畫布入口保留；圖鑑說明與兩欄卡片用於找靈感。初訪者未見新手短引導的效果待測；不能宣稱入口缺失 | 不新增強迫 landing 或教學；提供可略過的第一筆提示及看實體/套用花色分明引導，已創作者不重複打擾 |
| J07 | P2 | layout；inspiration-calibration.html:2-3；calibration artifact 390.png 全頁3268px、local-photo-390.png 3121px | 本機校正工具在手機將清單、對照、調色及其他操作長頁堆疊，回看對照成本高；studio 雲端不能直接用此圖下結論 | 先用隔離 fixture 驗證 studio 390/320 的列表→對照→調整→儲存；工作區固定關鍵比較，進階分組；不改版本/CAS/發布 |
| J08 | P2 待驗 | accessibility/writing；studio.html:44,66,89-90；cat-studio-physical-editor-v1.js:20,22 | 全域 notice 在 hidden/顯示間更新，讀屏是否播報與長任務鎖定原因未驗；既有 busy guard/角色保護正確需保留 | 穩定 status 與錯誤回復指引、清楚區分草稿/已儲存待審/已發布，查核首次載入、空資料、409、503、重試 |
| J09 | P3 待驗 | colors/ui；cat-ui-concept1.css:4-5,22,32 | 色系良好；普通控制邊線 #D9CFC2 對 #FFFDF9 只有1.51:1，非所有邊框皆須3:1。是否唯一辨識邊界需渲染查驗 | 不全面改色；只修真正依賴弱邊線的可操作區，保留奶油/暖棕與顏料快照 |
| J10 | P3 | UI 一致性；index.html legacy 疊加 CSS、cat-ui-concept1.css、studio.html:4,28 | 兩套介面 tokens、歷史覆寫較多；維護風險而非顧客缺陷 | 共用語意 tokens/按鈕狀態的最小整理，分頁回歸；不大規模重寫 index 或引入框架 |
| J11 | P3 待驗 | motion；cat-inspiration-v1.mjs:54,59-60,76-79；cat-inspiration-v1.css:14,26 | 圖鑑已有 offscreen/pause/reduced-motion；0.72s 翻牌屬低頻內容，無證據不改 | 保留；僅針對真正高頻互動檢查 transition:all 及 reduced motion，不動畫化筆畫 |

## 七領域覆蓋與正面證據
accessibility：原生 controls、色票 aria-label/aria-pressed (index:1174-1182)、44px 與 focus-visible (CSS:22,30-32)；完整讀屏/鍵盤未驗。
layout：320/390/1280 歷史實圖及九尺寸 CI，不能替代本輪 200% zoom/真機；studio 雲端缺實圖。
writing：本機收藏/未付款/未發布提示與破壞性確認已有；J02/J05。
typography：作品名稱與 studio 登入 inputs 16px (CSS:227, studio:4)，320 toolbar 11px 需實際可讀性驗證；不全面改字型。
colors：根據宣告的 sRGB 色值計算 WCAG 比值（非渲染量測）：ink/panel 9.05、muted/panel 5.78、muted/paper 5.31、white/primary 5.82、focus/panel 7.29、fallback text/bg 5.88；line/panel 1.51。不得宣稱全站 contrast PASS。
UI：保留 Concept 1 暖棕與低飽和；控制與卡片層級、44px、畫布為主。
motion：圖鑑可暫停、offscreen 停止、reduced-motion 實際歷史 6/6；不恢復 3D 或新增大量動畫。

## JAKUB-05～07 候選順序
05A：UI 狀態/焦點/錯誤/鍵盤驗證 J01–03；先隔離重現再修改。
05B：手機工作台 J04；固定畫布、筆畫速度、44px、左右耳/自然紋理/珍珠，320x568、390x844、844x390。
05C：完成、收藏、手動訂製、圖鑑 J05–06；無 POST、保持 PNG/JSON 格式及資料契約。
05D：後台 J07–08；只用 mock/隔離角色、照片/色票版本；不寫 production。CAT GALLERY 合併後再整合介面審查，不改 draft PR。
06：每批小差異實作、檢查最新 main/PR、完整既有 test gates 加專項 Playwright；讀屏/真機與模擬分開。07：依 ACCEPTANCE.md 24 jobs 及原 NPR/顏料/筆跡/作品下載鎖定門檻，部署核對及真機；不以本報告取代發布批准。
結論：來源與歷史畫面階段完成；全站實際即時操作、後台各角色、錯誤狀態及無障礙仍未驗。暫不改動介面，待 owner 推進下一批。V23-02c HOLD。

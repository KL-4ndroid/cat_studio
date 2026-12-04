# UIUX-12a/b｜維護性與發布安全
2026-12-04｜基準 63fc06388b48a2b4d88f6e5848a902061373b60c
稽核 index.html 263990 JS/HTML字元、1843行，候選CSS39833字元。多輪覆寫及DOM搬移有初始化風險（05b已修復並有guard）；現有顧客、畫布、收藏、色票、草稿、API與3D已有測試，不整體拆檔或重寫。顧客樣式 opt-in 不改，管理/工作室流程不改。三個保留renderer均實際export setPose、setLinked、setActive，因此不為假設的缺陷修改renderer。
本批最小runtime修改：同一previewChoice讀取與明確允許清單；公開2D（無參數/空/未知）不再同時有V24/visual flag，明確四個工程模式仍保持；3D預覽與作品卡皆經同一受public guard的載入入口，保留physical-v19作品卡原legacy fallback；珍珠開關DOM初始化與更新共用狀態函式，維持role/aria/文字。沒有改CSS、模型、珍珠、顏料、資料格式、API、DB及3D。公開3D停止是展示策略不是鑑權，明確工程參數仍可用。
release gate 20→22：10種路由組合實際載入/模式控制及不提前載入3D；公開2D四次預覽/完成/返回循環，唯一ID、開關單次效果、雙耳珍珠、資料與WebGL保持；其餘測試門檻不變。新增測試僅localhost隔離，不實際送件。新CI尚未完成，不能稱最終發布。12c依結果整理新版發布清單，重新觸發完整視覺回歸；若不需再重構則結案。06b：使用者確認後才切換預設，實機iOS/Android、QDM若適用仍須驗證；V25+暫緩。

## 12c 發布準備
基準 33751b3757743b12a36dee20376b185b49d29217。Vercel production READY 且SHA一致；查核時V1.9 run 47357498087 SUCCESS，其餘候選/發布/效能/V2.3 run仍進行中，不提前判定12a/b完成。本批只新增發布清單與visual workflow觸發路徑、文件，runtime與自動化測試內容保持一致。新完整視覺驗收使用現有75/75/15門檻；待所有證據完成才結案。具體真機驗收與回退見 UIUX_12_RELEASE_CHECKLIST.md。

## 12c 結案 / RC1
33751b3757743b12a36dee20376b185b49d29217 五套CI SUCCESS：47357498336 22/22、47357498275 9/9、47357498087、47357498123、47357498286。2e375e128b5287bf19262df87288789f0ec3333d 僅文件/visual workflow觸發修改，完整visual 47358023775 SUCCESS，50/50實例、25/25 stress、75/75 presentation、15/15 bottom，maxNoseDelta=1（相對測試參照）。Vercel production READY 且對應2e375e128b5287bf19262df87288789f0ec3333d，deployment dpl_EHP2uWMfJquo1WjjzgtYqjnep5ch。RC1技術候選凍結，詳見 UIUX_12_RC1_FREEZE.md。非正式預設切換；真機、QDM適用性及使用者確認仍待。
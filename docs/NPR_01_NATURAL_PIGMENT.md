# NPR-01｜自然顏料渲染候選 2026-12-06
基準 79343227297a86acdc2ca2c6c263d26f7bc9de1d。使用者要求顧客零新增操作，選色/畫筆/油漆/資料格式不變。新增只在 /?release=mvp&pigment=natural 生效的 2D 顯示候選；不更改正式預設。色值與大小分級決定可重現的柔和雙徑向色差 SVG pattern；細筆與極小區域維持純色，未上色底材維持原色，顏料區域仍使用原有向量遮罩與擦除；金鼻/珍珠/高光/3D texture 保留。無DB、API、色票、顧客作品、3D/assets變更。此為初始視覺近似，不是量測校色或保證實品一致。
新增既有 Chromium/WebKit 390/1280 MVP旅程之候選重跑，保留原旅程；檢查實際SVG raster亮暗範圍、細筆及金鼻、既有資料/油漆/復原/收藏/PNG/JSON。待CI實際結果與人工視覺、即時畫筆效能驗收，通過才開預設。關閉候選可去除 pigment=natural。後續色號級校正/後台設定不屬本次。

首輪 CI 47583822764 原 renderer snapshot 保護檢查失敗。修正採完全保留三段凍結來源（含 CAT6、paintCat、drawingMarkup、geometry），以獨立 paintCatDisplay 包裝器只處理原 SVG 顏料 fill/stroke；原 legacy/3D 路徑直接返回原 markup。遇到非預期 SVG 形狀或筆數時回退純色，不降低既有測試門檻。待重跑 CI。

## NPR-01 第二批｜組合畫布與擦除驗收
9848b97：跨引擎 47583969199 SUCCESS（兩引擎各純色與自然版390/1280），校正 47583969159 SUCCESS（10/10及原瀏覽器），正式部署純色 smoke 47583969202 SUCCESS（index SHA256吻合），release 47583969259 SUCCESS。候選實際畫面尚未人工審閱。此次移除重複生成 drawingMarkup（直接讀取既有 SVG drawing defs/markup，保留原保護片段），降低大型筆畫負擔；既有自然版測試額外 raster 完整組合SVG對照純色、差異像素/上限/alpha/外圍、實際橡皮擦與復原重做後完全相同SVG及作品資料，輸出自然/純色PNG證據，原既有流程不降低。待CI，未切預設。未經真機或正式NPR路由驗收，不宣稱自然渲染已正式驗收。

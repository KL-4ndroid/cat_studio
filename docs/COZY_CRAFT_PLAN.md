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

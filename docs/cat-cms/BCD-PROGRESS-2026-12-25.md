# CAT-CMS B/C/D 本地完成（2026-12-25）
- B 商業規則：commerce 欄位（450/880/免運/7-ELEVEN/3–7天/條款版本）進 CMS payload，整數驗證、quote 伺服器計價候選、訂單快照不可變、過期報價偵測、改價需原因+二次確認。PAY 旗標/金鑰未動，PAY-05/06 NO-GO 不變。
- C 顏料媒體：palette entries（id/名稱/顯示色/排序/啟停，停用不刪、歷史可解析）、media 引用欄位、上傳 magic-byte 驗證（禁 SVG/HTML）、草稿私有、藝廊精選需公開資格。
- D 訂單工具：owner-only 搜尋/篩選、個資遮罩、CSV 防公式注入+欄位/數量限制、製作清單唯讀，不改狀態機/製作放行。
- Studio 本地面板新增商業規則/顏料媒體欄位；SQL 候選 cms-bcd-candidate.sql 未套用任何資料庫。
- 驗證：node tests/cat-cms.test.mjs PASS（含 BCD）。
- NOT_RUN：本地 Supabase 套用 BCD SQL、瀏覽器/手機實看、正式上線（未授權）。

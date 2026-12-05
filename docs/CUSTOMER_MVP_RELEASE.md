# CAT LAB Customer MVP 1.0｜優先顧客公開版
2026-12-05；基準 5956bbb79e56c2c7fafe5cb850862d0fa8632512。上一輪 4d.2 SQL #47496548840、disposable Supabase #47496548902 SUCCESS、Vercel dpl_9y5YZt1L9KmZAXaYqM25oibfT4RT READY。使用者要求優先推出顧客完整可操作版本，先不要求雲端送單。
## MVP 明確範圍
- 公開同源入口 /?release=mvp：Concept1、CAT6 2D、左右耳、色票、畫筆、油漆、橡皮擦、進階色塊、復原重做、縮放、19款照片/近似2D花色與套用確認、參考照片取色、珍珠外觀開關、完成、收藏、恢復、PNG分享/訂製圖、V4 JSON匯出入。使用現有資料契約，非全新重寫。
- 手動訂製：下載 PNG 與 JSON，再由顧客透過既有聯絡方式交給品牌。MVP不掛載送單控制、不註冊送單handler，不會因MVP操作發出訂單POST；既有公共API及舊路由不改。只讀 palette/presets/rules 保留，失敗可用參考色，實際顏料由工作室確認。
- 保留既有無參數/legacy及工程路由；MVP顧客路由固定2D，即使附加preview參數也不會開3D。保留所有顧客資料、原照、鹿頭Logo、既有工作室後台、DB與旗標。未要求用戶提供UUID。
## 凍結與驗收
原 gate 19123940cfd0f1af6f564e074ba5d4cbb79186dd 對 renderer/assets 仍原樣鎖定；API/SQL自該基準只變更 api/studio.js（13新增1刪除，physical dispatch/錯誤映射/versionById精確驗證）、physical pre/postflight及v140/v141/v142五份SQL，已讀取差異及相應隔離CI證據。重新凍結於 5956bbb79e56c2c7fafe5cb850862d0fa8632512，新增 backend modules、package/lock 檢查，仍要求舊基準到新基準精確檔案清單。此次不修改後端，不降低22案例；增加MVP網址組合及完整顧客bucket/下載/收藏回歸。實機iOS/Android及QDM如適用仍未通過，不宣稱正式驗收完成。MVP URL在驗收前為可測試候選。無參數切換不是本批必要條件。

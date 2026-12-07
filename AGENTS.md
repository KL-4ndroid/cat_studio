# CAT STUDIO / CAT LAB — 永久開發規範
2026-12-07 | HANDOVER-01 | Rev.1
每次接手先讀本檔、PROJECT_PLAN.md、HANDOVER.md、DECISIONS.md、ACCEPTANCE.md、SYSTEM_ARCHITECTURE.md、COMMERCE_PLAN.md、GALLERY_PLAN.md、DEVELOPMENT_LOG.md。以 GitHub 遠端實際 SHA、PR、Actions 完整日誌、資料庫唯讀查核為準，不以聊天或舊文件宣稱完成。既有詳細規格保留，歷史決策若與 DECISIONS.md 衝突，以最新明示批准為準。
- 每批確認 main 與工作分支/並行變更；最小差異、隔離測試分支，完整回歸通過後才合併。禁止 force push、重置 main、降低斷言或跳過失敗測試。
- 鎖定已批准 NPR 自然紋理、透明度、比例、顏色與效能；保留自然/純色開關、2D、珍珠開關、空白創作、左右耳、收藏及下載；顧客端不恢復 3D，不加入 AI 自動辨識。
- 不覆寫/刪除顧客作品、色票快照、校正版本、原照。展示色與製作顏料分離；色票與正式展示發布須 owner 明確操作。審核不等於發布。
- 正式 DB、金流、交易、雲端旗標、QDM webhook 設定及真實訂單不得擅自寫入/啟用。禁止真實測試訂單；只在隔離環境測試，migration 生產安裝另需批准、備份與回退計畫。不得將任何憑證/個資放入 repo、前端、CI 日誌。
- GitHub CI 優先；Vercel preview 額度/部署失敗不阻塞程式開發，但不得宣稱部署或正式交易已驗收。實機與模擬分別記錄。
- 每批更新 PROJECT_PLAN / HANDOVER / DEVELOPMENT_LOG；變更決策、架構、驗收或交易契約時同步維護對應檔案。以實際結果記錄 commit、PR、CI run/job ID、未通過/未執行、下一批及人工事項。完成即核對遠端；不虛構測試或背景工作。

- CAT GALLERY 依 GALLERY_PLAN.md 獨立開發；公開預設否、免購買免會員、故事選填、owner 審核/發布、可撤回與獨立照片授權。禁止公開內部訂單或管理憑證；正式 gallery flags/migration 須另獲批准。

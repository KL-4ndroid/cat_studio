# CAT STUDIO / CAT LAB — 永久開發總計畫 Rev.1
2026-12-07；實際遠端基準 1631baed0a32f1b5cf489ec17797f01e63dd59f5。本檔統一現行任務順序，既有詳細路線不重寫。
| 階段 | 狀態 | 詳細依據 |
|---|---|---|
| V5.0–5.4 雲端、規則、製作工作、範本 | 既有基礎；不得等同正式交易 | [原路線](ROADMAP_V52_V58.md) |
| V5.5 / V2.x 視覺、3D | 工程/歷史路徑保留；顧客 3D 暫緩 | [原商業路線](docs/ROADMAP_V25_V29_COMMERCE.md) |
| NPR-FINAL | 已合併，使用者已批准視覺與效能；鎖定 | [NPR](docs/NPR_01_NATURAL_PIGMENT.md) |
| RELEASE-FINAL / UX-FINAL | MVP 顧客端手動訂製已整合；真機驗收證據待補 | [MVP](docs/CUSTOMER_MVP_RELEASE.md)、[UIUX](docs/ROADMAP_UIUX_2_COMPLETION.md) |
| PHOTO-06 | v152 已安裝；獨立 DB 測試與展示照 CI 通過 | [雲端規格](docs/UIUX_14E_PHYSICAL_CLOUD.md) |
| COLOR-FINAL | PR #19 已合併；COLOR CI 通過；main 另有 1 套失敗 | [HANDOVER](HANDOVER.md) |
| HANDOVER-01 | 文件候選與實際證據；完整驗收未結案 | [驗收](ACCEPTANCE.md) |
| HANDOVER-02 / CI-RECOVERY | 優先處理後台完整 owner 旅程逾時、補齊全套回歸；不得略過 | [HANDOVER](HANDOVER.md) |
| V5.7 COMMERCE | 規劃中，未啟用 | [COMMERCE_PLAN](COMMERCE_PLAN.md) |
| STUDIO PRODUCTION / V5.6 深化與 V5.8 | 後續；依既有規則與工作單延伸，不自動改既有歷史 | [原路線](ROADMAP_V52_V58.md) |
順序：完成交接與失敗回歸診斷 → COM-01 資料契約與隔離測試 → COM-02 快照與冪等 → COM-03 QDM 對帳能力 → COM-04 製作單與查詢 → COM-05 完整隔離驗收 → COM-06 人工批准正式上線 → STUDIO PRODUCTION。未確認的 QDM 能力採人工對帳 fallback；保留 MVP 下載。

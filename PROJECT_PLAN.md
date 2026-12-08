# CAT STUDIO / CAT LAB — 永久開發總計畫 Rev.6
2026-12-07；規劃輸入 main f4603092e153022f1befbe25d2c5f303ed983d3d。本檔統一現行任務順序，既有詳細路線不重寫。
| 階段 | 狀態 | 詳細依據 |
|---|---|---|
| V5.0–5.4 雲端、規則、製作工作、範本 | 既有基礎；不得等同正式交易 | [原路線](ROADMAP_V52_V58.md) |
| V5.5 / V2.x 視覺、3D | 工程/歷史路徑保留；顧客 3D 暫緩 | [原商業路線](docs/ROADMAP_V25_V29_COMMERCE.md) |
| NPR-FINAL | 已合併，使用者已批准視覺與效能；鎖定 | [NPR](docs/NPR_01_NATURAL_PIGMENT.md) |
| RELEASE-FINAL / UX-FINAL | MVP 顧客端手動訂製已整合；真機驗收證據待補 | [MVP](docs/CUSTOMER_MVP_RELEASE.md)、[UIUX](docs/ROADMAP_UIUX_2_COMPLETION.md) |
| PHOTO-06 | v152 已安裝；獨立 DB 測試與展示照 CI 通過 | [雲端規格](docs/UIUX_14E_PHYSICAL_CLOUD.md) |
| COLOR-FINAL | PR #19 已合併；COLOR CI 通過；main 首次 6/7、同 SHA 重跑後 7/7 | [HANDOVER](HANDOVER.md) |
| HANDOVER-01 | 八份永久文件已提交、內容及連結核對通過；完整隔離 CI 已通過 | [驗收](ACCEPTANCE.md) |
| HANDOVER-02 / CI-RECOVERY | schema parity 154/154；登入導覽競態、歷史路由、隔離 DB 修復完整驗收 24/24 PASS；PR #20 已合併，main 合併後 23/23 workflows PASS | [HANDOVER](HANDOVER.md) |
| CAT GALLERY | GAL-00 已立項／規劃，GAL-01 待執行；獨立免購買作品藝廊 | [GALLERY_PLAN](GALLERY_PLAN.md) |
| V5.7 COMMERCE | HOLD，未啟用 | [COMMERCE_PLAN](COMMERCE_PLAN.md) |
| STUDIO PRODUCTION / V5.6 深化與 V5.8 | 後續；依既有規則與工作單延伸，不自動改既有歷史 | [原路線](ROADMAP_V52_V58.md) |
現行順序（使用者 2026-12-07 批准）：GAL-00 → GAL-01～08；其他未完成項目（V5.7、V5.6、STUDIO PRODUCTION、C07 深化、V5.8、V2.9 營運分析等）全部 HOLD，舊交易順序保留於 COMMERCE_PLAN.md，不自動恢復。GAL 自身安全與發布驗收仍須完成；MVP 下載保留。

PRE-COMMERCE：main CI 全綠、0 open PR、19/19 歷史分支無獨有 commit；實際刪除待有 DELETE refs 的授權介面。清理完成前不啟動 COM-01。參見 HANDOVER.md。

GAL-00 純文件；不啟動正式 DB/公開功能。歷史分支清理尚未完成，不影響規劃，不假稱已清理。

## 2026-12-08｜COZY-10（D08）
Cozy Craft UI/UX 候選已完成主要功能；COZY-09 既有產品23 jobs與 frozen visual step通過，V23-02c strict 67/75 FAIL/HOLD。使用者批准分流：COZY-10 產品隔離24 jobs及Cozy雙引擎 → 合併 PR22（原版預設）→ CAT GALLERY #21 對齊及 COZY-06；V23-02c/COMMERCE 保持 HOLD。最新產品 WebKit NPR 取樣失敗仍待同 SHA 重跑及新候選完整驗收，不預先合併。詳 [COZY 計畫](docs/COZY_CRAFT_PLAN.md)；真機/hosted/正式照片獨立未驗。

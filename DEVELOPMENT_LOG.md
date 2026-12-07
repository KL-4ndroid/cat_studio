# 開發日誌（append-only）
## LOG-0001 | 2026-12-07 | HANDOVER-01
輸入：main 1631baed0a32f1b5cf489ec17797f01e63dd59f5、PR #19 merged、tree 3a8bdc257d42fb2977f6c922781fbe77e8e4551c。
實際查核：7 套 push run / 完整 job logs 6 成功 1 失敗（見 HANDOVER）；失敗為 owner 19-card browser timeout，已要求 rerun，未確認結果。20/17 migration ledger 均 v152，兩環境 20 studio_* 表 RLS，private bucket；唯讀。
新增根目錄長期文件 8 份；既有 ROADMAP、UIUX、NPR、MVP、雲端 SQL 規格保持原樣並作為詳細來源；QDM 官方公開規格查核已完成第一輪，尚無商店授權驗證。未改 runtime、顏料、SQL、旗標、作品、照片、部署設定。文件 PR 需審查；全綠以前不得合併。下一批 CI-RECOVERY，再 COM-01；正式交易仍 HOLD。

### LOG-0001 補充驗收
同 SHA workflow 47736860107 attempt 2 / job 146368169881 SUCCESS，完整 owner 19-card、boundary/session/correspondence PASS。合併後觸發的 7/7 全綠；未改 runtime 或斷言。首次逾時根因未確認。文件 commit 33c907615b55423aea0ec3688c6af567dca1e321 / Draft PR #20，遠端比較 8 Markdown 新增、0 刪除，八份內容及相對連結核對無缺失；docs-only paths 未觸發 CI。其他未觸發全站回歸、實機及 schema parity 不宣稱通過。下一批 HANDOVER-02/COM-01 前置。

## LOG-0002 | 2026-12-07 | HANDOVER-02 候選
正式/preview 154 項 metadata fingerprint 全同；未讀寫業務資料。發現 global busy guard 會吞掉初始登入導覽點擊，候選同步鎖住 nav、finally 解鎖，新增 deferred orders fixture 確認；原斷言/逾時未改。23 套隔離 workflow 加 workflow_call；新 aggregate 同 SHA 啟動全站回歸，原 jobs 未改。三套 hosted smoke 獨立，不在本輪假稱已驗。CI 結果須下輪讀完整 logs，通過前 PR #20 不合併。無 migration、顧客 runtime、素材、顏料或交易設定變更。

# 開發日誌（append-only）
## LOG-0001 | 2026-12-07 | HANDOVER-01
輸入：main 1631baed0a32f1b5cf489ec17797f01e63dd59f5、PR #19 merged、tree 3a8bdc257d42fb2977f6c922781fbe77e8e4551c。
實際查核：7 套 push run / 完整 job logs 6 成功 1 失敗（見 HANDOVER）；失敗為 owner 19-card browser timeout，已要求 rerun，未確認結果。20/17 migration ledger 均 v152，兩環境 20 studio_* 表 RLS，private bucket；唯讀。
新增根目錄長期文件 8 份；既有 ROADMAP、UIUX、NPR、MVP、雲端 SQL 規格保持原樣並作為詳細來源；QDM 官方公開規格查核已完成第一輪，尚無商店授權驗證。未改 runtime、顏料、SQL、旗標、作品、照片、部署設定。文件 PR 需審查；全綠以前不得合併。下一批 CI-RECOVERY，再 COM-01；正式交易仍 HOLD。

### LOG-0001 補充驗收
同 SHA workflow 47736860107 attempt 2 / job 146368169881 SUCCESS，完整 owner 19-card、boundary/session/correspondence PASS。合併後觸發的 7/7 全綠；未改 runtime 或斷言。首次逾時根因未確認。文件 commit 33c907615b55423aea0ec3688c6af567dca1e321 / Draft PR #20，遠端比較 8 Markdown 新增、0 刪除，八份內容及相對連結核對無缺失；docs-only paths 未觸發 CI。其他未觸發全站回歸、實機及 schema parity 不宣稱通過。下一批 HANDOVER-02/COM-01 前置。

## LOG-0002 | 2026-12-07 | HANDOVER-02 候選
正式/preview 154 項 metadata fingerprint 全同；未讀寫業務資料。發現 global busy guard 會吞掉初始登入導覽點擊，候選同步鎖住 nav、finally 解鎖，新增 deferred orders fixture 確認；原斷言/逾時未改。23 套隔離 workflow 加 workflow_call；新 aggregate 同 SHA 啟動全站回歸，原 jobs 未改。三套 hosted smoke 獨立，不在本輪假稱已驗。CI 結果須下輪讀完整 logs，通過前 PR #20 不合併。無 migration、顧客 runtime、素材、顏料或交易設定變更。

## LOG-0003 | 2026-12-07 | HANDOVER-FINAL recovery
基準 96eae7ed74c5dddb09a5c98e6cc2f35546592b0e，aggregate 47746371227 完成22/24；24份完整 logs 已讀，登入競態新測試 PASS。失敗 job 146388989596（9個歷史 UIUX-01 journey 點擊隱藏3D）與 146388989974（local stack 尚未啟動）。改 fixture 至明確 legacy engineering route，增加非 MVP gate，不降低原有3D/硬體/作品斷言；local CLI pin 不改，僅 startup 兩次上限與無密鑰診斷，失敗仍阻擋。更新完整 gate 觸發；尚待新 SHA 完整回歸。無正式寫入、顧客 runtime/顏料或 SQL 變更。下一批核對全部 CI，通過才 merge PR #20。

## LOG-0004 | 2026-12-07 | HANDOVER-FINAL-02
候選 a7582bcf9f901ba63654fcd2165daa2cd870d257，完整隔離 CI #47750974304 attempt 1：24/24 success，0 fail/skip；24份完整 job logs 已取回核對。UIUX-01 146403475395 9/9；UIUX-02 146403475299 9/9；disposable Supabase 146403475408 首次啟動即成功，完整 Auth/REST/Storage、原始檔、19作品、歷史、CAS、palette 與 PHOTO-06/CAL-PHOTO PASS；STUDIO 146403475401 延遲登入導航及 19 cards PASS；MVP Chromium 146403475292 / WebKit 146403475162 自然/純色、48 strokes、下載、行動觸控模擬 PASS；release gate 146403475378 PASS；performance 146403475465 12 samples PASS；COLOR 146403475329 17 unit + 6 browser PASS；visual V2.2 146403474898 50+25 technical rows、75 presentation PASS；SQL 146403475435、API 146403475720 35 unit PASS。初次 local startup 精確原因未知；新重試分支本輪未觸發，不宣稱已驗其故障路徑。三套 hosted smoke、正式部署 SHA、實機與人工材質審查尚未驗；歷史 3D technical pass 不表示公開 3D 上線。
封存四份 Markdown，保持已驗收所有程式與測試不變；PR #20 待遠端合併核對。下一批 COM-01，無正式交易啟用。

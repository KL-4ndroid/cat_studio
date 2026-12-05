# V1.4a.1 — 雲端作品資料庫候選
基準 bd6e2ca85f843ac6ca729fb8e70d3128f473c646，V1.3c.2b CI 47458147407 SUCCESS。正式 Cat-studio 讀取核對：10 張 studio_* 表 RLS 已啟用，1 個有效 owner、1 個現行色票版本；preview 專案 INACTIVE。正式 DB 未寫入。官方 changelog.md 本輪無法讀取；已透過 Supabase 官方 search_docs 核對 Data API grants/RLS。依照現有 supabase/studio_v*.sql 檔案慣例建立候選安裝 SQL，尚非已登錄 migration。
- studio_physical_works: UUID、顯示編號、原始/標準照片 SHA、尺寸、容量及固定私有 object key；legacy 01–19 保留舊素材參照，新增 >=20；目前不 seed，不寫入任何真實照片。
- studio_physical_revisions: immutable、每款 50 版、父版本、現有 palette UUID、照片 SHA、校正 JSON、request id/hash、作者與時間。
- studio_physical_reviews: owner 最新版人工審核；不等於公開發布。沒有公開指標、沒有顧客 API 或任何發布路由。
- active owner/staff 才可讀，anon/非成員/停用成員拒絕。直接前端寫入拒絕。server service role 才可操作 RPC，RPC 再核對 actor membership。禁止直接 update/delete 歷史及 review；service role 仍為可信任伺服器邊界，不宣稱可防止 service credential 失陷。審核 owner only。
- storage studio-physical-private private bucket，限制 12MiB MIME；restrictive policy 阻斷 anon/authenticated 直接讀寫，即使已有廣泛 permissive policy。後續 API 必須驗證會員後才發短效 signed URL，實際 bytes/hash/尺寸及 normalized 2MB 上限需伺服器檢查；此輪未提供上傳 endpoint。
- append RPC 鎖定每作 UUID、expected revision、request idempotency、photo SHA/parent FK；JSON schema 深度驗證與 canonical request hash 由後續 API 負責，SQL 僅做基本形態/容量防護。保留本機備份格式；舊色票映射及實際資料遷移留 V1.4c。
- GitHub CI 使用獨立 PostgreSQL 17 fixture（auth/storage/role 模擬），套現有 studio_v50 + 新 SQL；測試 RLS、storage deny、staff/owner/停用、禁止直接修改、CAS、重送。不是 Supabase 真實 Storage HTTP 或 JWT end-to-end 驗收。需另在可用測試 Supabase 完成 migration、advisors、實際 REST/Storage 權限測試後才安裝 production。

## V1.4a.2a｜雲端 API 第一批與 UI/UX 2.1 路線圖
基準 c3c047ad0b4b13ef194372742832fe0f80e71921；SQL CI 47458550792 SUCCESS。新增 /api/studio?action=physical-list/work/revision/append/review，沿用 staff() / Auth / active member + user token RLS read，server-only RPC write、owner review。STUDIO_PHYSICAL_ENABLED=1 才可用，未設環境變數則503，正式 Supabase 未安裝。append 驗證原照 hash、以 server immutable palette/geometry 及共用 catalog 驗證/重建 rows、production state，canonical request hash、CAS、忽略 caller approval/actor。無上傳、簽署URL、作品新增、刪除或發布端點；下一批設計 Storage 安全傳輸與 metadata commit（Vercel request size需另核對）。隔離 API mock 測試，不宣稱實際 Auth/REST/Storage 已驗收。因 backend 增加功能，歷史 UIUX-06 frozen diff gate 必須在 UIUX 2.1 重新安全審查基準，不本輪改動 gate。正式 UI/UX 2.1 計畫已寫入 docs/ROADMAP_UIUX_2_1.md。changelog.md 無法讀取；前輪官方 RLS 文件仍作參考。CI 待確認。

## V1.4a.2b.1｜照片上傳預約與私有暫存
基準 01627d058339dec583402eb7afdd930acae421a8，API 47461967728 與校正 47461967686 均 SUCCESS。Vercel 一般 request 4.5MB（20MiB public beta 需額外設定，未啟用）；採 Storage 直傳，原檔12MiB與標準PNG2MB metadata。新增 studio_physical_uploads + service-only reserve RPC（候選 SQL 尚未安裝）：active member 重查、24h預約、每人20筆/24h、同 request id/actor/metadata 冪等、跨 hash/現有作品/活躍預約重複拒絕。雙旗標 STUDIO_PHYSICAL_ENABLED 及 STUDIO_PHYSICAL_UPLOAD_ENABLED（維持關閉）；僅對 staging/<server UUID>/original 與 normalized.png 簽發 no-upsert 2h upload URL，禁止任意路徑/外部網址；預約到期前2h5m停止發新token。API mock/PG隔離測試。實際上傳尚未驗收，metadata未代表已驗證照片，不建立正式作品；下一批實作 server byte hash/MIME/完整解碼、尺寸檢查、固定終態路徑不可覆寫、CAS/編號原子提交與孤兒暫存清理，再做真實 Storage 測試；尚未啟用，不改正式DB或UI。Supabase changelog.md仍不可讀，已核對官方 signed upload/standard upload/resumable docs。原始照片>6MB或弱網後續評估TUS，不聲稱斷點續傳已完成。

V1.4a.2b.1 SQL run 47462599329 failed due to JS string replacement interpreting SQL dollar quotes and regex end anchors. Restored exact PostgreSQL delimiters and hash constraints (no test relaxation), re-run required. API run 47462599340 SUCCESS. Production DB untouched.

# V1.4a.1 — 雲端作品資料庫候選
基準 bd6e2ca85f843ac6ca729fb8e70d3128f473c646，V1.3c.2b CI 47458147407 SUCCESS。正式 Cat-studio 讀取核對：10 張 studio_* 表 RLS 已啟用，1 個有效 owner、1 個現行色票版本；preview 專案 INACTIVE。正式 DB 未寫入。官方 changelog.md 本輪無法讀取；已透過 Supabase 官方 search_docs 核對 Data API grants/RLS。依照現有 supabase/studio_v*.sql 檔案慣例建立候選安裝 SQL，尚非已登錄 migration。
- studio_physical_works: UUID、顯示編號、原始/標準照片 SHA、尺寸、容量及固定私有 object key；legacy 01–19 保留舊素材參照，新增 >=20；目前不 seed，不寫入任何真實照片。
- studio_physical_revisions: immutable、每款 50 版、父版本、現有 palette UUID、照片 SHA、校正 JSON、request id/hash、作者與時間。
- studio_physical_reviews: owner 最新版人工審核；不等於公開發布。沒有公開指標、沒有顧客 API 或任何發布路由。
- active owner/staff 才可讀，anon/非成員/停用成員拒絕。直接前端寫入拒絕。server service role 才可操作 RPC，RPC 再核對 actor membership。禁止直接 update/delete 歷史及 review；service role 仍為可信任伺服器邊界，不宣稱可防止 service credential 失陷。審核 owner only。
- storage studio-physical-private private bucket，限制 12MiB MIME；restrictive policy 阻斷 anon/authenticated 直接讀寫，即使已有廣泛 permissive policy。後續 API 必須驗證會員後才發短效 signed URL，實際 bytes/hash/尺寸及 normalized 2MB 上限需伺服器檢查；此輪未提供上傳 endpoint。
- append RPC 鎖定每作 UUID、expected revision、request idempotency、photo SHA/parent FK；JSON schema 深度驗證與 canonical request hash 由後續 API 負責，SQL 僅做基本形態/容量防護。保留本機備份格式；舊色票映射及實際資料遷移留 V1.4c。
- GitHub CI 使用獨立 PostgreSQL 17 fixture（auth/storage/role 模擬），套現有 studio_v50 + 新 SQL；測試 RLS、storage deny、staff/owner/停用、禁止直接修改、CAS、重送。不是 Supabase 真實 Storage HTTP 或 JWT end-to-end 驗收。需另在可用測試 Supabase 完成 migration、advisors、實際 REST/Storage 權限測試後才安裝 production。

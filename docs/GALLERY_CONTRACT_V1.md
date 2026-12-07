# GAL-01｜核心資料契約 v1（候選）
基準 ad22108dd1c3a3153c60d4440e6254d4ba20efdf。本批純函式與測試，不接 API/DB/顧客 UI。以 GALLERY_PLAN.md 為上位計畫。
## 鎖定的契約
- V4 僅接 designPayload() 八欄（format/version/revision/same/left/right/geometry/palette），不接 fullDesign() 附加 code/productionColors/specification/exportedAt/title；作品名獨立。palette 1–100，保留歷史/停用色與原 HEX/選填 code，並非官方製作色權威。state 原欄位、optional name (80 UTF-16)、unpaintedBase、drawing；120 ops/ear、8192 points/op、width 2–24、coords -100..240，geometry 精確範圍同現有 server/client。原稿不變；same=true 時兩耳必須一致。unknown keys fail closed；較舊非標準額外欄位由 GAL-03 顧客端白名單 adapter 明示提取，不能覆寫原作。歷史名稱超限先提示，未經同意不截作品；故事 500、暱稱24、名稱40 Unicode code points。禁止把本機匯入成功當 server 信任。
- 950000 bytes 只是舊 API inline 上限。保留 64000000 compact JSON bytes 的獨立設計上限（現有匯入上限），超 inline 的 V4 使用分段/私有 staged upload，設計及 PNG 分開，驗 hash/尺寸/配額後 commit；GAL-02 先確認實際 hosting body/storage limits 並設計 bounded stream，未支援大型傳輸前明示下載備援，絕不截筆畫或破壞本機作品。最大理論雙耳點數 1,966,080；輸入 body/解碼前限制、CPU/記憶體/速率需隔離壓測。64MB 是位元組安全上限，不宣稱所有數值精度極端組合均可上傳。
- render = catlab-2d-v1, natural/flat, pearls boolean，與 designHash 分離；contentHash 含 render、名稱、故事及獨立 consent version。PNG 不能信任為同設計：GAL-03 用現有 2D renderer 同一凍結 snapshot 生成無文字/識別碼圖片（不得改已核准 renderer）；GAL-04 owner 由 server 私有快照重現並與 staged PNG 核對，審核證據綁 designHash+contentHash+verified media hash，未完成可信重現/核對禁止發布。GAL-01 hash oracle 不是圖片驗證；GAL-02/04 實作真實 server evidence，不接受 client 傳 verified 欄位。禁止 SVG/HTML/URL 上傳；照片/PNG 用既有 decoder 機制並重新編碼，private bucket，公開 byte route 每次檢查當前 revision。
- public UUIDv4；guest 管理碼 32 random bytes canonical base64url（43 chars），用 server-only pepper >=32 bytes HMAC-SHA256 domain+publicId+token，timing-safe compare；credentialHash 不出 API，禁止 URL/日誌/referrer/analytics。提交前 client crypto.getRandomValues + randomUUID，明確保存備援；same requestId+contentHash+正確管理權才重送回同 ID，同 key 不同 payload 409，錯 token 統一404，不公開存在性。正式 pepper lifecycle/rotation、rate bucket 與復原 UX 待 GAL-02/03；無可驗證憑證不保證恢復。
## 狀態模型
- immutable content revisions + review events；pure oracle 的 review 欄變動對應 DB append-only review event，不修改保存的內容；visibility/private/published/withdrawn/hidden、latest/published、CAS seq、blockedThrough、revoked scopes 分離。guest submit/revise 需有效管理權；owner approve/reject/publish 需 active owner；approve != publish；舊 published 指標保持至新批准發布，withdraw/hide 立即清空指標/精選，必須新同意與審核才恢復。撤回單獨 photo/remix/stage 立即關閉權利並阻止現有 pending revision 恢復；新 revision 明確同意後才能發布新權利。照片關聯以 published revision 和設計 hash 完整驗證；故事更版時照片須重新確認對應（GAL-06），不得自動複製私有圖。
- oracle 的 ctx role/time、submission、verified evidence、link.verified 為內部已驗證資料，不能從 HTTP 直接傳入；GAL-02 必須在 DB transaction/row lock 重現 CAS、idempotency、consent 與 publication checks。沒有 API 或 SQL 就不能宣稱權限已通過端對端。
## 候選 API / 權限矩陣
| action | method | actor | gate |
|---|---|---|---|
| capabilities | GET | all | flags server-side，無 secret |
| submit / stage / finalize | POST | guest | submission flag、schema、rate、request id、token、private media proof |
| manage-read / revise / revoke / withdraw / rotate | POST | guest | work-scoped management proof、CAS；withdraw 不受 submission flag 限制 |
| queue / private-preview | GET | owner | active membership、no-store |
| review / publish / hide / feature | POST | owner | active owner、CAS、verified evidence、consent |
| list / detail / design-image | GET | public | public flag、published current revision only、no-store |
| remix | POST | public | source current published & active remix consent；未完成安全轉換前不開 |
| photo-stage / verify / publish / revoke | POST | owner / guest scope | photo flag、private link、consent、CAS；撤回不依賴 flag |
- all direct anon/authenticated tables/RPC/storage denied; server-only RLS + explicit revokes/security invoker. owner/staff/disabled/nonmember negative; no CORS arbitrary origins. POST management proof via HTTPS header/body only (never URL); no request logs, no external scripts on management surfaces, CSP/referrer-policy/no-store, textContent/plain text and bounded input. List cursor 12 default/18 max, stable publishedAt+id order. No raw V4, private palette IDs, internal orders or audit/management data in list/detail. Public image path includes revision but route denies stale or withdrawn versions; no guaranteed revocation of already downloaded copies.
## 待驗證
GAL-01 candidate CI tests cover pure contract only. GAL-02 isolated migrations, storage and authenticated API; bounded staging transport and actual hosting limits, secret management, rate/concurrency; GAL-03/04 render evidence and moderation UX; GAL-06 actual photo attachment; GAL-07 full regression + real device + hosted. No formal upload or QDM orders. Decision: single feature/cat-gallery draft, existing main untouched until full validation. Existing 19 historical refs not deleted.

## GAL-01 純契約驗收紀錄
GAL-01 候選 699b3dc1f0ee0a15aeca72a826bc2d633a0b379f，CI #47773050096 / job 146473741372 SUCCESS，完整 job log 已取回核對：15 tests、15 pass、0 fail/cancelled/skipped/todo。PR #21 draft，mergeable=true，base ad22108dd1c3a3153c60d4440e6254d4ba20efdf。純契約層驗收完成；無 API/DB/UI、正式 flags、真實媒體核對或大型 upload 驗收，不將 oracle 當實際 Auth/RLS/Storage。原 24 jobs 待整合前重跑，保留 Draft。
下一批 GAL-02：隔離 additive schema、服務端授權/冪等與 CAS、媒體驗證及投影、預設 OFF；不改正式資料庫，不恢復其他 HOLD 工作。

## GAL-02b-2｜純設計藝廊決策與候選驗收（2026-12-07）
使用者批准取消藝廊實體照片、製作中／訂單展示、照片及製作狀態授權，改為私有 V4 JSON＋單張雙耳 WebP＋故事。此決策優先於上述歷史規格，官方19款實照、校色與製作資料不變。候選 189be871d7b08c31267285becdaa18bab6318510 修復前一輪 CI 47784291192 SQL delimiter 失敗，移除 gallery-only photo/stage 欄位與 API，新增 WebP encoder（1024×512 quality90，僅驗 raster bytes）、同作品相同 designHash+render 的核驗證據重用、版本與撤回圖片保護。CI 47815385191/job146616136573 完整 log 19/19 PASS、0 fail/skipped；隔離 CI 47815385212 尚待確認。大型 JSON staging、可信 renderer correspondence、19款實際視覺與列表效能仍待驗收；不開 publish route，不啟用正式 flags/DB，PR21 draft，main 不動。GAL-06 改為 WebP 重用、品質及效能驗收；其他 HOLD 不變。

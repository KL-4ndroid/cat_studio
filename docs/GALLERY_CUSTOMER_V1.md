# GAL-03a 顧客分享候選

## GAL-03a｜顧客分享入口、公開同意與傳輸候選
GAL-02 最終 cdea378：contract CI 47826273801/job146653313921 21/21；local CI 47826274075/job146653314287 9/9 groups，actual original renderer→private WebP→proof→owner pinned publication→withdraw PASS；render CI 47826064531/jobs146652588126/146652588508 各19/19及額外測試 PASS，完整 logs 已核對。GAL-02 隔離核心通過，正式 worker/資源/64MB/hosted/真機仍是 release gate。GAL-03a 僅 MVP 完成頁新增隱藏 section + caps gate、故事/匿名/公開同意及複作預設 off、capture without syncPair、備份管理碼確認後才送、in-memory immutable request/credential、inline/staged 自動分流、同頁續傳/重送/狀態與回饋、保留原收藏與下載。未完成跨重載 resume、作品查詢/撤回/修訂管理入口（GAL-03b）、真正 public feed/owner studio/正式部署；不把 browser mock 當 hosted/真 DB E2E。新增 unit transport 和雙引擎 mock browser 測試，CI 待確認。無實體照片、正式 main/DB/flags 不動，其他 HOLD。

- 管理碼格式 publicId.token；僅記憶體、顧客自行安全保存，無 URL/localStorage/analytics；投稿前明確備份，失敗後固定 request/snapshot，未提供跨頁恢復。若離開後遺失憑證不能保證恢復，GAL-03b 管理頁須支援輸入管理碼及撤回。
- 不呼叫 syncPair、不建立訂單、不上傳照片、不暴露服務端 proof；僅 capabilities 啟用才顯示。既有畫布與 renderer 函式不改。字數按 Unicode code point 校驗，input maxlength 為 UTF16 保守上限，故事 count 提示。stage raw JSON 950KB 邊界以合法 whitespace padding 處理 envelope overhead。手機 mock CI 與 isolated API CI 分開，正式 flags OFF。

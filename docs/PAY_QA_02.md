# PAY-QA-02｜身份、權限與安全驗收證據


## PAY-QA-02｜2026-12-16 身份、權限與安全集中驗收（部分通過）
Owner「繼續」：僅驗收原範圍。新增 tests/pay-tx-security-http.test.mjs（實際 loopback HTTP，注入合成 Auth 回應，非真實 Supabase）及擴充 tests/pay-transaction-postgres.test.mjs：session/cookie、角色冒用、跨來源、同 cookie 帳號切換與舊身份阻擋、登出/逾期、owner queue/統計/分頁、ATM 取號前拒付/逾期/延遲入帳、製作與退款競態及撤銷。實際 CI 49716478344（8065f0f）offline 21/21、PostgreSQL16 3/3，0 fail/skip；最新 runtime 5024bba61f010726539bbcb8794baa4f1528e5eb run 49716562536 重驗 offline job 153149611758 21/21、PG job 153149611370 3/3，全通過且已讀 log。QA-01 舊版 run 49715935647 四 jobs（含 Chromium/WebKit）已確認全部 success。新增 tests/pay-tx-real-supabase.test.mjs 與同 workflow 的 local-supabase-auth-rest job 153149611734（固定 CLI 2.75.0、全新 runner local stack、只合成帳號、no hosted credentials）；最後查詢仍 in_progress / Start fresh isolated local stack，未取得真實 Auth/REST 測試結果，不列 PASS。無正式 DB、main、部署、金流或新付費服務變更；GitHub Actions 使用既有配額，未核對帳務。Supabase changelog.md 無法讀取；已參考官方 local CLI 指南 https://supabase.com/docs/guides/local-development/cli/getting-started 。下一批先讀 run 49716562536 最終結果、必要修正及重驗，再判定 QA-02 是否完成；QA-03/04 與正式介接/啟用仍後置。UI v1.1 不變。

- [安全測試第一輪](https://github.com/KL-4ndroid/cat_studio/actions/runs/49716478344)
- [含真實本機 Supabase 的整合驗收](https://github.com/KL-4ndroid/cat_studio/actions/runs/49716562536)
- [真實 Auth/REST 工作](https://github.com/KL-4ndroid/cat_studio/actions/runs/49716562536/job/153149611734)
- [QA-01 補確認瀏覽器結果](https://github.com/KL-4ndroid/cat_studio/actions/runs/49715935647)

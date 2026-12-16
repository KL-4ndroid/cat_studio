# PAY-QA-01｜集中驗收實際證據


## PAY-QA-01｜2026-12-16 集中驗收：已執行範圍 PASS
Owner「繼續」正式由開發收斂進入 QA-01，未新增功能。候選 runtime bcc652d6a719caacce6839bb2bb0de71ef3a53b3，main 63b97648f9d98ad69dabfc8ec8a35a134fa699d5。為避免合併 main 才能 dispatch，僅將 pay-consolidated-candidate.yml 加入候選 PR 的 path-filtered pull_request trigger。實際 GitHub Actions run 49715935731 兩工作均 success：offline-contracts job 153147544525，node --check 通過、20/20 tests PASS、0 fail；candidate-postgres job 153147545208，獨立 PostgreSQL16 cat_pay_tx_test、合成 auth/studio authority fixture、candidate SQL 成功 COMMIT、2/2 整合測試 PASS、0 fail、0 skip。實際 job log 已讀取。覆蓋並發4次建單、單一 recipient/attempt/outbox、私人資料隔離及 anon/authenticated/service_role 直接表拒絕、兩會員歸戶競爭、5次入帳重送與異 eventId 去重、金額衝突、付款後對帳/核對、授權前不可製作、3次授權去重、退款申請撤銷授權及 held outbox、4次退款重送、淨額守恆、owner/session 失效、取消後入帳及 provider reference 衝突回滾。預期拒絕的 SQL ERROR 屬負向測試，不是 CI failure。舊 stage/mock/browser CI run 49708655671 在 a2f2ce7（runtime 同前，workflow 變動前）4 jobs success；新 run 49715935647 的 protocol/stage-postgres success，兩瀏覽器 job 最後查詢仍 in_progress，不宣稱新 run 完整 PASS。QA-01 僅已執行測試範圍 PASS，不能推論真實 Supabase Auth/REST、owner queue 分頁、候選 ATM 到期、製作/退款競態全部通過。下一階段 QA-02 須補上述證據、真實獨立 local Supabase Auth/session/RLS/REST 與跨帳號安全；QA-03/04 UI v1.1/真機/全回歸仍待驗收。正式交易資料權威及外部綠界仍未完成；不合併 main，不安裝 hosted DB，不啟用、不變更正式金鑰/費用/其他 HOLD。

## 證據連結
- [Consolidated run 49715935731](https://github.com/KL-4ndroid/cat_studio/actions/runs/49715935731)
- [Offline job 153147544525](https://github.com/KL-4ndroid/cat_studio/actions/runs/49715935731/job/153147544525)
- [PostgreSQL job 153147545208](https://github.com/KL-4ndroid/cat_studio/actions/runs/49715935731/job/153147545208)
- [先前 stage/mock/browser run](https://github.com/KL-4ndroid/cat_studio/actions/runs/49708655671)

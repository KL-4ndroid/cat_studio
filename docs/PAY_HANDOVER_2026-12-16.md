# CAT-STUDIO PAY 交接基準｜2026-12-16 13:41 後查核
Owner 要求換新對話且穩定銜接。本文件是最新接手入口，歷史文件不覆寫。
## 固定版本與授權
- repo KL-4ndroid/cat_studio；分支 feature/cat-ecpay-checkout；PR #29（先前為 draft，接手重查）；已驗收 runtime 39214685b1e6148b68ad054b700e052d68d41210；main 63b97648f9d98ad69dabfc8ec8a35a134fa699d5。後續純文件 commit 不等於 runtime 變更。
- 先讀 AGENTS.md、PROJECT_PLAN.md、HANDOVER.md、DECISIONS.md、ACCEPTANCE.md、SYSTEM_ARCHITECTURE.md、COMMERCE_PLAN.md、GALLERY_PLAN.md、DEVELOPMENT_LOG.md，再讀本文件及 docs/PAY_*.md。以最新明示 Owner 批准及實際遠端 SHA/log 為準。SCOPE-B-01、ACC01–07 及 ECPay 窄例外；其餘 HOLD 不動。不新增功能、不 force push、不合併 main、不安裝正式 migration、不部署、不改 flags/keys、不使用真實個資或金流、不新增付費服務。只修驗收證據指出的缺口，相關變更集中 CI；不降低斷言或忽略失敗。
## 最新實際證據（本次重新讀取 jobs 與 log）
- QA01 run 49715935731：20/20 offline、2/2 PG16。
- QA02 run 49716562536：21/21 offline、3/3 PG16、1/1 真實 local Supabase Auth/REST（job 153149611734，三合成身份；非 hosted）。歷史 docs/PAY_QA_02.md 的 pending 已被實際 success 取代。
- QA03 最新 runtime 39214685b1e6148b68ad054b700e052d68d41210，run 49717429755：四 jobs 全 success；offline 153152484782 21/21；PG 153152484451 3/3；Chromium 153152484717、WebKit 153152484856 各 1/1 真實 Auth/REST + browser integration、各 34 張 PNG，0 fail/skip。兩份 artifact 16963060760（pay-tx-visual-chromium）、16962561627（pay-tx-visual-webkit）均未過期（查核當下）。實際 PNG/manifest 尚未開啟人工檢視；自動 layout PASS 不等於視覺/真機 PASS。
- 同 runtime 舊結帳 stage/mock 回歸 run 49717429784：4/4 jobs success；stage-postgres 153152485500、chromium 153152485828、protocol 153152485834、webkit 153152486013。不是全部 CAT LAB/ACC/Gallery/Studio 回歸。另有 display photo source run 49717432387 尚未核對結果。
- 本輪 runtime 修正：cat-pay-tx-page.mjs 恢復 session 時設定 actorId；cat-checkout-demo.css 背景 #FCF9F2、作品 #F0E7DA；cat-pay-tx-workbench.mjs aria-busy；tests/pay-tx-visual-qa.mjs 及 real-supabase test/workflow 進行雙引擎四尺寸實際操作。
## 接續工作（唯一下一步）
1. 確認遠端 HEAD、PR、main、上述 CI/新的並行變更；若 runtime 未變不重跑已通過項目。下載 QA03 兩份 artifacts，解壓並實際看 PNG 與 manifest.json；如工具只回傳下載 ref 而無法讀取圖片，明記 BLOCKED，請 Owner/Codex 提供 ZIP 或在隔離環境重擷取，不假稱看過。固定原圖 docs/pay-ui-baseline/v1.1/README.md @ e043a8ace997df24b3e981baa59692ef9a3032c5，5 SVG，V01–V09；不覆寫。舊回歸 run 49717429784 的 artifacts 補 V04 異常及 V05–06 模擬畫面。
2. 建立 QA03 對照矩陣：每個 ID/viewport/engine 對應實際檔案、差異、嚴重度、PASS/FAIL/BLOCKED/待 Owner 核准。四尺寸 320x568、390x844、1280x800、844x390；色票 #FCF9F2 #F0E7DA #493E35 #526B55 #DFD7CA #725B48；單欄/雙欄、44px touch、16px inputs、無 overflow、鍵盤/焦點、文字及狀態一致。原 SVG 是重建設計參考非像素截圖。自動驗收 34x2：V02 design、V03 delivery/payment/member-login、V04 pending、V09 guest-pending、V07 owner-queue、V08 owner-material/authorized、V09 member-making。V01、V04-1/3/4/5、V05–06、V07 key settings、退款撤銷 UI、真正 NPR/珍珠/配戴渲染一致性及鍵盤/真機仍需證據；不能把 68 張當全覆蓋。只修實際問題，重大 UI 偏離請 Owner 核准。
3. QA04 集中回歸：完整合成建單/重送/訪客及會員/歸戶/信用卡與 ATM/對帳/退款/製作授權撤銷/品檢出貨；既有 CAT LAB 繪圖、自然/純色、手機縮放、左右耳、珍珠、PNG/JSON、收藏、人工訂製、19款實照、ACC、Gallery、Studio 色票校正/權限。查既有 workflows，不另加未核准功能。iOS Safari/Android Chrome 真機獨立記錄，無設備列 BLOCKED。正式 API 硬停用和原有路徑保持。
4. 結果封存 docs/PAY_QA_03.md/PAY_QA_04.md 及 PROJECT_PLAN/HANDOVER/ACCEPTANCE/DEVELOPMENT_LOG；最終 runtime SHA、run/job/asset、未完成、必要 Owner 決策。停止無金鑰擴張。
## 尚未完成的正式事項（不是只差 key）
hosted checkout API 現僅 capabilities=false，禁止所有交易寫入/回呼。正式讀寫 repository/schema/migration、既有 ACC/Studio 真正 hosted 接合、真實收件權限與保留、可信 provider transport/證據持久化/atomic settlement、退款、正式製作單 release、備份/rollback/部署及費用政策仍未完成。candidate SQL 只准 disposable/SIM，manufacturingReleased=false；不得升格模擬資料。價格 800/80/0、單次付款嘗試、全額退款只是合成假設。Owner 另核准價格/運費/交期/取消退款/發票/隱私/信用卡授權或請款條件、個人商店權限、正式 migration/deploy/flags/key/live test。真實 ECPay HTTPS stage/query/callback/ATM、退款另驗；密鑰僅 owner 於 server env 設定，不貼聊天。官方 DoAction 不支援一般測試環境。QDM 與其他 HOLD 不恢復。
## 操作與來源
- 本機可丟棄環境按 docs/PAY_KEYLESS_CLOSEOUT.md；harness tests/pay-tx-harness.mjs 127.0.0.1:8769，PAY_DISPOSABLE_DB=1 PAY_TX_LOCAL=1，僅 local Supabase 54321/54322、合成三帳號、固定合成 palette/政策；勿對既有 DB reset/link。tests/pay-tx-synthetic-event.mjs 只供 CLI 合成金流；不從顧客瀏覽器建立證據。
- https://github.com/KL-4ndroid/cat_studio/pull/29
- https://github.com/KL-4ndroid/cat_studio/actions/runs/49717429755
- https://github.com/KL-4ndroid/cat_studio/actions/runs/49717429784
- https://github.com/KL-4ndroid/cat_studio/actions/runs/49716562536

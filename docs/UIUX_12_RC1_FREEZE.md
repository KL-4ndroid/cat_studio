# CAT LAB UI/UX 2.0｜RC1 候選版本凍結
2026-12-04（台灣）｜UIUX-12c 技術結案，UIUX-06b 待人工驗收
## 凍結基準
RC1 代號為文件標識，未建立Git tag或正式release。
候選SHA：2e375e128b5287bf19262df87288789f0ec3333d
runtime SHA：33751b3757743b12a36dee20376b185b49d29217
兩者差異僅 .github/workflows/visual-quality-v22.yml（增加觸發路徑）與四份docs，無runtime/測試程式改動。Vercel production dpl_EHP2uWMfJquo1WjjzgtYqjnep5ch READY，對應候選SHA。凍結紀錄本身為後續docs-only commit，不改已驗收功能；如任何runtime變更，應撤銷本凍結基準並重跑相應門檻。
## 六套驗收
| Run | 項目 | 結果 |
|---|---|---|
| 47357498275 | 九尺寸Concept1工程回歸 | 9/9 PASS |
| 47357498336 | 發布前專項、受保護來源gate | 22/22 PASS |
| 47357498087 | V1.9相容 | SUCCESS |
| 47357498123 | V2.3顧客回歸 | SUCCESS |
| 47357498286 | 同runner效能baseline/head | SUCCESS |
| 47358023775 | 完整模型視覺（保留工程3D） | 50/50 + 25/25 stress、75/75 presentation、15/15 bottom PASS |
所有run已核對completed/success；最後visual報告technicalPass=true、fatal=null、maxNoseDelta=1，releaseEligible=false（技術門檻並非發布許可）；發布gate report releaseEligible=false。凍結來源檢查隨發布gate通過。不同視覺測試集合互有重疊，不可加總作獨立測試數。
## 證據與視覺抽查
發布gate artifact 15853149054（report.json baseline=33751b3757743b12a36dee20376b185b49d29217，22/22）；完整模型 artifact 15851084148（batch.json及PNG）。GitHub artifact留存依workflow 14天，不承諾長期可取。已下載並實際審閱320色票、390編輯/預覽/完成/分享PNG/訂製PNG、844橫向、390工程珍珠樣本。320及390色票首列44×44完整可見，暖色介面、珍珠未見明顯裁切，代表性畫面無發布阻塞；保留工程視覺工作台截圖部分中文缺字（該CI未安裝CJK字型，不影響公開顧客截圖或數值門檻）。不是實機或全站無障礙認證。
## 發布狀態：HOLD
- [x] 六套自動化門檻成功；凍結來源與部署SHA核對。
- [x] 代表性瀏覽器截圖及PNG審閱。
- [ ] iOS Safari實機驗收。
- [ ] Android Chrome實機驗收。
- [ ] 確認QDM嵌入是否適用；如適用完成驗收。
- [ ] 使用者明確批准將Concept1設為預設。
細節及實機步驟沿用 UIUX_12_RELEASE_CHECKLIST.md 第3/4節；該文件第2節是建立時歷史快照，本紀錄更新其結果。保留限制：首筆相對效能無普遍加速證據；現有儲存依瀏覽器本機，珍珠僅外觀、reload預設開、不屬訂單規格；正式API/訂製送件未在隔離CI測試。公開3D停止並非鑑權；保留工程模式。V25+不恢復。
候選 https://catstudio-ivory.vercel.app/?ui=concept1
明確舊外觀 https://catstudio-ivory.vercel.app/?ui=legacy
無參數目前仍為舊外觀/公開2D。凍結期間不再增加非必要功能，若真機問題只作最小修正、重驗及更新基準。正式切換經使用者同意後才另行實施，保留回退，不做DB migration或force push。

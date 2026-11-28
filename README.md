# INK｜Public Runtime 與正式 UI 原始碼

正式 INK：[https://thedoorw.github.io/INK/](https://thedoorw.github.io/INK/)

本儲存庫 `thedoorw/INK` 同時是正式 Public Runtime 與**正式可見 UI 的獨立發布來源**。受保護的 CORE／Native Host／Renderer／Document／Drive 資料處理／授權與安全功能，仍以 Private [`thedoorw/INK-Browser-QA`](https://github.com/thedoorw/INK-Browser-QA) 為權威。**純 UI 變更不需重新編譯或發布 CORE。**

## UI／CORE 權責

- **正式 UI（Public）：** 以當次 `BUILD_INFO.json` → `ui_release.files` 及 `PUBLISH_RECEIPT.json` 的有效 lease／Git blob 為機器權威。[#788](https://github.com/thedoorw/INK-Browser-QA/issues/788) 結案基線為 **36 個指定 UI presenter 原始碼路徑**，版本 `ui-80da7bb7b46e175b80b223bb`，不是「全部 `src/ui` 資料夾」的無條件寫入權。新增或混合檔先盤點顯示／Host seam 與發布責任，不靠增加路徑數量充作驗收。
- **受保護 CORE（Private）：** Core command、Native Host／工具生命週期、Renderer、文件與 History、Google Drive OAuth／資料存取、配對／授權／安全邏輯、Service Worker 控制均不可因 UI-only 變更改寫。CORE 更新仍走 [Static Sync009 正式 SOP](https://github.com/thedoorw/INK-Browser-QA/blob/main/engineering/publishing/README.md)，其產生的候選不得覆蓋已獨立的 Public UI blobs。
- **設計與正式 Runtime 分離：** HTML UI MASTER 是供 USER 設計與確認的**獨立草稿**；不是正式 Runtime 的同源控制器。[#765](https://github.com/thedoorw/INK-Browser-QA/issues/765) 的「同源 UI MASTER／Mock Host」已研究結案、封存且**不採用**。草稿確認後才由 AI 按圖修改正式 Public UI，並做真 Browser 與 Native 功能驗收。
- **版本與回退：** 正式身分以 `BUILD_INFO.json`、`PUBLISH_RECEIPT.json`、`pages-build-identity.txt`、UI lease、Service Worker/cache 及實際 Pages/Browser 載入相互核對。Preview／未合併 PR 不等於已發布。已驗證 UI-only A→B→A 回退；回退仍須受保護 PR、版本與 Live 驗證。

## UI-only 修改與發布

1. 從**最新 Public `main`** 建立隔離分支，依現役可見介面權責表與 lease 只改 Public 擁有的 HTML／CSS／JavaScript 呈現；保留原本 Native 接線、命令、資料與安全機制。未核准的 HTML MASTER 草稿不能直接作為 Runtime。
2. 在同一分支預覽、確認實際載入來源，依受影響視圖比較 DOM、computed CSS、幾何、像素與操作結果；重用 exact-byte 已接受證據，只補有變化的必要 Browser／Native／SW／離線回歸。未能合法進入的條件式介面記錄源碼守衛及 `NOT_RUN`，不偽造 OAuth、Bridge 或 Transport。
3. 建立**一個** Public PR；檢查 diff 不越過 UI lease／保護邊界，驗證受影響介面、Build identity／Service Worker/cache／離線閉包與可回退性。**UI-only 不建立 Private CORE 候選，也不觸發 Static Sync009。**
4. 正式發布前核對 Public PR **exact HEAD／BASE／完整 diff**，且 `public-release-candidate-verify`、`public-release-verifier-selftest`、`public-release-control-selftest` 三項 required checks 全部 **SUCCESS**；將精確候選交 USER 做**第二次正式發布核准**。
5. 取得該 exact HEAD 核准後才能正常合併 Public PR；確認 Pages SUCCESS、正式 Browser 的版本身分、SW/F5/offline 及受影響 Native 功能。保留真實發布及回退證據；尚未驗證者明列 `NOT_RUN`。

若工作牽涉受保護 CORE／Host／Document／Drive／Auth／Security 接線，改走 Private 正常 QA 與 Static Sync009 的 CORE 路線；Public UI-only 路線**不繞過**任何核心保護或正式核准。

## 已驗收基線與後續追驗

[#788 最終 MR 判定](https://github.com/thedoorw/INK-Browser-QA/issues/788#issuecomment-7238429667)：**A1–A8 8/8 PASS**；正式 final A Public 主線 `59222529e2ab9dc3f63cdab2c81ffb9af7c54490`。[Windows Run #46134562527 attempt 2](https://github.com/thedoorw/INK-Browser-QA/actions/runs/46134562527) 與[原始 Artifact #15260721534](https://github.com/thedoorw/INK-Browser-QA/actions/runs/46134562527/artifacts/15260721534) 已成功完成；A1 條件式路徑、A5 12 容差＋3 暫態差異依 MR 裁決保留原始機器紀錄，不推論私人功能全部接通或每張圖完全相同。

兩項非本階段結案條件的追驗仍是 **`NOT_RUN`**：

- **T1：** Android／其他真實觸控裝置與實體 Portable 環境等價性。
- **T2：** 下一次有正當產品需求的 CORE 真正式發布後，36 個 Public UI blobs 非覆蓋及 Live smoke。

不得為了補 T2 製造無必要 CORE 更新，也不將本階段 A4 的隔離候選誤稱為真 CORE 發布。

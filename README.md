# 畫車車：零件協作清單

依 `assembly_manual.pdf` 整理的相異零件 BOM。網站顯示零件圖、名稱、說明書頁碼、完成狀態及完成者，支援搜尋與狀態、完成者、分類篩選。

## 使用

網站公開可讀。要編輯進度，協作者需有 `peter-owo/drawingcarcar` 儲存庫寫入權限，並在網站按「啟用編輯」，輸入只授權這個儲存庫 `Contents: Read and write` 的 GitHub fine-grained personal access token。Token 只保留於該分頁的 `sessionStorage`。每次修改會寫入儲存庫的 `progress.json`；其他電腦會讀取相同檔案，頁面每 30 秒更新一次。

若同時編輯不同零件，程式會重新讀取最新版本並保留其他人的變更；同一零件若同時修改，最後成功寫入者為準。GitHub Pages 的檔案可能有發布延遲，頁面進度直接從 GitHub API 讀取。

## 本機預覽

```sh
python -m http.server 8000
```

開啟 `http://localhost:8000`。從檔案總管直接開 `index.html` 會因瀏覽器限制無法讀取 JSON。

## 更新零件清單

`build_catalog.py` 用工作目錄上一層的 `assembly_manual.pdf` 產生 `parts.json` 與 `assets/parts/*.webp`。如需新增或修正品項，修改腳本中的 `PARTS`，重新執行，並依需要調整 `progress.json`。現有 `sw2026` 檔案只用來判定哪些零件先標為完成，不會上傳至網站儲存庫。

## 部署

儲存庫有 `.github/workflows/deploy.yml`，每次推送到 `main` 都會建立並部署 GitHub Pages。儲存庫的 **Settings → Pages → Build and deployment → Source** 需選擇 **GitHub Actions**。

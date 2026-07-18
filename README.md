# My Translate

My Translate 是一個輕量的 Chrome／Edge 網頁翻譯擴充功能。它使用你自己的 OpenAI API Key，或自訂的 OpenAI-compatible API 端點，平行翻譯一般網頁文字。

## 功能

- 自動辨識來源語言，目標語言預設為正體中文。
- 原文下方顯示譯文，或直接取代原文；隨時可完整還原。
- 優先翻譯主要內容，略過導覽、表單、程式碼及網站規則指定的非正文元素。
- 將同一內容區域的相鄰段落一起送給 AI 取得上下文，但以段落 ID 分別回填，不合併原本的版面結構。
- 依標題、段落、清單、引用與 metadata 選擇呈現方式；標題譯文留在標題內，短 metadata 採緊湊 inline 顯示。
- 內建可維護的網站適配層，第一個規則針對 Reddit 排除作者、時間、導覽與操作按鈕。
- 粗體、底線、文字色、背景色、實線框及虛線框樣式。
- 可拖曳並吸附頁面邊緣的半隱藏翻譯按鈕。
- 以 hostname 記住「總是翻譯此網站」。
- 持續處理 SPA、無限捲動及動態載入文字。
- 本機翻譯快取降低重複 API 花費。

首版不處理圖片文字、PDF、影片字幕、Canvas、SVG、輸入欄位或滑鼠選取翻譯。

## 本機安裝

1. 安裝 Node.js 22 以上版本。
2. 執行 `npm install` 與 `npm run build`。
3. 在 Chrome 或 Edge 開啟擴充功能管理頁並啟用開發人員模式。
4. 選擇「載入未封裝項目」，載入 `dist` 資料夾。
5. 在自動開啟的設定頁輸入 API Key、模型與目標語言，再按「測試連線」。

按頁面邊緣的「譯」按鈕即可翻譯或還原。工具列 popup 可切換顯示方式及本站自動翻譯規則。

## 開發與驗證

```powershell
npm install
npm run check
npm run test:e2e
npm run package
```

`npm run test:e2e` 會用獨立的暫存 Edge profile 載入 `dist`，以 mock OpenAI 回應驗證並行翻譯、動態內容、還原與 hostname 自動翻譯，不會使用或修改日常瀏覽器設定。

翻譯流程與不變原則請見 [架構說明](docs/ARCHITECTURE.md)；新增或維護網站適配請見 [網站規則指南](docs/SITE_RULES.md)。

發佈 ZIP 會建立在 `artifacts/my-translate-0.1.0.zip`，只包含 `dist` 中的執行檔案。

## 資料與隱私

- 網頁文字會傳送到你設定的 OpenAI 或相容 API 端點以產生譯文。
- API Key 與翻譯快取保存在 `chrome.storage.local`，不會同步，但也不是加密保管。
- 一般偏好與 hostname 自動翻譯規則保存在 `chrome.storage.sync`。
- 本擴充功能不包含分析、廣告或開發者營運的中繼伺服器。

完整說明請見 [隱私政策](docs/PRIVACY.md)。

## License

MIT

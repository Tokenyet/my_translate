# My Translate

[![CI](https://github.com/Tokenyet/my_translate/actions/workflows/ci.yml/badge.svg)](https://github.com/Tokenyet/my_translate/actions/workflows/ci.yml)
[![Website](https://img.shields.io/badge/website-%E7%B9%81%E9%AB%94%E4%B8%AD%E6%96%87%20%7C%20English-6d5ce7)](https://tokenyet.github.io/my_translate/)
[![License: MIT](https://img.shields.io/badge/license-MIT-0f766e.svg)](LICENSE)

My Translate 是一個輕量的網頁翻譯擴充功能。預設使用 Chrome 內建的裝置端 Translator API，不需要 API Key；需要更強上下文理解時，也可改用自己的 OpenAI API Key 或 OpenAI-compatible API 端點。

> Chrome Web Store 版本準備中。目前可從原始碼載入；功能介紹、支援與公開隱私政策請見 [GitHub Pages](https://tokenyet.github.io/my_translate/)。

## 功能

- 免費的 Chrome 裝置端翻譯為預設模式；來源語言偵測與翻譯都在裝置上完成。
- 自動辨識來源語言，目標語言預設為正體中文；首次使用特定語言時會下載語言模型。
- 原文下方顯示譯文，或直接取代原文；隨時可完整還原。
- 優先翻譯主要內容，略過導覽、表單、程式碼及網站規則指定的非正文元素。
- 選用 AI provider 時，將同一內容區域的相鄰段落一起提供給模型理解，但以段落 ID 分別回填，不合併原本的版面結構。
- 依標題、段落、清單、引用與 metadata 選擇呈現方式；標題譯文留在標題內，短 metadata 採緊湊 inline 顯示。
- 內建可維護的網站適配層，第一個規則針對 Reddit 排除作者、時間、導覽與操作按鈕。
- 粗體、底線、文字色、背景色、實線框及虛線框樣式。
- 可拖曳並吸附頁面邊緣的半隱藏翻譯按鈕。
- 深色工具列 popup 可立即切換目前可用的翻譯引擎、目標語言與顯示方式；AI API 僅在完成設定後出現。
- 以 hostname 記住「總是翻譯此網站」。
- 持續處理 SPA、無限捲動及動態載入文字。
- 本機翻譯快取減少重複翻譯與 API 花費。

首版不處理圖片文字、PDF、影片字幕、Canvas、SVG、輸入欄位或滑鼠選取翻譯。

## 本機安裝

1. 安裝 Node.js 22 以上版本。
2. 執行 `npm install` 與 `npm run build`。
3. 在 Chrome 開啟擴充功能管理頁並啟用開發人員模式。
4. 選擇「載入未封裝項目」，載入 `dist` 資料夾。
5. 開啟一般網頁，按頁面邊緣的「譯」按鈕；首次使用時等待 Chrome 下載語言模型。

Chrome 138 以上桌面版支援裝置端 Translator API。Edge 或不支援此 API 的環境仍可在設定頁改用 OpenAI／OpenAI-compatible provider。深色工具列 popup 可快速切換已可用的翻譯引擎、目標語言、顯示方式及本站自動翻譯規則。

## 開發與驗證

```powershell
npm install
npm run check
npm run test:e2e
npm run test:e2e:builtin
npm run package
```

`npm run test:e2e` 會用獨立的暫存 Edge profile 載入 `dist`，以明確選用的 mock OpenAI provider 驗證雲端批次、動態內容、還原與 hostname 自動翻譯，不會使用或修改日常瀏覽器設定。

`npm run test:e2e:builtin` 使用 Chrome for Testing 驗證裝置端 API、英翻繁語言組合與無 Key 預設 UI；`npm run test:e2e:builtin:live` 會進一步下載真實語言模型並翻譯測試頁，因此需要 Chrome 模型服務在測試環境中可用。

翻譯流程與不變原則請見 [架構說明](docs/ARCHITECTURE.md)；新增或維護網站適配請見 [網站規則指南](docs/SITE_RULES.md)。

發佈 ZIP 會建立在 `artifacts/my-translate-0.1.0.zip`，只包含 `dist` 中的執行檔案。

## 資料與隱私

- 使用預設裝置端模式時，網頁文字不會傳送到外部翻譯服務。
- 只有使用者主動選擇 OpenAI 或相容 provider 時，網頁文字與 API Key 才會送往該端點。
- API Key 與翻譯快取保存在 `chrome.storage.local`，不會同步，但也不是加密保管。
- 一般偏好與 hostname 自動翻譯規則保存在 `chrome.storage.sync`。
- 本擴充功能不包含分析、廣告或開發者營運的中繼伺服器。

完整說明請見 [隱私政策](docs/PRIVACY.md)；公開版本位於 [GitHub Pages](https://tokenyet.github.io/my_translate/privacy.html)。

## 參與與支援

- 開發規範：[CONTRIBUTING.md](CONTRIBUTING.md)
- 使用與疑難排解：[SUPPORT.md](SUPPORT.md)
- 安全性問題：[SECURITY.md](SECURITY.md)
- Chrome Web Store 準備資料：[docs/CHROME_WEB_STORE_SUBMISSION.md](docs/CHROME_WEB_STORE_SUBMISSION.md)

## License

MIT

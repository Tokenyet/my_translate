# Chrome Web Store Listing Draft

## 正體中文

**名稱：** My Translate

**簡短說明：** 使用 Chrome 免費裝置端翻譯網頁，也可選用自己的 AI API 與自訂雙語樣式。

**詳細說明：**

My Translate 是一個專注於一般網頁文字的輕量翻譯工具。按一下頁面邊緣的浮動按鈕，即可使用 Chrome 內建的裝置端語言模型翻譯或還原頁面，不需要 API Key。

- 原文下方顯示譯文，或直接取代原文
- 預設在裝置上偵測語言與翻譯，首次使用特定語言時由 Chrome 下載語言模型
- 優先辨識主要內容，並把每段譯文放回原位置
- 針對 Reddit 排除作者、時間、導覽與操作按鈕等非正文內容
- 可選用自己的 OpenAI／OpenAI-compatible API，取得上下文翻譯與自訂模型能力
- 深色工具列選單可快速切換已可用的翻譯引擎、目標語言與顯示方式
- 粗體、底線、顏色、實線框與虛線框
- 記住要自動翻譯的 hostname
- 持續翻譯動態載入內容
- 透過本機快取減少重複請求

預設裝置端模式不會把網頁文字送往外部翻譯服務。只有選用 AI provider 時，文字才會送往使用者設定的端點；API Key 僅保存在瀏覽器本機，但不是加密保管。

## English

**Name:** My Translate

**Short description:** Translate webpages free on-device in Chrome, with optional bring-your-own AI and bilingual styles.

**Detailed description:**

My Translate is a focused webpage text translator. Click the floating edge button to translate or restore a page with Chrome's built-in on-device language models—no API key required.

- Show translations below the original or replace the original text
- Detect languages and translate on-device by default; Chrome downloads language models on first use
- Focus on main content and restore each translated paragraph to its original position
- Exclude non-content Reddit elements such as authors, timestamps, navigation, and action buttons
- Optionally use your own OpenAI or OpenAI-compatible API for contextual translation and custom models
- Quickly switch available translation engines, target languages, and display modes from the dark toolbar popup
- Customize bold, underline, colors, solid borders, and dashed borders
- Remember exact hostnames that should always be translated
- Translate dynamically loaded content
- Reduce repeat requests with a local cache

The default on-device mode does not send page text to an external translation service. Page text is sent to a configured endpoint only when the user selects an AI provider. The API key stays in local browser storage, but it is not encrypted.

## Public URLs

- Homepage: https://tokenyet.github.io/my_translate/
- Support: https://tokenyet.github.io/my_translate/support.html
- Privacy policy: https://tokenyet.github.io/my_translate/privacy.html

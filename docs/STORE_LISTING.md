# Chrome Web Store Listing Draft

## 正體中文

**名稱：** My Translate

**簡短說明：** 使用自己的 OpenAI 或相容 API Key，翻譯網頁文字並自訂雙語顯示樣式。

**詳細說明：**

My Translate 是一個專注於一般網頁文字的輕量翻譯工具。按一下頁面邊緣的浮動按鈕，即可使用你自己的 AI 翻譯服務翻譯或還原頁面。

- 原文下方顯示譯文，或直接取代原文
- 優先辨識主要內容，並將相鄰段落一起提供給 AI 理解、逐段放回原位置
- 針對 Reddit 排除作者、時間、導覽與操作按鈕等非正文內容
- 自訂模型、目標語言與 OpenAI-compatible 端點
- 粗體、底線、顏色、實線框與虛線框
- 記住要自動翻譯的 hostname
- 持續翻譯動態載入內容
- 透過本機快取減少重複請求

網頁文字會送往使用者選擇的 AI API。API Key 僅保存在瀏覽器本機，但不是加密保管。

## English

**Name:** My Translate

**Short description:** Translate webpages with your own OpenAI or compatible API key and customize the bilingual text style.

**Detailed description:**

My Translate is a focused webpage text translator. Click the floating edge button to translate or restore a page with your own AI translation provider.

- Show translations below the original or replace the original text
- Focus on main content and send nearby paragraphs as context while restoring each paragraph to its original position
- Exclude non-content Reddit elements such as authors, timestamps, navigation, and action buttons
- Configure the model, target language, and OpenAI-compatible endpoint
- Customize bold, underline, colors, solid borders, and dashed borders
- Remember exact hostnames that should always be translated
- Translate dynamically loaded content
- Reduce repeat requests with a local cache

Page text is sent to the AI API selected by the user. The API key stays in local browser storage, but it is not encrypted.

## URLs pending publication

- Homepage: add the final public project URL before submission.
- Support: add the final public support URL before submission.
- Privacy policy: publish `docs/PRIVACY.md` or an equivalent HTML page and add its public URL.

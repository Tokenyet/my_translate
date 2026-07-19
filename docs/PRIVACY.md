# My Translate 隱私政策

生效日期：2026-07-19

My Translate 的單一用途是依使用者指示翻譯網頁文字。預設使用 Chrome 內建的裝置端翻譯；使用者也可自行選擇並設定外部 AI 翻譯服務。

## 處理的資料

- **網頁文字：** 當使用者啟動翻譯，或目前 hostname 設為自動翻譯時，擴充功能會依主要內容判斷及內建網站規則選取可見文字。預設模式使用 Chrome 的 Language Detector 與 Translator API 在裝置上處理，不會把文字傳送給擴充功能開發者或外部翻譯服務。只有使用者主動選擇 OpenAI 或 OpenAI-compatible provider 時，選取的文字才會送往該端點；相鄰內容可能在同一請求中提供翻譯上下文。
- **API Key：** 保存在瀏覽器的 `chrome.storage.local`。它不會同步，也不會傳送給擴充功能開發者，但瀏覽器本機儲存並非加密保管。
- **翻譯快取：** 原文衍生的雜湊鍵、譯文及儲存時間保存在 `chrome.storage.local`，最多保留 5,000 筆，可由設定頁清除。
- **偏好與網站規則：** 模型、目標語言、顯示樣式、浮動按鈕位置，以及精確 hostname 的自動翻譯規則保存在 `chrome.storage.sync`。API Key 不使用同步儲存。

## 資料分享與用途

裝置端模式不會將網頁文字分享給擴充功能開發者或外部翻譯服務。使用者選擇外部 AI provider 時，網頁文字和 API Key 只會送往使用者設定的翻譯 API 端點以完成翻譯；相應服務商如何處理資料，由該服務商的政策及使用者帳戶設定決定。

本擴充功能不銷售資料、不用於廣告或信用評估，也不包含分析追蹤、遠端執行碼或開發者營運的代理伺服器。

## 控制與刪除

使用者可在設定頁清除翻譯快取或重設所有設定。移除擴充功能也會刪除其本機資料；瀏覽器帳號同步資料的刪除行為由瀏覽器供應商控制。

## 聯絡方式

一般問題請使用 [GitHub Issues](https://github.com/Tokenyet/my_translate/issues)。安全性問題請使用 [GitHub 私密漏洞回報](https://github.com/Tokenyet/my_translate/security/advisories/new)，不要在公開 issue 中附上 API Key、私人頁面內容或敏感網址。

# 翻譯架構

My Translate 將內容辨識、翻譯引擎、翻譯結果與 DOM 呈現分開處理。核心原則是：**每個原始單位分別呈現，翻譯引擎可替換。**

## 流程

1. Content script 掃描目前頁面的候選內容。
2. 通用排除規則略過導覽、表單、程式碼、媒體、隱藏元素與擴充功能 UI。
3. 若 hostname 有 `SiteRule`，再套用該網站的內容範圍、排除 selector、內容角色與上下文容器。
4. 每個自然 DOM 單位建立獨立 `TextUnit`，保留原始元素、文字節點、內容角色及唯一 ID。
5. 預設裝置端路徑以相鄰 `TextUnit` 偵測來源語言，再依序呼叫 Chrome Translator API；語言偵測器與語言組合 session 會在目前頁面重用。
6. AI provider 路徑會把同一上下文容器中的相鄰 `TextUnit` 放進同一 API 批次，但不會合併成單一文字或輸出節點。
7. 兩種路徑都必須按原 ID 回傳結果；缺項只標記該項失敗。
8. Renderer 依每個單位的角色回填原位置，並保留完整還原所需的原始文字節點。

## 內容角色

- `heading`：標題譯文留在原標題內，以較緊湊的次要層級顯示。
- `paragraph`：正文段落使用獨立的區塊譯文。
- `list-item`：譯文留在原清單項目中。
- `quote`：保留引用區塊的層級。
- `metadata`：短時間、作者資訊等內容若未被網站規則排除，採行內顯示。
- `other`：使用保守的區塊呈現。

## 不變原則

- API 批次邊界不決定 DOM 呈現方式。
- 不把數個原始段落合併成一個可見譯文區塊。
- 每個翻譯結果必須能對應到一個原始 ID。
- 網站專屬 selector 集中在規則檔，不散落於掃描或 renderer 程式碼。
- 網站規則失效時回退到通用內容掃描，不阻止使用者翻譯頁面。
- replace 與 bilingual 模式共用相同內容單位，並且都必須可完整還原。

## 快取與動態內容

快取以原文、目標語言、翻譯引擎及提示版本建立鍵；遠端 provider 另納入 Base URL 與模型。提示或分段策略改變時必須更新 `PROMPT_VERSION`，避免沿用不相容的舊譯文。

Chrome Translator 與 Language Detector API 只能在 document context 使用，不能放進 MV3 service worker。裝置端路徑因此在 content script 執行；OpenAI 與相容 provider 仍由 background service worker 保管 Key、控制並行與執行網路請求。

`MutationObserver` 只收集未處理的新節點。停止翻譯後會中止監聽、移除譯文並恢復所有原始文字。

## 驗證要求

- 單元測試內容角色、排除規則、上下文批次與逐 ID 結果。
- Renderer 測試標題位置、metadata 行內呈現、replace／bilingual 與完整還原。
- 每個網站規則至少提供一個 DOM fixture，包含應翻譯和應排除元素。
- Edge E2E 必須確認多項目批次、每段各自回填、並行上限、動態內容與還原。

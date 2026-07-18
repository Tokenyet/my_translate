# 網站規則指南

網站規則只用來修正通用內容判斷在特殊網站上的不足。一般文章網站應先依賴通用引擎；資訊流、社群網站或大量自訂元件的頁面才加入專屬規則。

## 規則結構

規則位於 `src/content/siteRules.ts`：

```ts
interface SiteRule {
  id: string;
  domains: string[];
  contentSelectors?: string[];
  excludeSelectors?: string[];
  contextSelectors?: string[];
  roleSelectors?: Partial<Record<ContentRole, string[]>>;
}
```

- `domains`：匹配根網域及其子網域；不影響使用者保存的精確 hostname 自動翻譯規則。
- `contentSelectors`：優先掃描的主要內容。全部失效時會回退到通用主要內容判斷。
- `excludeSelectors`：作者、時間、按鈕、導覽或其他不應送往翻譯 API 的內容。
- `contextSelectors`：定義哪些元素屬於同一翻譯上下文，例如一篇貼文或一則留言。
- `roleSelectors`：覆寫標題、段落、清單、引用或 metadata 的語義角色。

## 新增規則的準則

1. 先用真實頁面確認問題無法由通用角色或 renderer 解決。
2. selector 優先使用語義屬性、`data-testid`、slot 或自訂元素名稱，避免依賴容易變動的產生式 class。
3. 只選主要閱讀內容；作者、時間、票數、按鈕和導覽通常應排除。
4. 標題與正文可以共享上下文，但仍保留不同 ID 和 DOM 位置。
5. 規則必須有包含正反例的單元測試；高風險網站另加瀏覽器測試 fixture。
6. 網站改版後若 selector 失效，優先修規則，不在通用掃描器加入該網站專屬條件。

## Reddit

第一版 Reddit 規則支援目前常見的 `shreddit-*` 自訂元素、`data-testid` 結構及 article 回退：

- 翻譯貼文標題、本文與留言正文。
- 排除作者連結、subreddit 連結、時間、導覽與操作按鈕。
- 以每篇貼文或每則留言作為上下文容器。
- 標題回填原標題，正文逐段回填，不把作者或時間建立成獨立譯文列。

Reddit 可能持續調整 DOM。維護規則時應同時測試登入與未登入頁面、貼文詳情、留言以及無限捲動新增內容。

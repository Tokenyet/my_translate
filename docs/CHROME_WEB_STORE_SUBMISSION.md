# Chrome Web Store Submission Draft

This document is a local draft. It does not indicate that a dashboard listing was created or updated.

## Single purpose

Translate selected main webpage content through an AI translation API chosen and configured by the user, while preserving the original page structure.

## Permission justifications

### `storage`

Stores non-sensitive translation preferences, display styles, floating-button position, and exact-hostname auto-translate rules in `chrome.storage.sync`. Stores the user-provided API key and translation cache in `chrome.storage.local`. The local API key is not synchronized.

### Required host permission: `https://api.openai.com/*`

Allows the background service worker to send user-requested text translation requests to OpenAI when OpenAI is selected. The extension does not contact OpenAI before the user provides a key and activates or configures translation.

### Optional host permissions: `https://*/*`, `http://*/*`

When the user selects an OpenAI-compatible provider, the extension requests permission only for that provider's exact origin. This permits the background service worker to call the custom endpoint. The broad optional patterns only make those per-origin requests possible; they are not granted at installation.

### Website access / content-script matches

The content script runs on normal HTTP and HTTPS pages so the user can invoke translation using the in-page edge button and so an explicit hostname auto-translate rule can work on page load. It identifies eligible main content, applies built-in site rules where available, modifies translated text presentation, and monitors dynamically inserted text. It skips navigation selected by those rules, forms, editable controls, code, media, SVG, Canvas, and extension UI. Nearby content items may be sent together for translation context, but each result is mapped back to its original element. Text is sent externally only when translation is active.

## Remote code

No, I am not using remote code. All executable JavaScript, HTML, CSS, and assets are packaged inside the extension ZIP submitted to the Chrome Web Store. Translation API responses are treated as text and are never executed as code.

## Data-use declarations

Conservatively disclose:

- Website content: page text selected by the extension's eligibility rules is sent to the user's chosen translation API while translation is active.
- Authentication information: the user-provided API Key is stored locally and sent only to the selected API endpoint for authentication.
- Web history: exact hostnames with an explicit auto-translate rule may be stored in browser sync storage.

The extension uses these data only to provide user-requested translation and saved preferences. Data is not sold, used for advertising, used for creditworthiness, or sent to the extension developer. The selected external API provider processes the translation requests under its own policies.

## Required URLs

- Privacy policy URL: pending public hosting.
- Homepage URL: pending public hosting.
- Support URL: pending public hosting.

## Reviewer steps

1. Install the extension and open its settings page.
2. Enter a working OpenAI API Key, Base URL, and model, then select **Test connection**.
3. Open a normal HTTP or HTTPS article page.
4. Click the half-hidden **譯** button at the page edge.
5. Confirm that translated text appears below the original.
6. Use the toolbar popup to switch to replacement mode and enable the exact-hostname auto-translate rule.
7. Click the edge button again to restore the original page.

Browser-internal pages such as `chrome://` and extension-store pages do not allow content-script execution.

# Chrome Web Store Submission Draft

This document is a local draft. It does not indicate that a dashboard listing was created or updated.

## Single purpose

Translate selected main webpage content on-device by default, with optional user-configured AI providers, while preserving the original page structure.

## Permission justifications

### `storage`

Stores non-sensitive translation preferences, display styles, floating-button position, and exact-hostname auto-translate rules in `chrome.storage.sync`. Stores the user-provided API key and translation cache in `chrome.storage.local`. The local API key is not synchronized.

### Optional host permissions: `https://*/*`, `http://*/*`

When the user selects OpenAI or an OpenAI-compatible provider, the extension requests permission only for that provider's exact origin. This permits the background service worker to call the selected endpoint. The broad optional patterns only make those per-origin requests possible; they are not granted at installation. The default on-device mode does not request a translation-service origin.

### Website access / content-script matches

The content script runs on normal HTTP and HTTPS pages so the user can invoke translation using the in-page edge button and so an explicit hostname auto-translate rule can work on page load. It identifies eligible main content, applies built-in site rules where available, modifies translated text presentation, and monitors dynamically inserted text. It skips navigation selected by those rules, forms, editable controls, code, media, SVG, Canvas, and extension UI. In the default mode, Chrome's built-in Language Detector and Translator APIs process text on-device. Nearby content items are sent externally only while translation is active and only after the user selects an AI provider.

## Remote code

No, I am not using remote code. All executable JavaScript, HTML, CSS, and assets are packaged inside the extension ZIP submitted to the Chrome Web Store. Translation API responses are treated as text and are never executed as code.

## Data-use declarations

Conservatively disclose:

- Website content: page text selected by the extension's eligibility rules is processed on-device by default. It is sent externally only if the user selects and configures an AI provider.
- Authentication information: the user-provided API Key is stored locally and sent only to the selected API endpoint for authentication.
- Web history: exact hostnames with an explicit auto-translate rule may be stored in browser sync storage.

The extension uses these data only to provide user-requested translation and saved preferences. Data is not sold, used for advertising, used for creditworthiness, or sent to the extension developer. The selected external API provider processes the translation requests under its own policies.

## Required URLs

- Privacy policy URL: https://tokenyet.github.io/my_translate/privacy.html
- Homepage URL: https://tokenyet.github.io/my_translate/
- Support URL: https://tokenyet.github.io/my_translate/support.html

## Reviewer steps

1. Install the extension in Chrome 138 or newer on desktop. The default translation method is **On-device translation**.
2. Open a normal HTTP or HTTPS English article page.
3. Click the half-hidden **譯** button at the page edge. If Chrome needs a language model, wait for its download to complete.
4. Confirm that translated text appears below the original without entering an API Key.
5. Open the dark toolbar popup. Confirm that it can switch the available translation method, target language, and replacement mode, then enable the exact-hostname auto-translate rule. An AI provider appears here only after its API Key has been configured in settings.
6. Click the edge button again to restore the original page.
7. Optional AI-provider review: select OpenAI in settings, grant permission for the exact API origin, enter a working Key and model, then select **Test connection**.

Browser-internal pages such as `chrome://` and extension-store pages do not allow content-script execution.

# Support

## Before opening an issue

1. Confirm you are using Chrome 138 or newer for on-device translation, or configure OpenAI/OpenAI-compatible translation in settings.
2. Reload the extension and retry on a normal `http://` or `https://` page. Browser-internal and extension-store pages do not allow content scripts.
3. For on-device translation, click the page-edge translation button directly and allow Chrome time to download the requested language model.
4. For an AI provider, confirm the Base URL, API key, model, and requested origin permission.
5. Clear the translation cache from settings if you changed providers, language pairs, or model behavior.

The public troubleshooting guide is available at <https://tokenyet.github.io/my_translate/support.html>.

## Bug reports

Use the [bug report form](https://github.com/Tokenyet/my_translate/issues/new?template=bug_report.yml) and include the extension version, browser version, translation method, minimal reproduction steps, and the smallest useful error message.

Do not include API keys, private page text, account details, or sensitive URLs. Security vulnerabilities should not be filed as public issues; follow [SECURITY.md](SECURITY.md).

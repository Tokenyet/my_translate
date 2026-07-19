# Security Policy

## Supported versions

Security fixes are provided for the latest published version of My Translate. Older sideload builds may not receive backports.

## Reporting a vulnerability

Do not open a public issue or include credentials in logs. Use [GitHub private vulnerability reporting](https://github.com/Tokenyet/my_translate/security/advisories/new) and provide:

- The affected extension and browser versions.
- Reproduction steps and impact.
- Whether the issue involves host permissions, page-content access, API keys, provider requests, browser storage, or DOM injection.
- A minimal proof of concept with secrets and private page content removed.

Please allow time to investigate and prepare a coordinated fix before public disclosure.

## Security boundaries

My Translate runs a content script on normal HTTP and HTTPS pages so users can translate page text. Chrome's built-in translation stays on-device. If a user selects OpenAI or an OpenAI-compatible provider, eligible page text and the user-provided API key are sent directly to that configured endpoint. The extension has no developer-operated proxy, analytics, ads, or remotely executed code.

# Contributing

Thanks for helping improve My Translate. Keep changes focused and preserve the boundary between content discovery, translation engines, DOM rendering, and user-facing settings.

## Development setup

Use Node.js 22 or newer. From the repository root:

```powershell
npm ci
npm run check
```

Run `npm run check:full` for changes to DOM scanning, rendering, messaging, provider behavior, the floating button, popup, or options UI. Run `npm run package` to create the Chrome Web Store-compatible ZIP under `artifacts/`.

## Project rules

- Preserve one `TextUnit` ID per original element. Neighboring units may share AI context, but must render and restore independently.
- Keep site-specific selectors in `src/content/siteRules.ts`.
- Keep remote requests and credentials in the background service worker. Chrome's built-in Translator API remains in the document context where the platform exposes it.
- Do not broaden permissions, host access, stored data, or provider traffic without tests and matching privacy documentation.
- Never commit API keys, tokens, private page content, generated `dist/`, or `artifacts/` output.

## Pull requests

Explain the user-visible behavior, list validation commands, and call out permission, storage, provider, or privacy implications. Include screenshots or recordings for visible popup, options, floating-button, or translation-rendering changes. Use focused Conventional Commit subjects such as `feat:`, `fix:`, `test:`, and `docs:`.

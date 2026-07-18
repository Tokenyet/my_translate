# Repository Guidelines

## Project Structure & Module Organization

This repository builds a Manifest V3 Chrome/Edge translation extension with TypeScript and Vite. Runtime code lives in `src/`: `background/` handles provider requests, `content/` discovers and renders page text, `shared/` contains settings, cache, queue, and message types, and `popup/` and `options/` contain extension UI. Locale strings are under `_locales/`; icons are generated into `public/icons/`. Unit tests live in `tests/*.test.ts`. Architecture, site-rule, privacy, and store notes belong in `docs/`. Generated `dist/` and `artifacts/` output must not be hand-edited.

## Build, Test, and Development Commands

- `npm ci` installs the locked dependency set.
- `npm run dev` starts Vite for development.
- `npm run build` type-checks and creates the loadable `dist/` extension.
- `npm test` runs the Vitest unit suite once.
- `npm run lint` checks TypeScript and scripts with ESLint.
- `npm run check` runs lint, unit tests, icon generation, type-checking, and a production build.
- `npm run check:full` adds the Edge browser E2E test using a temporary profile and mock provider.
- `npm run package` creates the release ZIP in `artifacts/` from `dist/`.

Use `npm run check` before routine commits and `npm run check:full` for changes to DOM scanning, rendering, messaging, provider behavior, or browser UI.

## Coding Style & Naming Conventions

Follow the existing two-space indentation, single quotes, and semicolons. TypeScript is strict; keep public data shapes explicit and avoid weakening types. Use `camelCase` for functions and variables, `PascalCase` for classes/interfaces/types, and `UPPER_SNAKE_CASE` for module constants. Keep site-specific selectors in `src/content/siteRules.ts`, not in generic scanners or renderers. Run `npm run lint`; ESLint includes the recommended TypeScript rules and disables formatting conflicts through Prettier compatibility.

## Testing Guidelines

Name tests `<feature>.test.ts` and group behavior with descriptive `describe`/`test` labels. Add regression coverage for both expected and excluded DOM elements. Preserve one `TextUnit` ID per original element: batching may share context, but results must render and restore independently. No numeric coverage threshold is configured; prioritize provider parsing/errors, settings normalization, queue concurrency, DOM selection, renderer modes, and restoration.

## Commit & Pull Request Guidelines

History uses focused Conventional Commit subjects such as `feat:`, `test:`, and `docs:`. Keep implementation, validation/tooling, and documentation changes reviewable as separate commits when practical. Pull requests should explain user-visible behavior, list validation commands run, link relevant issues, and include screenshots or recordings for popup, options, floating-icon, or rendering changes. Call out new permissions, storage changes, provider traffic, or privacy implications explicitly.

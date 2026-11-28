# Money Tracker — notes for future iterations

Personal allowance/spending tracker. Read `README.md` for the user-facing picture and `docs/ANDROID.md` for APK build, release and signing.

## Two apps, one core

| | Laptop app | Phone app |
|---|---|---|
| Entry | `index.html` → `src/main.tsx` → `src/App.tsx` | `mobile/index.html` → `mobile/main.tsx` → `mobile/App.tsx` |
| Features | Dashboard, Expenses, Investments, Subscriptions | Home, Spending, Allowance, Settings (categories + backup). No investments/subscriptions, by request. Branded "monii" in the UI |
| Storage | `src/utils/storage.ts` (localStorage) | `mobile/store.ts` (`@capacitor/preferences` = Android SharedPreferences) |
| Vite config | `vite.config.ts` (port 5173) | `vite.mobile.config.ts` (port 5174, `base: './'`, out `dist-mobile/`) |
| Look | WunderUI-style light/dark, `src/styles.css` | melon.studio-inspired dark, `mobile/mobile.css` |

Shared and reused by the phone app (change with care, since it affects both): `src/types`, `src/utils/*`, `src/useToday.ts`, `src/components/{AllowanceForm,ExpenseForm,Field,Modal,Toast,DataBackup}.tsx`. The phone CSS styles those components' class names (`.field`, `.btn-*`, `.form-actions`, `dialog.modal`, `.backup`, `.toast`).

## Invariants

- Amounts are integer centavos, and dates are local `YYYY-MM-DD` strings. Weeks run Monday–Sunday.
- Categories are user-defined strings (`AppData.categories`, max 30 chars, "All" is reserved for the filter). `mergeCategories` in `storage.ts` rebuilds the list on every load/import: saved list (or `DEFAULT_CATEGORIES`) plus any category a record uses, so a record is never orphaned. The phone only lets you remove unused categories.
- Storage key `money-tracker-data-v1` and the `AppData` JSON shape are the same in both apps, so backups are interchangeable. The phone keeps imported investments/subscriptions untouched.
- Load and import always go through `validateData`. Unreadable data is stashed under `…-unreadable-<ts>`, never deleted.
- No network requests and no CDN fonts: fonts are bundled from `@fontsource*`. The original spec required offline/local-only.
- Every APK must be signed with the same key (`signing/`, git-ignored, plus GitHub secrets). A new key means users must uninstall, which loses their data.
- Never commit `Export folder/` or `*backup*.json` (the owner's real financial data) or `signing/`.

## Phone-specific behaviour

- `mobile/main.tsx` awaits `loadData()` before rendering because Preferences is async.
- The Android back button (`@capacitor/app`) closes the open sheet, then goes Home, then minimises the app.
- Export: `Filesystem.writeFile` to cache, then `Share.share`. In a plain browser it falls back to a download.
- Toasts render behind an open `<dialog>`, so the settings sheet closes itself before notifying, and category errors are shown inline.
- Deletes have no confirm dialog: the record is removed and the toast's `action` (Undo) puts it back. "Repeat last allowance" also offers Undo.
- "Save & add another": `ExpenseForm` reads `submitter.name === 'again'`, and App.tsx remounts the form via `key={saved}`, keeping the last date. It must stay *after* `FormActions` in the DOM: the keyboard's Enter/Go key presses the first submit button (this was a user-reported bug).
- Colour themes: palettes are `[data-theme='…']` blocks at the top of `mobile.css` (melon = default on `:root`), all components use role tokens (`--bg`, `--ink`, `--accent`, `--pos`, `--err`, …), never raw colours. `THEMES`/`loadTheme`/`saveTheme`/`applyTheme` in `store.ts`; the choice is its own Preferences key `monii-theme` (not in AppData, so backups don't carry it). `applyTheme` sets `<html data-theme>`, the theme-color meta, and the status-bar icon style from the palette's `color-scheme`. To add a theme: one CSS block + one `THEMES` entry.
- Preferences (Settings → preferences): `Prefs` in `store.ts`, own Preferences key `monii-prefs` (not in AppData, like the theme), every field validated on load. Carry-over uses `carryOver()` in `calculations.ts` (all weeks before this one, deficits included) and only changes the phone's Home numbers. Fonts: `<html data-font>` overrides `--font`; only Geist is bundled, the others are system stacks. Swipe: touch handlers on `<main>` (keyed by view so `.slide-next/prev` replays), ignored inside `.scroll`/inputs.
- Haptics: `buzz()` in App.tsx (`@capacitor/haptics`, errors swallowed).
- Fonts: hand-written `@font-face` rules at the top of `mobile.css` point into `node_modules/@fontsource*/files` (Latin + Latin-ext woff2 only; ₱ is in Latin-ext). Don't import the Fontsource CSS: it bundles every subset.
- The file input has no `accept`: Capacitor turns it into a MIME filter and Android often labels `.json` as octet-stream.
- Safe areas: `capacitor.config.ts` SystemBars `insetsHandling: 'css'`, and CSS uses `--safe-area-inset-*` with `env()` as a fallback.

## iPhone web app

- The same `mobile/` build is published to GitHub Pages (`.github/workflows/pages.yml`, every push to main) at `nathanlaborada.github.io/money-tracker/`. Users add it to the home screen from Safari.
- `mobile/public/` holds the manifest and `icon-180/192/512.png`.
- Offline: `vite.mobile.config.ts` generates `sw.js` with every built file; cache-first, `ignoreVary` (Vite's `crossorigin` scripts), keeps the previous version's cache for lazy plugin chunks. Lookups must hit this version's cache before `caches.match()`, which searches oldest-first (otherwise the first version installed is served forever). `main.tsx` registers it only outside Capacitor.
- Storage is Capacitor Preferences' web fallback (localStorage). Export uses `navigator.share` with a File when available, else a download.
- Status bar is `black-translucent` (white icons), so the light themes have white status-bar icons on iPhone.
- Preview the built version: launch config `money-tracker-web-build` (port 4174).

## Icons

One design everywhere: cream blackletter "m" (UnifrakturMaguntia, the wordmark font) on a red→black gradient. `scripts/icon.html` draws it (`?size=N&shape=square|rounded|circle|adaptive`); `bash scripts/render-icons.sh` (Git Bash, uses headless Edge) writes the iPhone PNGs and every Android mipmap. Android 8+ uses `mipmap-*/ic_launcher_foreground.png` as a full-bleed adaptive layer (glyph inside the 66dp safe zone). Splash screens are still Capacitor's defaults.

## Commands

`npm test` · `npx tsc` · `npm run dev:mobile` (preview at phone width) · `npm run build:mobile` · `npm run android:sync`. The APK is built only in CI (`.github/workflows/android.yml`). Tag `vX.Y.Z` to publish a Release.

## History

- 2026-11-29: phone preferences: allowance carry-over, Home allowance card, font choice, swipe between tabs.
- 2026-11-28: iPhone home-screen web app on GitHub Pages (offline service worker); new blackletter-"m" gradient icon on both platforms (replaced the peso coin); Enter key in the expense form now saves instead of "save & add another".
- 2026-10: laptop app (allowance, expenses, investments, subscriptions, backup).
- 2026-11-28: six colour themes in Settings (melon, greyscale, white, dark, cash, ube).
- 2026-11-27 (v1.1): renamed the UI to "monii"; custom categories (shared data model), category chips, Save & add another, repeat last allowance, daily pace, week-vs-last-week chart, search, undo deletes, haptics, trimmed fonts, Android 7 PNG icons (drawn by a System.Drawing script, not kept in the repo).
- 2026-11-27: Android phone app added (Capacitor 8, allowance + spending only, melon.studio-inspired UI, custom icon, signed CI builds, GitHub Releases). Moved `useToday` to `src/useToday.ts`; `DataBackup` gained optional `note`/`onExport` props and lost its `accept` filter.

## Ideas not done yet

A categories screen in the laptop app, renaming categories, the laptop app still loading Inter from Google Fonts (`src/styles.css` line 1), `npm audit` warnings (old Vite/Vitest), a test for `mobile/store.ts`, a Play Store listing (needs the owner's developer account), an iOS build, investments/subscriptions on the phone, and removing the `INTERNET` permission (the app doesn't need it, but this hasn't been tested on a device).

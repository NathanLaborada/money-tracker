# Money Tracker

A personal allowance and spending tracker. It comes as an **Android app** (allowance and spending only) and a **laptop web app** (which also has investments and subscriptions). All data stays on your own device: no accounts, no cloud, no network requests.

<p>
  <img src="docs/screenshots/phone-home.jpg" alt="Phone app home: money left this week, daily pace, this week against last week" width="240">
  <img src="docs/screenshots/phone-spending.jpg" alt="Phone app spending list filtered by week and category" width="240">
  <img src="docs/screenshots/phone-add-expense.jpg" alt="Phone app add-expense sheet with category chips" width="240">
</p>

![Laptop dashboard: money left this week with a progress bar, weekly and monthly spending, recent activity](docs/screenshots/laptop-dashboard.jpg)

<sub>All screenshots use made-up sample data (see [Try it with sample data](#try-it-with-sample-data)).</sub>

## Why

I wanted to see how much of my weekly allowance is left without handing my spending to a finance app's servers. The laptop version came first. The phone app keeps only the parts I use every day (log allowance, log spending, see what's left this week) and gives them a darker, more editorial look inspired by [melon.studio](https://melon.studio/).

## Features

**Phone app (Android APK), "monii"**
- Home screen: money left this week (Monday–Sunday) and how much that is per day for the days left, spent this week and this month, a day-by-day chart against last week, spending by category, recent activity
- Quick logging: tap a category chip, **Save & add another** for several expenses in a row, and one tap to **repeat last allowance**
- Deletes happen right away with an **Undo** button instead of an "Are you sure?" dialog
- Six colour themes (Settings → colours): Melon (the original red), Greyscale, White, Dark, Cash (green) and Ube (purple)
- Your own categories (Settings → categories). Categories still in use can't be removed
- **Profiles** (Settings → profiles): separate wallets such as Main and GCash, each with its own records, categories and balance, all stored on the phone. Switch with one tap; a profile other than Main can be deleted (with Undo). Backups export and import the open profile
- **Carry-over**, per profile: off, or leftover allowance (and overspending) from the last 2 weeks, month, year or all time. All time turns Home into a running balance, handy for a GCash profile
- Settings → preferences: an allowance card on Home, swipe left/right between tabs, and a font choice (Geist, System, Serif, Mono)
- Spending list with search, filtered by week, month or all time, and by category
- Saved on the phone. **Settings → Export backup** sends a JSON file through the Android share sheet (Drive, Files, email…). Import brings one back
- Works offline: fonts and everything else are bundled into the APK. Light vibration on save and delete

**Laptop app (browser, `localhost` only)**
- Dashboard with money left this week, weekly and monthly spending, recent activity and allowance history
- Expenses filtered by week, month, a custom date range or all time, and by category
- Investments with a pie chart of where your money went, and subscriptions with due dates, overdue warnings and one-click "Mark paid" (records the expense and moves the due date)
- Works offline too: its font is bundled, so it makes no network requests
- The backup files are the same format in both apps, so you can move data between phone and laptop

<details>
<summary>More laptop screenshots</summary>

![Expenses page with period and category filters](docs/screenshots/laptop-expenses.jpg)
![Investments page with distribution chart](docs/screenshots/laptop-investments.jpg)
![Subscriptions page with due-date status](docs/screenshots/laptop-subscriptions.jpg)

</details>

## Install the phone app

1. Open the [**Releases**](../../releases/latest) page on your Android phone and download **MoneyTracker.apk**.
2. Open the file. If Android asks, allow your browser or file manager to **install unknown apps**.
3. Tap **Install**, then open **Money Tracker**.

Updates install over the old version and keep your data, because every release is signed with the same key.

> **Your data lives only on that phone.** Uninstalling the app or clearing its storage deletes it. Use **settings ↗ → Export backup** now and then and keep the file somewhere safe.

## Install on iPhone

iPhones can't install APKs, so the same app is published as a website that you add to your home screen:

1. Open **https://nathanlaborada.github.io/money-tracker/** in **Safari**.
2. Tap **Share** → **Add to Home Screen** → **Add**.
3. Open **monii** from the home screen. After the first open it works offline.

It updates by itself: a new version downloads in the background and appears the next time you open the app. Only the app's code comes from the website. Your records are saved on the iPhone and never uploaded.

> Use the home-screen icon, not a Safari tab: Safari may clear a website's data if it isn't opened for a few weeks, but not a home-screen app's. Deleting the icon deletes the data, so export a backup now and then (**Export backup** opens the share sheet → **Save to Files**).

## Run the laptop app (Windows)

Prerequisite: [Node.js LTS](https://nodejs.org). In PowerShell, inside this folder:

```powershell
npm install
```

```powershell
npm run dev
```

Then open **http://localhost:5173**. Stop it with **Ctrl + C**. Your records stay in the browser after you stop it.

### Try it with sample data

To look around without typing anything in, generate a made-up backup (dates are relative to today) and import it with **Import backup** in either app:

```powershell
node scripts/sample-data.mjs > sample-backup.json
```

Importing replaces what is already there, so try it in a browser where you have no real data, or export a backup first. `*backup*.json` is git-ignored, so the file won't be committed.

### Things to know about the laptop app's storage

- Data is saved **per browser and per address**. Always use the same browser and exactly **http://localhost:5173** (`127.0.0.1:5173` has separate data).
- If port 5173 is busy, `npm run dev` stops instead of switching ports, because a different port would show empty data.
- **Clearing browser history, cookies or site data deletes your records.** Private windows don't keep data. Export a backup regularly.
- If saved data is damaged, the app skips the bad records, shows a warning, and keeps a copy of the original instead of deleting it.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Laptop app at http://localhost:5173 |
| `npm run dev:mobile` | Phone app in the browser at http://localhost:5174 (use the browser's phone view) |
| `npm test` | Unit tests for the date, money, totals and backup-validation logic |
| `npm run build` | Type-check and build the laptop app into `dist/` |
| `npm run build:mobile` | Type-check and build the phone app into `dist-mobile/` |
| `npm run android:sync` | Build the phone app and copy it into the `android/` project |

The APK itself is built by GitHub Actions. See [docs/ANDROID.md](docs/ANDROID.md) for how releases and app signing work. The iPhone website is rebuilt and published on every push to `main` (`.github/workflows/pages.yml`).

## How it works

Both apps share the same tested core in `src/utils/`:

- **Money** is stored as whole centavos (₱12.50 → `1250`), so totals never have floating-point rounding errors.
- **Dates** are local `YYYY-MM-DD` strings. Weeks run Monday to Sunday.
- **Remaining this week** = allowance dated this week − expenses dated this week. Unused allowance does not carry over (on the phone each profile can carry over leftover money, or overspending, from the last 2 weeks, month, year or all time; the window is widened to whole weeks), and investments are never subtracted.
- **Loading and importing** validate every record and skip broken or duplicate ones instead of crashing.

The phone app (`mobile/`) is the same React code wrapped by [Capacitor](https://capacitorjs.com/) into a native Android app. It reuses the laptop app's forms, validation and backup logic, and swaps browser localStorage for Android SharedPreferences (`@capacitor/preferences`), which the system doesn't clear the way it can clear WebView storage.

```
src/                 Laptop app + shared core
  utils/             currency, dates, calculations, storage/validation (+ tests)
  components/        Forms, tables, modal, toast, backup (forms/modal/backup reused by the phone app)
  pages/             Dashboard, Expenses, Investments, Subscriptions
mobile/              Phone app: App.tsx (screens), store.ts (phone storage + share), mobile.css (look)
android/             Native Android project generated by Capacitor (signing + icon customised)
.github/workflows/   android.yml builds the signed APK and publishes Releases
```

## Tech stack

React 18, TypeScript, Vite, Vitest, Recharts (laptop), Capacitor 8 (Android), Geist and UnifrakturMaguntia fonts (bundled via Fontsource).

## Known limitations

- No native iOS app: iPhones use the home-screen web app described above.
- The phone app has no investments or subscriptions screens. Records imported from a laptop backup are kept and exported again, just not shown.
- Categories can only be added or removed on the phone. The laptop app shows custom categories that arrive through a backup, but has no screen to manage them.
- No sync between devices. Move data with Export and Import backup.

## License

MIT — see [LICENSE](LICENSE).

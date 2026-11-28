// Phone storage. Data lives in Android SharedPreferences (via @capacitor/preferences), which the OS
// does not clear like WebView localStorage. Same JSON shape and validation as the laptop app, so
// backups move freely between the two.
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Preferences } from '@capacitor/preferences';
import { Share } from '@capacitor/share';
import type { AppData } from '../src/types';
import { todayISO } from '../src/utils/dateUtils';
import { emptyData, exportBackup, validateData } from '../src/utils/storage';

const KEY = 'money-tracker-data-v1';

export async function loadData(): Promise<{ data: AppData; warning: string | null }> {
  let raw: string | null;
  try {
    raw = (await Preferences.get({ key: KEY })).value;
  } catch {
    return { data: emptyData(), warning: 'Phone storage is unavailable, so changes will not be saved.' };
  }
  if (raw === null) return { data: emptyData(), warning: null };

  let result = null;
  try {
    result = validateData(JSON.parse(raw));
  } catch {
    // Invalid JSON, handled below.
  }
  if (!result || result.skipped > 0) {
    // Keep the original so nothing is silently lost.
    await Preferences.set({ key: `${KEY}-unreadable-${Date.now()}`, value: raw }).catch(() => {});
    return result
      ? { data: result.data, warning: `${result.skipped} damaged record(s) were skipped. A copy of the original was kept.` }
      : { data: emptyData(), warning: 'Saved data could not be read, so the app started empty. A copy was kept.' };
  }
  return { data: result.data, warning: null };
}

export async function saveData(data: AppData): Promise<boolean> {
  try {
    await Preferences.set({ key: KEY, value: JSON.stringify(data) });
    return true;
  } catch {
    return false;
  }
}

/** Phone: writes the backup to the app cache and opens the share sheet (Drive, Files, Gmail…).
 *  Browser: the share sheet where supported (iPhone home-screen app), otherwise a download. */
export async function shareBackup(data: AppData): Promise<void> {
  const name = `money-tracker-backup-${todayISO()}.json`;
  const json = exportBackup(data);
  if (!Capacitor.isNativePlatform()) {
    const file = new File([json], name, { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file] });
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: name });
    a.click();
    URL.revokeObjectURL(url);
    return;
  }
  const { uri } = await Filesystem.writeFile({ path: name, data: json, directory: Directory.Cache, encoding: Encoding.UTF8 });
  await Share.share({ title: 'Money Tracker backup', files: [uri] });
}

// ---- Colour themes -------------------------------------------------------------------
// Palettes live in mobile.css ([data-theme='…']). Stored separately from AppData so backups stay
// interchangeable with the laptop app.

export const THEMES = [
  { id: 'melon', label: 'Melon' },
  { id: 'greyscale', label: 'Greyscale' },
  { id: 'white', label: 'White' },
  { id: 'dark', label: 'Dark' },
  { id: 'cash', label: 'Cash' },
  { id: 'ube', label: 'Ube' },
] as const;
export type ThemeId = (typeof THEMES)[number]['id'];

const THEME_KEY = 'monii-theme';
const isTheme = (v: unknown): v is ThemeId => THEMES.some((t) => t.id === v);

export async function loadTheme(): Promise<ThemeId> {
  const value = (await Preferences.get({ key: THEME_KEY }).catch(() => null))?.value;
  return isTheme(value) ? value : 'melon';
}

export const saveTheme = (id: ThemeId) => Preferences.set({ key: THEME_KEY, value: id }).catch(() => {});

/** Switches the palette, the browser theme colour and the Android status/nav bar icon colour. */
export function applyTheme(id: ThemeId) {
  const root = document.documentElement;
  root.dataset.theme = id;
  const css = getComputedStyle(root);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', css.getPropertyValue('--bg').trim());
  // Light palette → dark icons, dark palette → light icons.
  const style = css.colorScheme === 'light' ? SystemBarsStyle.Light : SystemBarsStyle.Dark;
  if (Capacitor.isNativePlatform()) SystemBars.setStyle({ style }).catch(() => {});
}

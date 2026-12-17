// Phone storage. Data lives in Android SharedPreferences (via @capacitor/preferences), which the OS
// does not clear like WebView localStorage. Same JSON shape and validation as the laptop app, so
// backups move freely between the two.
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Preferences } from '@capacitor/preferences';
import { Share } from '@capacitor/share';
import type { AppData } from '../src/types';
import type { CarryPeriod } from '../src/utils/calculations';
import { todayISO } from '../src/utils/dateUtils';
import { emptyData, exportBackup, validateData } from '../src/utils/storage';

const KEY = 'money-tracker-data-v1';
/** Main keeps the original key, so existing installs and laptop-style backups are untouched. */
const dataKey = (profile: string) => (profile === MAIN ? KEY : `${KEY}-profile-${profile}`);

export async function loadData(profile: string): Promise<{ data: AppData; warning: string | null }> {
  const key = dataKey(profile);
  let raw: string | null;
  try {
    raw = (await Preferences.get({ key })).value;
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
    await Preferences.set({ key: `${key}-unreadable-${Date.now()}`, value: raw }).catch(() => {});
    return result
      ? { data: result.data, warning: `${result.skipped} damaged record(s) were skipped. A copy of the original was kept.` }
      : { data: emptyData(), warning: 'Saved data could not be read, so the app started empty. A copy was kept.' };
  }
  return { data: result.data, warning: null };
}

export async function saveData(data: AppData, profile: string): Promise<boolean> {
  try {
    await Preferences.set({ key: dataKey(profile), value: JSON.stringify(data) });
    return true;
  } catch {
    return false;
  }
}

// ---- Profiles ------------------------------------------------------------------------
// Separate wallets (Main, GCash, …), each with its own AppData under its own key. The list is
// stored apart from AppData, so a backup is always one profile's data in the laptop-compatible shape.

export const MAIN = 'main';
export const MAX_PROFILE_NAME = 24;

export const CARRY_PERIODS: { id: CarryPeriod; label: string; span: string }[] = [
  { id: 'off', label: 'Off', span: '' },
  { id: '2w', label: '2 weeks', span: 'the last 2 weeks' },
  { id: 'month', label: 'Month', span: 'the last month' },
  { id: 'year', label: 'Year', span: 'the last year' },
  { id: 'all', label: 'All time', span: 'every earlier week' },
];

export interface Profile {
  id: string;
  name: string;
  carry: CarryPeriod; // per profile: a GCash wallet wants its all-time balance, an allowance maybe not
}
export interface Profiles {
  active: string;
  list: Profile[];
}

const PROFILES_KEY = 'monii-profiles';
const isCarry = (v: unknown): v is CarryPeriod => CARRY_PERIODS.some((c) => c.id === v);

export async function loadProfiles(): Promise<Profiles> {
  const get = async (key: string) => {
    try {
      return JSON.parse((await Preferences.get({ key })).value ?? 'null');
    } catch {
      return null; // unreadable: fall back below
    }
  };
  const saved = await get(PROFILES_KEY);
  const list: Profile[] = [];
  for (const p of Array.isArray(saved?.list) ? saved.list : []) {
    const name = typeof p?.name === 'string' ? p.name.trim().slice(0, MAX_PROFILE_NAME) : '';
    if (typeof p?.id === 'string' && p.id && name && !list.some((x) => x.id === p.id)) {
      list.push({ id: p.id, name, carry: isCarry(p.carry) ? p.carry : 'off' });
    }
  }
  if (!list.some((p) => p.id === MAIN)) {
    // First run after this update: the old on/off carry-over preference becomes Main's period.
    const legacy = (await get(PREFS_KEY))?.carryOver === true;
    list.unshift({ id: MAIN, name: 'Main', carry: legacy ? 'all' : 'off' });
  }
  return { active: list.some((p) => p.id === saved?.active) ? saved.active : MAIN, list };
}

export const saveProfiles = (p: Profiles) => Preferences.set({ key: PROFILES_KEY, value: JSON.stringify(p) }).catch(() => {});

export const removeProfileData = (profile: string) => Preferences.remove({ key: dataKey(profile) }).catch(() => {});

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

// ---- Preferences ---------------------------------------------------------------------
// Display choices only, kept out of AppData (like the theme) so backups stay laptop-compatible.
// Fonts: Geist is bundled; the others are the phone's own fonts, so nothing is downloaded.

export const FONTS = [
  { id: 'geist', label: 'Geist' },
  { id: 'system', label: 'System' },
  { id: 'serif', label: 'Serif' },
  { id: 'mono', label: 'Mono' },
] as const;
export type FontId = (typeof FONTS)[number]['id'];

export interface Prefs {
  allowanceCard: boolean; // allowance panel on Home
  swipe: boolean; // swipe left/right to change tabs
  font: FontId;
}
export const DEFAULT_PREFS: Prefs = { allowanceCard: false, swipe: true, font: 'geist' };

const PREFS_KEY = 'monii-prefs';

export async function loadPrefs(): Promise<Prefs> {
  const raw = (await Preferences.get({ key: PREFS_KEY }).catch(() => null))?.value;
  let saved: Record<string, unknown> = {};
  try {
    saved = JSON.parse(raw ?? '{}') ?? {};
  } catch {
    // Unreadable prefs: fall back to defaults.
  }
  const flag = (k: 'allowanceCard' | 'swipe') => (typeof saved[k] === 'boolean' ? (saved[k] as boolean) : DEFAULT_PREFS[k]);
  return {
    allowanceCard: flag('allowanceCard'),
    swipe: flag('swipe'),
    font: FONTS.some((f) => f.id === saved.font) ? (saved.font as FontId) : DEFAULT_PREFS.font,
  };
}

export const savePrefs = (p: Prefs) => Preferences.set({ key: PREFS_KEY, value: JSON.stringify(p) }).catch(() => {});

/** Font stacks are [data-font='…'] rules in mobile.css. */
export const applyFont = (id: FontId) => void (document.documentElement.dataset.font = id);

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

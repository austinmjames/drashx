import { DEFAULT_COVERAGE,parseCoverage,readCoverage,type ReaderCoveragePrefs } from "./reader-coverage";
/**
 * Reader settings. Visitors keep them in localStorage. A signed-in account
 * also stores the same object on `profiles.reader_prefs`. Nothing here writes
 * scripture.
 */

export const READER_PREFS_STORAGE_KEY = "drashx-reader-prefs";
const LEGACY_SHOW_KEY = "drashx-reader-layout";

export const FONT_SCALES = [0.875, 1, 1.125, 1.25, 1.4375] as const;

export const FONT_STEP_LABELS = ["Compact", "Default", "Comfortable", "Large", "Extra large"] as const;

export type FontStep = 0 | 1 | 2 | 3 | 4;
export const THEME_PREFERENCES = ["light", "sepia", "dark", "system"] as const;
export type ThemePreference = (typeof THEME_PREFERENCES)[number];
export type ReaderLayout = "side" | "stacked";
export type ReaderShow = "both" | "original" | "translation";

export type ReaderPrefs = {
  theme: ThemePreference;
  layout: ReaderLayout;
  show: ReaderShow;
  fontStep: FontStep;
  /** Null matches the reading size. */
  originalFontStep: FontStep | null;
  vowels: boolean;
  cantillation: boolean;
  coverage:ReaderCoveragePrefs;
};

export const DEFAULT_READER_PREFS: ReaderPrefs = {
  theme: "system",
  layout: "side",
  show: "both",
  fontStep: 1,
  originalFontStep: null,
  vowels: true,
  cantillation: true,
  coverage:DEFAULT_COVERAGE,
};

const THEMES = new Set<ThemePreference>(THEME_PREFERENCES);
const LAYOUTS = new Set<ReaderLayout>(["side", "stacked"]);
const SHOWS = new Set<ReaderShow>(["both", "original", "translation"]);

function isFontStep(value: unknown): value is FontStep {
  return value === 0 || value === 1 || value === 2 || value === 3 || value === 4;
}

function parsePrefs(raw: string | null, legacyShow: string | null): ReaderPrefs {
  let parsed: unknown = null;
  if (raw) {
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = null;
    }
  }
  const record = typeof parsed === "object" && parsed !== null ? (parsed as Record<string, unknown>) : {};
  const legacy = legacyShow === "original" || legacyShow === "translation" || legacyShow === "both" ? legacyShow : null;
  const show = SHOWS.has(record.show as ReaderShow) ? (record.show as ReaderShow) : (legacy ?? DEFAULT_READER_PREFS.show);
  return {
    theme: THEMES.has(record.theme as ThemePreference) ? (record.theme as ThemePreference) : DEFAULT_READER_PREFS.theme,
    layout: LAYOUTS.has(record.layout as ReaderLayout) ? (record.layout as ReaderLayout) : DEFAULT_READER_PREFS.layout,
    show,
    fontStep: isFontStep(record.fontStep) ? record.fontStep : DEFAULT_READER_PREFS.fontStep,
    originalFontStep: isFontStep(record.originalFontStep) ? record.originalFontStep : null,
    vowels: typeof record.vowels === "boolean" ? record.vowels : DEFAULT_READER_PREFS.vowels,
    cantillation: typeof record.cantillation === "boolean" ? record.cantillation : DEFAULT_READER_PREFS.cantillation,
    coverage:readCoverage(record.coverage),
  };
}

let cacheRaw = "";
let cache = DEFAULT_READER_PREFS;

export function getReaderPrefs(): ReaderPrefs {
  if (typeof window === "undefined") return DEFAULT_READER_PREFS;
  const raw = window.localStorage.getItem(READER_PREFS_STORAGE_KEY);
  const legacy = window.localStorage.getItem(LEGACY_SHOW_KEY);
  const signature = `${raw ?? ""}\n${legacy ?? ""}`;
  if (signature === cacheRaw) return cache;
  cacheRaw = signature;
  cache = parsePrefs(raw, legacy);
  return cache;
}

function emit() {
  window.dispatchEvent(new Event("drashx-reader-prefs"));
}

export function subscribeReaderPrefs(onChange: () => void) {
  window.addEventListener("drashx-reader-prefs", onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener("drashx-reader-prefs", onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function prefsAreDark(prefs: ReaderPrefs, prefersDark: boolean): boolean {
  if (prefs.theme === "dark") return true;
  if (prefs.theme === "light" || prefs.theme === "sepia") return false;
  return prefersDark;
}

export function applyReaderPrefs(prefs: ReaderPrefs) {
  const root = document.documentElement;
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const dark = prefsAreDark(prefs, prefersDark);
  root.dataset.theme = prefs.theme === "sepia" ? "sepia" : dark ? "dark" : "light";
  root.classList.toggle("dark", dark);
  root.style.colorScheme = dark ? "dark" : "light";
  const reading = FONT_SCALES[prefs.fontStep];
  const original = prefs.originalFontStep == null ? reading : FONT_SCALES[prefs.originalFontStep];
  root.style.setProperty("--reader-scale", String(reading));
  root.style.setProperty("--reader-original-scale", String(original));
}

export function updateReaderPrefs(patch: Partial<ReaderPrefs>) {
  writeReaderPrefs({ ...getReaderPrefs(), ...patch });
}

/** A stored profile value, or null when the account has no saved settings. */
export function readerPrefsFromStored(value: unknown): ReaderPrefs | null {
  if (value == null) return null;
  if (typeof value !== "object" || Array.isArray(value)) return null;
  return parsePrefs(JSON.stringify(value), null);
}

/** A phone keeps its own copy. Tablets share the computer's, because they get the same layouts. */
export type ReaderDevice = "phone" | "computer";
export type AccountReaderPrefs = Record<ReaderDevice, ReaderPrefs>;

/** By the screen, not the window, so a narrow window or a turned phone stays the same device. */
export function readerDevice(): ReaderDevice {
  return Math.min(window.screen.width, window.screen.height) < 768 ? "phone" : "computer";
}

/**
 * The saved object holds the computer's settings, plus the phone's under
 * `phone`. An older save has no `phone`, so both devices start from it, and an
 * older version of the site can still read a newer save.
 */
export function accountReaderPrefs(value: unknown): AccountReaderPrefs | null {
  const computer = readerPrefsFromStored(value);
  if (!computer) return null;
  return { computer, phone: readerPrefsFromStored((value as Record<string, unknown>).phone) ?? computer };
}

/** Replace one device's settings and leave the other's as they were. */
export function withDevicePrefs(stored: unknown, device: ReaderDevice, prefs: ReaderPrefs): ReaderPrefs & { phone: ReaderPrefs } {
  const both = accountReaderPrefs(stored) ?? { computer: prefs, phone: prefs };
  const next = { ...both, [device]: prefs };
  return { ...next.computer, phone: next.phone };
}

/** Validate a complete API write without silently replacing invalid input. */
export function parseReaderPrefsInput(value: unknown, legacyCoverage:ReaderCoveragePrefs=DEFAULT_COVERAGE): ReaderPrefs | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  const keys = Object.keys(DEFAULT_READER_PREFS).filter(k=>k!=="coverage");
  const hasCoverage=Object.hasOwn(row,"coverage");
  if (Object.keys(row).length !== keys.length+(hasCoverage?1:0) || !keys.every((key) => Object.hasOwn(row,key))) return null;
  const coverage=hasCoverage?parseCoverage(row.coverage):legacyCoverage;
  if(!coverage)return null;
  if (!THEMES.has(row.theme as ThemePreference)
    || !LAYOUTS.has(row.layout as ReaderLayout)
    || !SHOWS.has(row.show as ReaderShow)
    || !isFontStep(row.fontStep)
    || (row.originalFontStep !== null && !isFontStep(row.originalFontStep))
    || typeof row.vowels !== "boolean"
    || typeof row.cantillation !== "boolean") return null;
  return {
    theme: row.theme as ThemePreference,
    layout: row.layout as ReaderLayout,
    show: row.show as ReaderShow,
    fontStep: row.fontStep,
    originalFontStep: row.originalFontStep,
    vowels: row.vowels,
    cantillation: row.cantillation,
    coverage,
  };
}

export function sameReaderPrefs(a: ReaderPrefs, b: ReaderPrefs): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * Signed-in sync. A saved account object replaces this browser. An account
 * with nothing saved yet keeps the browser settings and should upload them.
 */
export function resolveAccountPrefs(local: ReaderPrefs, remote: ReaderPrefs | null) {
  if (!remote) return { prefs: local, useRemote: false, shouldUpload: true };
  return { prefs: remote, useRemote: true, shouldUpload: false };
}

export function writeReaderPrefs(prefs: ReaderPrefs) {
  if (typeof window === "undefined") return;
  const json = JSON.stringify(prefs);
  cache = prefs;
  cacheRaw = `${json}\n${window.localStorage.getItem(LEGACY_SHOW_KEY) ?? ""}`;
  window.localStorage.setItem(READER_PREFS_STORAGE_KEY, json);
  applyReaderPrefs(prefs);
  emit();
}

/** Blocking head script. Theme and type size are set before first paint. */
export function readerPrefsInitScript(): string {
  const key = JSON.stringify(READER_PREFS_STORAGE_KEY);
  const scales = JSON.stringify(FONT_SCALES);
  return `(function(){try{var key=${key};var scales=${scales};var raw=localStorage.getItem(key);var prefs=null;if(raw){try{prefs=JSON.parse(raw);}catch(e){prefs=null;}}var theme=prefs&&(prefs.theme==="light"||prefs.theme==="sepia"||prefs.theme==="dark"||prefs.theme==="system")?prefs.theme:"system";var dark=theme==="dark"||(theme==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches);var root=document.documentElement;root.dataset.theme=theme==="sepia"?"sepia":dark?"dark":"light";root.classList.toggle("dark",dark);root.style.colorScheme=dark?"dark":"light";function step(value,fallback){return Number.isInteger(value)&&value>=0&&value<scales.length?value:fallback;}var pane=Number(localStorage.getItem("drashx:reader-pane"));if(pane>=25&&pane<=60)root.style.setProperty("--studio-pane",pane+"%");[["drashx:reader-pane-split","--studio-pane-split"],["drashx:reader-research","--studio-research"]].forEach(function(one){var part=Number(localStorage.getItem(one[0]));if(part>=18&&part<=34)root.style.setProperty(one[1],part+"%");});if(localStorage.getItem("drashx:reader-columns")==="3")root.dataset.readerColumns="3";if(localStorage.getItem("drashx:reader-panel-open")==="0")root.dataset.readerPanel="closed";var font=step(prefs&&prefs.fontStep,1);var separate=prefs&&Number.isInteger(prefs.originalFontStep)?prefs.originalFontStep:font;root.style.setProperty("--reader-scale",String(scales[font]));root.style.setProperty("--reader-original-scale",String(scales[separate]));}catch(e){}})();`;
}

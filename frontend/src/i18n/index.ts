// UI language selection. English is the source language of the components;
// other locales are applied at runtime by the DOM translator (translator.ts).
// The choice is per-browser (localStorage), like the theme.

export type Locale = 'en' | 'zh-TW';

export const LOCALES: { value: Locale; label: string }[] = [
  { value: 'en', label: 'English' },
  { value: 'zh-TW', label: '繁體中文' },
];

const STORAGE_KEY = 'msm-locale';

export function currentLocale(): Locale {
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(STORAGE_KEY);
  } catch {
    /* storage unavailable — fall through to the browser language */
  }
  if (stored === 'en' || stored === 'zh-TW') return stored;
  return navigator.language.toLowerCase().startsWith('zh') ? 'zh-TW' : 'en';
}

/** Persist the choice and reload, so every view re-renders from its source strings. */
export function setLocale(locale: Locale) {
  localStorage.setItem(STORAGE_KEY, locale);
  window.location.reload();
}

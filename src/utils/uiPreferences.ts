/* Gestionnaire strict de cookies navigateur réservé exclusivement aux préférences d'interface autorisées :
   thème (clair/sombre), mode lecture, taille de texte, langue d'interface et consentement cookies. */

import { SupportedLanguage } from '../types/editorial';

export type ThemeChoice = 'clair' | 'sombre';
export type FontSizeChoice = 'sm' | 'md' | 'lg';
export type CookieConsentChoice = 'pending' | 'all' | 'essential';
export type LanguageChoice = SupportedLanguage;

const COOKIE_PREFIX = 'lm_pref_';
const MAX_AGE_ONE_YEAR = 60 * 60 * 24 * 365;

export function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${escaped}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

function writePreferenceCookie(key: string, value: string): void {
  if (typeof document === 'undefined') return;
  const secureFlag = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${COOKIE_PREFIX}${key}=${encodeURIComponent(
    value
  )}; Path=/; Max-Age=${MAX_AGE_ONE_YEAR}; SameSite=Lax${secureFlag}`;
}

export function normalizeLanguageCode(raw?: string | null): LanguageChoice {
  const base = (raw || 'fr').split('-')[0].toLowerCase();
  if (base === 'en' || base === 'es' || base === 'ht') return base;
  return 'fr';
}

export function getUiPreferences(): {
  theme: ThemeChoice;
  readingMode: boolean;
  fontSize: FontSizeChoice;
  cookieConsent: CookieConsentChoice;
  language: LanguageChoice | null;
} {
  const rawTheme = readCookie(`${COOKIE_PREFIX}theme`);
  const rawReading = readCookie(`${COOKIE_PREFIX}reading_mode`);
  const rawFont = readCookie(`${COOKIE_PREFIX}font_size`);
  const rawConsent = readCookie(`${COOKIE_PREFIX}cookie_consent`);
  const rawLang = readCookie(`${COOKIE_PREFIX}lang`);

  const parsedLang: LanguageChoice | null =
    rawLang === 'fr' || rawLang === 'en' || rawLang === 'es' || rawLang === 'ht' ? rawLang : null;

  return {
    theme: rawTheme === 'sombre' ? 'sombre' : 'clair',
    readingMode: rawReading === '1',
    fontSize: rawFont === 'sm' || rawFont === 'lg' ? rawFont : 'md',
    cookieConsent:
      rawConsent === 'all' || rawConsent === 'essential' ? rawConsent : 'pending',
    language: parsedLang,
  };
}

export function saveThemePreference(theme: ThemeChoice): void {
  writePreferenceCookie('theme', theme);
}

export function saveReadingModePreference(enabled: boolean): void {
  writePreferenceCookie('reading_mode', enabled ? '1' : '0');
}

export function saveFontSizePreference(size: FontSizeChoice): void {
  writePreferenceCookie('font_size', size);
}

export function saveCookieConsentPreference(consent: CookieConsentChoice): void {
  writePreferenceCookie('cookie_consent', consent);
}

export function saveLanguagePreference(language: LanguageChoice): void {
  writePreferenceCookie('lang', language);
}

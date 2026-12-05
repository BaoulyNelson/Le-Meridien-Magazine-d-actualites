/* Utilitaires de formatage multilingue, taille de fichiers, calcul SEO et export */
import { SupportedLanguage } from '../types/editorial';

const LOCALE_MAP: Record<SupportedLanguage, string> = {
  fr: 'fr-FR',
  en: 'en-US',
  es: 'es-ES',
  ht: 'ht-HT',
};

const HT_WEEKDAYS = ['dimanch', 'lendi', 'madi', 'mèkredi', 'jedi', 'vandredi', 'samdi'];
const HT_MONTHS = [
  'janvye',
  'fevriye',
  'mas',
  'avril',
  'me',
  'jen',
  'jiyè',
  'out',
  'septanm',
  'oktòb',
  'novanm',
  'desanm',
];

export function formatRelativeTime(isoDate: string, lang: SupportedLanguage = 'fr'): string {
  const now = Date.now();
  const then = new Date(isoDate).getTime();
  if (Number.isNaN(then)) return isoDate;
  const diffMin = Math.max(1, Math.floor((now - then) / 60000));
  if (diffMin < 60) {
    if (lang === 'en') return `${diffMin} min ago`;
    if (lang === 'es') return `hace ${diffMin} min`;
    if (lang === 'ht') return `sa gen ${diffMin} min`;
    return `il y a ${diffMin} min`;
  }
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) {
    if (lang === 'en') return `${diffHours} h ago`;
    if (lang === 'es') return `hace ${diffHours} h`;
    if (lang === 'ht') return `sa gen ${diffHours} èdtan`;
    return `il y a ${diffHours} h`;
  }
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) {
    if (lang === 'en') return 'yesterday';
    if (lang === 'es') return 'ayer';
    if (lang === 'ht') return 'yè';
    return 'hier';
  }
  if (diffDays < 7) {
    if (lang === 'en') return `${diffDays}d ago`;
    if (lang === 'es') return `hace ${diffDays} d`;
    if (lang === 'ht') return `sa gen ${diffDays} jou`;
    return `il y a ${diffDays} j`;
  }
  return formatFrenchDate(isoDate, false, lang);
}

export function formatFrenchDate(
  isoDate: string,
  includeTime = false,
  lang: SupportedLanguage = 'fr'
): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  const locale = LOCALE_MAP[lang] || 'fr-FR';
  const formatted =
    lang === 'ht'
      ? `${date.getDate()} ${HT_MONTHS[date.getMonth()]} ${date.getFullYear()}`
      : new Intl.DateTimeFormat(locale, {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        }).format(date);
  if (!includeTime) return formatted;
  const time = new Intl.DateTimeFormat(lang === 'ht' ? 'fr-FR' : locale, {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
  if (lang === 'en') return `${formatted} at ${time}`;
  if (lang === 'es') return `${formatted} a las ${time}`;
  if (lang === 'ht') return `${formatted} a ${time}`;
  return `${formatted} à ${time}`;
}

export function formatTodayHeader(lang: SupportedLanguage = 'fr'): string {
  const now = new Date();
  if (lang === 'ht') {
    return `${HT_WEEKDAYS[now.getDay()]} ${now.getDate()} ${HT_MONTHS[now.getMonth()]} ${now.getFullYear()}`;
  }
  const locale = LOCALE_MAP[lang] || 'fr-FR';
  return new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(now);
}

export function slugifyFrench(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function formatNumberFr(value: number, lang: SupportedLanguage = 'fr'): string {
  const locale = lang === 'ht' ? 'fr-FR' : LOCALE_MAP[lang] || 'fr-FR';
  return new Intl.NumberFormat(locale).format(value);
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} Mo`;
}

export function computeReadabilityScore(
  title: string,
  deck: string,
  seoTitle: string,
  seoDesc: string,
  keyword: string,
  wordCount: number
): { score: number; hints: string[] } {
  let score = 40;
  const hints: string[] = [];

  if (title.length >= 30 && title.length <= 75) {
    score += 15;
  } else {
    hints.push('Visez un titre entre 30 et 75 caractères.');
  }

  if (deck.length >= 80 && deck.length <= 220) {
    score += 15;
  } else {
    hints.push('Un chapô de 80 à 220 caractères améliore l’accroche.');
  }

  if (seoDesc.length >= 110 && seoDesc.length <= 165) {
    score += 10;
  } else {
    hints.push('La méta-description optimale se situe entre 110 et 165 caractères.');
  }

  if (keyword.trim().length > 2) {
    const kw = keyword.trim().toLowerCase();
    if (title.toLowerCase().includes(kw) || seoTitle.toLowerCase().includes(kw)) {
      score += 10;
    } else {
      hints.push('Intégrez le mot-clé principal dans le titre SEO.');
    }
  } else {
    hints.push('Définissez un mot-clé principal pour l’indexation.');
  }

  if (wordCount >= 250) {
    score += 10;
  } else {
    hints.push('Ajoutez davantage de matière rédactionnelle (minimum recommandé : 250 mots).');
  }

  return { score: Math.min(100, score), hints };
}

export function formatDurationSeconds(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

/* En-tête éditorial complet : bandeau utilitaire neutre avec sélecteur de langue, barre principale 3 zones, méga-menu, ticker Dernière minute et palette de recherche */
import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  Globe,
  HeartHandshake,
  Moon,
  PenSquare,
  Search,
  Sun,
  User,
  X,
} from 'lucide-react';
import { useEditorial } from '../../context/EditorialContext';
import {
  LANGUAGE_OPTIONS,
  translateCategoryName,
  translateSubtopicName,
} from '../../i18n/translations';
import { SupportedLanguage } from '../../types/editorial';
import { formatRelativeTime, formatTodayHeader } from '../../utils/formatters';
import { PWAInstallButton } from '../common/PWAWidgets';

export const SiteHeader: React.FC<{
  searchOpen?: boolean;
  setSearchOpen?: (v: boolean) => void;
  mobileMenuOpen?: boolean;
  setMobileMenuOpen?: (v: boolean) => void;
}> = ({
  searchOpen: externalSearchOpen,
  setSearchOpen: setExternalSearchOpen,
  mobileMenuOpen: externalMobileMenuOpen,
  setMobileMenuOpen: setExternalMobileMenuOpen,
}) => {
  const {
    theme,
    toggleTheme,
    language,
    setLanguage,
    texts,
    categories,
    publishedArticles,
    settings,
    reader,
    authUser,
    permissions,
    recentSearches,
    addRecentSearch,
    openDonationModal,
  } = useEditorial();
  const navigate = useNavigate();

  const [internalSearchOpen, setInternalSearchOpen] = useState(false);
  const [internalMobileOpen, setInternalMobileOpen] = useState(false);
  const [megaMenuOpen, setMegaMenuOpen] = useState(false);
  const [query, setQuery] = useState('');

  const isSearchOpen = externalSearchOpen ?? internalSearchOpen;
  const setSearchOpen = setExternalSearchOpen ?? setInternalSearchOpen;
  const isMobileMenuOpen = externalMobileMenuOpen ?? internalMobileOpen;
  const setMobileMenuOpen = setExternalMobileMenuOpen ?? setInternalMobileOpen;

  const availableLanguages = useMemo(() => {
    const allowed = settings.supportedLanguages?.length
      ? settings.supportedLanguages
      : (['fr', 'en', 'es', 'ht'] as SupportedLanguage[]);
    const filtered = LANGUAGE_OPTIONS.filter((opt) => allowed.includes(opt.code));
    return filtered.length > 0 ? filtered : LANGUAGE_OPTIONS;
  }, [settings.supportedLanguages]);

  useEffect(() => {
    if (!isMobileMenuOpen && !isSearchOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isSearchOpen) setSearchOpen(false);
        if (isMobileMenuOpen) setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isMobileMenuOpen, isSearchOpen, setMobileMenuOpen, setSearchOpen]);

  const urgentArticles = useMemo(() => {
    const urgent = publishedArticles.filter((a) => a.isUrgent);
    return urgent.length > 0 ? urgent : publishedArticles.slice(0, 5);
  }, [publishedArticles]);

  const instantMatches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return publishedArticles.slice(0, 5);
    return publishedArticles
      .filter(
        (a) =>
          a.title.toLowerCase().includes(q) ||
          a.deck.toLowerCase().includes(q) ||
          a.tags.some((t) => t.toLowerCase().includes(q))
      )
      .slice(0, 6);
  }, [publishedArticles, query]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    addRecentSearch(query.trim());
    setSearchOpen(false);
    navigate(`/recherche?q=${encodeURIComponent(query.trim())}`);
  };

  const tickerItems = useMemo(() => {
    const items: string[] = [];
    if (settings.showUtilityTicker) {
      if (settings.weatherDisplay.trim()) items.push(settings.weatherDisplay.trim());
      if (settings.exchangeDisplay.trim()) items.push(settings.exchangeDisplay.trim());
    } else if (settings.editionLabel.trim()) {
      const ed = settings.editionLabel.trim();
      items.push(ed === 'Édition numérique internationale' ? texts.brand.edition : ed);
    }
    return items;
  }, [
    settings.editionLabel,
    settings.exchangeDisplay,
    settings.showUtilityTicker,
    settings.weatherDisplay,
    texts.brand.edition,
  ]);

  return (
    <>
      <header className="sticky top-0 z-40 w-full overflow-x-clip bg-[#FAF8F4]/95 dark:bg-[#0D1014]/95 backdrop-blur border-b border-[#E2DDD3] dark:border-[#262C36]">
        {/* Bandeau utilitaire discret (ordinateur) */}
        <div className="hidden md:block border-b border-[#E2DDD3]/80 dark:border-[#262C36]/80 text-xs text-[#57534E] dark:text-[#9CA3AF]">
          <div className="max-w-[1280px] mx-auto px-6 h-8 flex items-center justify-between gap-6">
            <div className="flex items-center gap-3 whitespace-nowrap truncate">
              <span className="capitalize">{formatTodayHeader(language)}</span>
              {tickerItems.map((item) => (
                <React.Fragment key={item}>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{item}</span>
                </React.Fragment>
              ))}
            </div>
            <div className="flex items-center gap-4 shrink-0">
              <Link
                to="/newsletter"
                className="hover:text-[#141413] dark:hover:text-white transition-colors whitespace-nowrap"
              >
                {texts.utility.newsletter}
              </Link>
              <Link
                to="/abonnement"
                className="hover:text-[#141413] dark:hover:text-white transition-colors whitespace-nowrap"
              >
                {texts.utility.subscribe}
              </Link>
              <Link
                to="/compte"
                className="inline-flex items-center gap-1.5 hover:text-[#141413] dark:hover:text-white transition-colors whitespace-nowrap"
              >
                {reader.isLoggedIn &&
                authUser?.avatarUrl &&
                /^(https?:\/\/|\/)/i.test(authUser.avatarUrl) ? (
                  <img
                    src={authUser.avatarUrl}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-4 h-4 rounded-full object-cover border border-[#D6CEBE] dark:border-[#2C333F]"
                  />
                ) : (
                  <User className="w-3.5 h-3.5" />
                )}
                <span>{reader.isLoggedIn ? reader.name : texts.utility.login}</span>
              </Link>
              {reader.isLoggedIn && permissions.canAccessCms && (
                <Link
                  to="/redaction"
                  className="inline-flex items-center gap-1.5 text-[#102A43] dark:text-sky-300 font-medium hover:underline whitespace-nowrap"
                >
                  <PenSquare className="w-3.5 h-3.5" />
                  <span>{texts.utility.newsroom}</span>
                </Link>
              )}
              <div className="inline-flex items-center gap-1 pl-1 border-l border-[#E2DDD3] dark:border-[#262C36]">
                <Globe className="w-3.5 h-3.5 shrink-0" />
                <select
                  aria-label={texts.utility.languageLabel}
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
                  className="bg-transparent text-xs font-medium text-[#141413] dark:text-[#E5E7EB] focus:outline-none cursor-pointer"
                >
                  {availableLanguages.map((opt) => (
                    <option
                      key={opt.code}
                      value={opt.code}
                      className="bg-white dark:bg-[#151921] text-[#141413] dark:text-[#E5E7EB]"
                    >
                      {opt.short} · {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={theme === 'clair' ? texts.utility.darkMode : texts.utility.lightMode}
                className="inline-flex items-center gap-1 hover:text-[#141413] dark:hover:text-white transition-colors whitespace-nowrap"
              >
                {theme === 'clair' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
                <span>{theme === 'clair' ? texts.utility.darkMode : texts.utility.lightMode}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Barre principale 3 zones */}
        <div className="max-w-[1280px] mx-auto px-3 sm:px-4 md:px-6 min-h-14 md:h-16 flex items-center justify-between gap-2 sm:gap-4 lg:gap-8">
          {/* Zone 1 : Marque seule sur une ligne (logo optionnel + titre configuré) */}
          <Link
            to="/"
            onClick={() => setMegaMenuOpen(false)}
            className="min-w-0 inline-flex items-center gap-2 sm:gap-2.5 font-editorial text-lg sm:text-2xl md:text-3xl font-bold tracking-tight text-[#141413] dark:text-[#FAF8F4]"
          >
            {settings.logoUrl && (
              <img
                src={settings.logoUrl}
                alt=""
                className="h-6 sm:h-7 md:h-8 w-auto object-contain shrink-0"
              />
            )}
            <span className="truncate">{settings.magazineName}</span>
          </Link>

          {/* Zone 2 : Liens de navigation concis sur une ligne */}
          <nav
            aria-label={texts.utility.mainNav}
            className="hidden lg:flex items-center gap-6 text-sm font-medium text-[#57534E] dark:text-[#D1D5DB]"
          >
            <div
              className="relative"
              onMouseEnter={() => setMegaMenuOpen(true)}
              onMouseLeave={() => setMegaMenuOpen(false)}
            >
              <button
                type="button"
                onClick={() => setMegaMenuOpen((v) => !v)}
                aria-expanded={megaMenuOpen}
                className="inline-flex items-center gap-1 py-2 hover:text-[#141413] dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                <span>{texts.nav.sections}</span>
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
            </div>
            <Link
              to="/en-direct"
              className="py-2 hover:text-[#B91C1C] dark:hover:text-red-400 transition-colors whitespace-nowrap shrink-0"
            >
              {texts.nav.live}
            </Link>
            <Link
              to="/dossiers"
              className="py-2 hover:text-[#141413] dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              {texts.nav.dossiers}
            </Link>
            <Link
              to="/fact-check"
              className="py-2 hover:text-[#141413] dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              {texts.nav.factCheck}
            </Link>
            <Link
              to="/videos"
              className="py-2 hover:text-[#141413] dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              {texts.nav.media}
            </Link>
          </nav>

          {/* Zone 3 : Action principale + recherche */}
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label={texts.nav.search}
              className="p-2 text-[#141413] dark:text-[#F4F1EA] hover:bg-[#EFECE5] dark:hover:bg-[#1B2028] transition-colors"
            >
              <Search className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={openDonationModal}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 text-[11px] sm:text-xs font-semibold border border-[#B91C1C] text-[#B91C1C] hover:bg-[#B91C1C] hover:text-white dark:border-red-400 dark:text-red-300 dark:hover:bg-red-500 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              <HeartHandshake className="w-3.5 h-3.5 shrink-0" />
              <span>{texts.utility.donate}</span>
            </button>
            <Link
              to="/abonnement"
              className="hidden sm:inline-flex items-center px-4 py-2 text-xs font-semibold bg-[#102A43] text-white hover:bg-[#163A5F] dark:bg-[#FAF8F4] dark:text-[#141413] dark:hover:bg-[#E2DDD3] transition-colors whitespace-nowrap shrink-0"
            >
              {texts.utility.subscribe}
            </Link>
          </div>
        </div>

        {/* Méga-menu des rubriques */}
        {megaMenuOpen && (
          <div
            onMouseEnter={() => setMegaMenuOpen(true)}
            onMouseLeave={() => setMegaMenuOpen(false)}
            className="hidden lg:block border-t border-[#E2DDD3] dark:border-[#262C36] bg-white dark:bg-[#151921] shadow-sm"
          >
            <div className="max-w-[1280px] mx-auto px-6 py-6 grid grid-cols-4 gap-6">
              {categories.map((cat) => (
                <div key={cat.slug} className="space-y-2">
                  <Link
                    to={`/rubrique/${cat.slug}`}
                    onClick={() => setMegaMenuOpen(false)}
                    className="block font-editorial text-lg font-semibold text-[#141413] dark:text-[#F4F1EA] hover:text-[#B91C1C] dark:hover:text-red-400"
                  >
                    {translateCategoryName(cat.slug, cat.name, language)}
                  </Link>
                  <p className="text-xs text-[#57534E] dark:text-[#9CA3AF] line-clamp-2">
                    {cat.description}
                  </p>
                  <div className="flex flex-wrap gap-x-2 gap-y-1 pt-1 text-xs text-[#57534E] dark:text-[#9CA3AF]">
                    {cat.subtopics.map((sub, i) => (
                      <React.Fragment key={sub}>
                        {i > 0 && <span aria-hidden="true">/</span>}
                        <Link
                          to={`/rubrique/${cat.slug}?sujet=${encodeURIComponent(sub)}`}
                          onClick={() => setMegaMenuOpen(false)}
                          className="hover:text-[#141413] dark:hover:text-white hover:underline"
                        >
                          {translateSubtopicName(sub, language)}
                        </Link>
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </header>

      {/* Ticker « Dernière minute » sous l'en-tête */}
      <div className="w-full overflow-x-clip border-b border-[#E2DDD3] dark:border-[#262C36] bg-[#EFECE5]/60 dark:bg-[#151921] text-xs overflow-hidden">
        <div className="max-w-[1280px] mx-auto px-3 sm:px-4 md:px-6 h-9 flex items-center gap-2.5 sm:gap-4">
          <Link
            to="/en-direct"
            className="shrink-0 text-[11px] sm:text-xs font-semibold tracking-wider uppercase text-[#B91C1C] dark:text-red-400 whitespace-nowrap"
          >
            {texts.ticker.liveBadge} · {texts.ticker.label}
          </Link>
          <div className="flex-1 min-w-0 overflow-hidden relative">
            <div className="animate-ticker gap-10">
              {[...urgentArticles, ...urgentArticles].map((art, idx) => (
                <Link
                  key={`${art.id}-${idx}`}
                  to={`/article/${art.slug}`}
                  className="inline-flex items-center gap-2 text-[#141413] dark:text-[#E5E7EB] hover:underline whitespace-nowrap"
                >
                  <span className="text-[#57534E] dark:text-[#9CA3AF] tabular-nums">
                    {formatRelativeTime(art.publishedAt, language)}
                  </span>
                  <span aria-hidden="true">—</span>
                  <span className="font-medium">{art.title}</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Palette de recherche plein écran */}
      {isSearchOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={texts.search.title}
          className="fixed inset-0 z-50 bg-[#FAF8F4]/98 dark:bg-[#0D1014]/98 backdrop-blur-sm overflow-y-auto"
        >
          <div className="max-w-3xl mx-auto px-4 py-10 md:py-16">
            <div className="flex items-center justify-between mb-6">
              <span className="text-xs uppercase tracking-widest text-[#57534E] dark:text-[#9CA3AF]">
                {texts.search.title}
              </span>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label={texts.utility.close}
                className="p-2 text-[#57534E] hover:text-[#141413] dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleSearchSubmit}
              className="relative border-b-2 border-[#141413] dark:border-[#FAF8F4] pb-3"
            >
              <Search className="w-5 h-5 text-[#57534E] absolute left-0 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={texts.search.placeholder}
                className="w-full pl-8 pr-24 py-2 bg-transparent text-xl md:text-2xl font-editorial focus:outline-none text-[#141413] dark:text-[#FAF8F4]"
              />
              <button
                type="submit"
                className="absolute right-0 top-1/2 -translate-y-1/2 px-4 py-1.5 text-xs font-semibold bg-[#102A43] text-white dark:bg-[#FAF8F4] dark:text-[#141413]"
              >
                {texts.nav.search}
              </button>
            </form>

            <div className="mt-6">
              <p className="text-xs uppercase tracking-widest text-[#57534E] dark:text-[#9CA3AF] mb-3">
                {texts.search.suggestions}
              </p>
              <div className="flex flex-wrap gap-3 text-sm">
                {recentSearches.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      navigate(`/recherche?q=${encodeURIComponent(term)}`);
                    }}
                    className="underline decoration-[#D6CEBE] underline-offset-4 hover:text-[#B91C1C]"
                  >
                    {term}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-8 border-t border-[#E2DDD3] dark:border-[#262C36] pt-6 space-y-4">
              {instantMatches.map((art) => (
                <Link
                  key={art.id}
                  to={`/article/${art.slug}`}
                  onClick={() => setSearchOpen(false)}
                  className="block group py-2 border-b border-[#E2DDD3]/60 dark:border-[#262C36]/60"
                >
                  <div className="text-xs text-[#57534E] dark:text-[#9CA3AF] flex items-center gap-2">
                    <span className="uppercase tracking-wider font-medium">
                      {translateCategoryName(
                        art.category,
                        categories.find((c) => c.slug === art.category)?.name || art.category,
                        language
                      )}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{formatRelativeTime(art.publishedAt, language)}</span>
                  </div>
                  <h3 className="font-editorial text-lg font-semibold mt-1 group-hover:text-[#B91C1C] dark:group-hover:text-red-400">
                    {art.title}
                  </h3>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Menu plein écran mobile */}
      {isMobileMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={texts.nav.menu}
          className="fixed inset-0 z-50 bg-[#FAF8F4] dark:bg-[#0D1014] overflow-y-auto overscroll-contain p-6 pb-20"
        >
          <div className="flex items-center justify-between border-b border-[#E2DDD3] dark:border-[#262C36] pb-4">
            <span className="font-editorial text-2xl font-bold">{settings.magazineName}</span>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label={texts.utility.close}
              className="p-2"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          <div className="py-6 space-y-6">
            <div>
              <p className="text-xs uppercase tracking-widest text-[#57534E] dark:text-[#9CA3AF] mb-3">
                {texts.nav.sections}
              </p>
              <div className="grid grid-cols-2 gap-3">
                {categories.map((cat) => (
                  <Link
                    key={cat.slug}
                    to={`/rubrique/${cat.slug}`}
                    onClick={() => setMobileMenuOpen(false)}
                    className="py-2 font-editorial text-lg border-b border-[#E2DDD3]/70 dark:border-[#262C36]/70"
                  >
                    {translateCategoryName(cat.slug, cat.name, language)}
                  </Link>
                ))}
              </div>
            </div>

            <div className="space-y-3 text-base font-medium">
              <Link to="/en-direct" onClick={() => setMobileMenuOpen(false)} className="block py-1 text-[#B91C1C]">
                {texts.nav.live}
              </Link>
              <Link to="/dossiers" onClick={() => setMobileMenuOpen(false)} className="block py-1">
                {texts.nav.dossiers}
              </Link>
              <Link to="/fact-check" onClick={() => setMobileMenuOpen(false)} className="block py-1">
                {texts.nav.factCheck}
              </Link>
              <Link to="/videos" onClick={() => setMobileMenuOpen(false)} className="block py-1">
                {texts.home.videosTitle}
              </Link>
              <Link to="/podcasts" onClick={() => setMobileMenuOpen(false)} className="block py-1">
                {texts.home.podcastsTitle}
              </Link>
              <Link to="/galeries" onClick={() => setMobileMenuOpen(false)} className="block py-1">
                {texts.home.galleriesTitle}
              </Link>
              <Link to="/agenda" onClick={() => setMobileMenuOpen(false)} className="block py-1">
                {texts.home.agendaTitle}
              </Link>
              <Link to="/newsletter" onClick={() => setMobileMenuOpen(false)} className="block py-1">
                {texts.utility.newsletter}
              </Link>
              {reader.isLoggedIn ? (
                <Link to="/compte" onClick={() => setMobileMenuOpen(false)} className="block py-1">
                  {texts.utility.myAccount}
                </Link>
              ) : (
                <div className="pt-2">
                  <Link
                    to="/compte"
                    onClick={() => setMobileMenuOpen(false)}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold bg-[#102A43] text-white hover:bg-[#163A5F] dark:bg-sky-500 dark:text-white dark:hover:bg-sky-400 transition-colors"
                  >
                    <User className="w-4 h-4 shrink-0" />
                    <span>
                      {texts.utility.myAccount} · {texts.utility.login}
                    </span>
                  </Link>
                </div>
              )}
              {reader.isLoggedIn && permissions.canAccessCms && (
                <div className="pt-2">
                  <Link
                    to="/redaction"
                    onClick={() => setMobileMenuOpen(false)}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold bg-[#102A43] text-white hover:bg-[#163A5F] dark:bg-sky-500 dark:text-white dark:hover:bg-sky-400 transition-colors"
                  >
                    <PenSquare className="w-4 h-4 shrink-0" />
                    <span>{texts.utility.newsroom}</span>
                  </Link>
                </div>
              )}
            </div>

            {/* Sélecteur de langue mobile */}
            <div className="pt-4 border-t border-[#E2DDD3] dark:border-[#262C36] flex items-center justify-between gap-4">
              <span className="inline-flex items-center gap-2 text-sm text-[#57534E] dark:text-[#9CA3AF]">
                <Globe className="w-4 h-4" />
                <span>{texts.utility.languageLabel}</span>
              </span>
              <div className="flex items-center gap-1.5">
                {availableLanguages.map((opt) => (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => setLanguage(opt.code)}
                    className={`px-2.5 py-1 text-xs font-semibold border ${
                      language === opt.code
                        ? 'bg-[#102A43] text-white border-[#102A43] dark:bg-[#FAF8F4] dark:text-[#141413]'
                        : 'border-[#D6CEBE] dark:border-[#2C333F]'
                    }`}
                  >
                    {opt.short}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-[#E2DDD3] dark:border-[#262C36] flex items-center justify-between">
              <button
                type="button"
                onClick={toggleTheme}
                className="inline-flex items-center gap-2 text-sm font-medium"
              >
                {theme === 'clair' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
                <span>{theme === 'clair' ? texts.utility.darkMode : texts.utility.lightMode}</span>
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    openDonationModal();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-[#B91C1C] text-[#B91C1C] dark:border-red-400 dark:text-red-300"
                >
                  <HeartHandshake className="w-3.5 h-3.5" />
                  <span>{texts.utility.donate}</span>
                </button>
                <Link
                  to="/abonnement"
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-4 py-2 text-xs font-semibold bg-[#102A43] text-white"
                >
                  {texts.utility.subscribe}
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

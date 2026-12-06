/* Pied de page professionnel à 4 colonnes, sélecteur de langue, mini-newsletter et liens légaux */
import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUp, Globe } from 'lucide-react';
import { useEditorial } from '../../context/EditorialContext';
import { LANGUAGE_OPTIONS, translateCategoryName } from '../../i18n/translations';
import { SupportedLanguage } from '../../types/editorial';
import { PWAInstallButton } from '../common/PWAWidgets';

const DEFAULT_FR_SLOGANS = new Set([
  'L’information vérifiée, le recul en plus.',
  "L'information vérifiée, le recul en plus.",
]);
const DEFAULT_FR_DISCLAIMERS = new Set([
  'Plateforme éditoriale configurable — données de démonstration.',
  'Plateforme éditoriale configurable — contenu de démonstration.',
]);

export const SiteFooter: React.FC = () => {
  const {
    categories,
    settings,
    reader,
    permissions,
    language,
    setLanguage,
    texts,
    subscribeEmailNewsletter,
    pushToast,
    openDonationModal,
  } = useEditorial();
  const [email, setEmail] = useState('');

  const currentYear = new Date().getFullYear();

  const availableLanguages = useMemo(() => {
    const allowed = settings.supportedLanguages?.length
      ? settings.supportedLanguages
      : (['fr', 'en', 'es', 'ht'] as SupportedLanguage[]);
    const filtered = LANGUAGE_OPTIONS.filter((opt) => allowed.includes(opt.code));
    return filtered.length > 0 ? filtered : LANGUAGE_OPTIONS;
  }, [settings.supportedLanguages]);

  const resolvedSlogan = DEFAULT_FR_SLOGANS.has(settings.slogan.trim())
    ? texts.brand.slogan
    : settings.slogan;

  const resolvedRegion =
    settings.regionCoverage.trim() === 'Couverture internationale et régionale'
      ? texts.brand.regionCoverage
      : settings.regionCoverage;

  const resolvedDisclaimer =
    !settings.demoDisclaimer.trim() ||
    DEFAULT_FR_DISCLAIMERS.has(settings.demoDisclaimer.trim())
      ? texts.brand.demoDisclaimer
      : settings.demoDisclaimer;

  const handleMiniNewsletter = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.includes('@') || !email.includes('.')) {
      pushToast(texts.home.newsletterInvalid, 'warning');
      return;
    }
    subscribeEmailNewsletter(email.trim());
    setEmail('');
  };

  return (
    <footer className="w-full overflow-x-clip border-t border-[#E2DDD3] dark:border-[#262C36] bg-[#EFECE5]/70 dark:bg-[#11151C] text-[#141413] dark:text-[#E5E7EB] mt-16 pb-20 lg:pb-8">
      <div className="max-w-[1280px] mx-auto px-4 md:px-6 py-12">
        {/* Bandeau identité + mini formulaire newsletter */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pb-10 border-b border-[#E2DDD3] dark:border-[#262C36]">
          <div className="lg:col-span-5 min-w-0 space-y-3">
            <Link to="/" className="inline-flex items-center gap-2.5 font-editorial text-3xl font-bold tracking-tight">
              {settings.logoUrl && (
                <img src={settings.logoUrl} alt="" className="h-7 w-auto object-contain" />
              )}
              <span>{settings.magazineName}</span>
            </Link>
            <p className="text-sm text-[#57534E] dark:text-[#9CA3AF] max-w-md">
              {resolvedSlogan} {resolvedRegion ? `${resolvedRegion}.` : ''}
            </p>
            <div className="pt-1 flex flex-wrap items-center gap-4 text-xs text-[#57534E] dark:text-[#9CA3AF]">
              {settings.socialLinks.x && (
                <a href={settings.socialLinks.x} target="_blank" rel="noreferrer" className="hover:underline">
                  X (Twitter)
                </a>
              )}
              {settings.socialLinks.linkedin && (
                <a href={settings.socialLinks.linkedin} target="_blank" rel="noreferrer" className="hover:underline">
                  LinkedIn
                </a>
              )}
              {settings.socialLinks.instagram && (
                <a href={settings.socialLinks.instagram} target="_blank" rel="noreferrer" className="hover:underline">
                  Instagram
                </a>
              )}
              {settings.socialLinks.youtube && (
                <a href={settings.socialLinks.youtube} target="_blank" rel="noreferrer" className="hover:underline">
                  YouTube
                </a>
              )}
            </div>
          </div>

          <div className="lg:col-span-7 min-w-0 flex flex-col justify-center">
            <p className="text-xs uppercase tracking-widest text-[#57534E] dark:text-[#9CA3AF] mb-2">
              {texts.home.newsletterTitle}
            </p>
            <form onSubmit={handleMiniNewsletter} className="flex flex-col sm:flex-row gap-2 max-w-xl">
              <label htmlFor="footer-newsletter" className="sr-only">
                {texts.home.newsletterPlaceholder}
              </label>
              <input
                id="footer-newsletter"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={texts.home.newsletterPlaceholder}
                className="flex-1 px-3.5 py-2.5 text-sm bg-white dark:bg-[#151921] border border-[#D6CEBE] dark:border-[#2C333F] focus:outline-none focus:border-[#102A43]"
              />
              <button
                type="submit"
                className="px-5 py-2.5 text-sm font-semibold bg-[#102A43] text-white hover:bg-[#163A5F] dark:bg-[#FAF8F4] dark:text-[#141413] whitespace-nowrap"
              >
                {texts.home.newsletterCta}
              </button>
            </form>
          </div>
        </div>

        {/* 4 colonnes de liens */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 py-10 text-sm">
          <div>
            <h3 className="text-xs uppercase tracking-widest text-[#57534E] dark:text-[#9CA3AF] font-semibold mb-4">
              {texts.footer.colSections}
            </h3>
            <ul className="space-y-2">
              {categories.map((c) => (
                <li key={c.slug}>
                  <Link to={`/rubrique/${c.slug}`} className="hover:underline">
                    {translateCategoryName(c.slug, c.name, language)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-xs uppercase tracking-widest text-[#57534E] dark:text-[#9CA3AF] font-semibold mb-4">
              {texts.footer.colMagazine}
            </h3>
            <ul className="space-y-2">
              <li><Link to="/a-propos" className="hover:underline">{texts.footer.about}</Link></li>
              <li><Link to="/charte" className="hover:underline">{texts.footer.charter}</Link></li>
              <li><Link to="/carrieres" className="hover:underline">{texts.footer.careers}</Link></li>
              <li><Link to="/contact" className="hover:underline">{texts.footer.contact}</Link></li>
              {reader.isLoggedIn && permissions.canAccessCms && (
                <li><Link to="/redaction" className="hover:underline">{texts.utility.newsroom}</Link></li>
              )}
            </ul>
          </div>

          <div>
            <h3 className="text-xs uppercase tracking-widest text-[#57534E] dark:text-[#9CA3AF] font-semibold mb-4">
              {texts.footer.colServices}
            </h3>
            <ul className="space-y-2">
              <li><Link to="/newsletter" className="hover:underline">{texts.utility.newsletter}</Link></li>
              <li><Link to="/abonnement" className="hover:underline">{texts.utility.subscribe}</Link></li>
              <li>
                <button
                  type="button"
                  onClick={openDonationModal}
                  className="hover:underline text-left font-medium text-[#B91C1C] dark:text-red-400"
                >
                  {texts.utility.donate}
                </button>
              </li>
              <li><Link to="/publicite" className="hover:underline">{texts.footer.advertising}</Link></li>
              <li><Link to="/podcasts" className="hover:underline">{texts.home.podcastsTitle}</Link></li>
              <li><Link to="/plan-du-site" className="hover:underline">{texts.footer.sitemap}</Link></li>
            </ul>
            <div className="mt-4">
              <PWAInstallButton />
            </div>
          </div>

          <div>
            <h3 className="text-xs uppercase tracking-widest text-[#57534E] dark:text-[#9CA3AF] font-semibold mb-4">
              {texts.footer.colLegal}
            </h3>
            <ul className="space-y-2">
              <li><Link to="/mentions-legales" className="hover:underline">{texts.footer.legal}</Link></li>
              <li><Link to="/confidentialite" className="hover:underline">{texts.footer.privacy}</Link></li>
              <li><Link to="/cookies" className="hover:underline">{texts.footer.cookies}</Link></li>
              <li><Link to="/mentions-legales#conditions" className="hover:underline">{texts.footer.terms}</Link></li>
            </ul>
          </div>
        </div>

        {/* Bas de pied de page */}
        <div className="pt-6 border-t border-[#E2DDD3] dark:border-[#262C36] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#57534E] dark:text-[#9CA3AF]">
          <p className="min-w-0 break-words">
            © {currentYear} {settings.magazineName}. {texts.footer.copyright}{' '}
            {resolvedDisclaimer}
          </p>
          <div className="flex items-center gap-4 shrink-0">
            <div className="inline-flex items-center gap-1.5 border border-[#D6CEBE] dark:border-[#2C333F] px-2.5 py-1 bg-white dark:bg-[#151921]">
              <Globe className="w-3.5 h-3.5" />
              <select
                aria-label={texts.utility.languageLabel}
                value={language}
                onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
                className="bg-transparent text-xs font-medium text-[#141413] dark:text-[#FAF8F4] focus:outline-none cursor-pointer"
              >
                {availableLanguages.map((opt) => (
                  <option
                    key={opt.code}
                    value={opt.code}
                    className="bg-white dark:bg-[#151921] text-[#141413] dark:text-[#E5E7EB]"
                  >
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="inline-flex items-center gap-1.5 font-medium text-[#141413] dark:text-[#FAF8F4] hover:underline whitespace-nowrap"
            >
              <span>{texts.footer.backToTop}</span>
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};

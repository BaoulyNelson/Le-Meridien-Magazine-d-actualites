/* Pied de page professionnel à 4 colonnes, mini-newsletter, liens légaux et retour en haut */
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUp } from 'lucide-react';
import { useEditorial } from '../../context/EditorialContext';
import { FR_TEXTS } from '../../i18n/fr';
import { PWAInstallButton } from '../common/PWAWidgets';

export const SiteFooter: React.FC = () => {
  const { categories, settings, subscribeEmailNewsletter, pushToast } = useEditorial();
  const [email, setEmail] = useState('');

  const currentYear = new Date().getFullYear();

  const handleMiniNewsletter = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.includes('@') || !email.includes('.')) {
      pushToast(FR_TEXTS.home.newsletterInvalid, 'warning');
      return;
    }
    subscribeEmailNewsletter(email.trim());
    setEmail('');
  };

  return (
    <footer className="border-t border-[#E2DDD3] dark:border-[#262C36] bg-[#EFECE5]/70 dark:bg-[#11151C] text-[#141413] dark:text-[#E5E7EB] mt-16 pb-20 lg:pb-8">
      <div className="max-w-[1280px] mx-auto px-4 md:px-6 py-12">
        {/* Bandeau identité + mini formulaire newsletter */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pb-10 border-b border-[#E2DDD3] dark:border-[#262C36]">
          <div className="lg:col-span-5 space-y-3">
            <Link to="/" className="font-editorial text-3xl font-bold tracking-tight block">
              {settings.magazineName}
            </Link>
            <p className="text-sm text-[#57534E] dark:text-[#9CA3AF] max-w-md">
              {settings.slogan} {settings.regionCoverage}.
            </p>
            <div className="pt-1 flex flex-wrap items-center gap-4 text-xs text-[#57534E] dark:text-[#9CA3AF]">
              <a href={settings.socialLinks.x} target="_blank" rel="noreferrer" className="hover:underline">
                X (Twitter)
              </a>
              <a href={settings.socialLinks.linkedin} target="_blank" rel="noreferrer" className="hover:underline">
                LinkedIn
              </a>
              <a href={settings.socialLinks.instagram} target="_blank" rel="noreferrer" className="hover:underline">
                Instagram
              </a>
              <a href={settings.socialLinks.youtube} target="_blank" rel="noreferrer" className="hover:underline">
                YouTube
              </a>
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col justify-center">
            <p className="text-xs uppercase tracking-widest text-[#57534E] dark:text-[#9CA3AF] mb-2">
              {FR_TEXTS.home.newsletterTitle}
            </p>
            <form onSubmit={handleMiniNewsletter} className="flex flex-col sm:flex-row gap-2 max-w-xl">
              <label htmlFor="footer-newsletter" className="sr-only">
                Courriel pour la newsletter
              </label>
              <input
                id="footer-newsletter"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={FR_TEXTS.home.newsletterPlaceholder}
                className="flex-1 px-3.5 py-2.5 text-sm bg-white dark:bg-[#151921] border border-[#D6CEBE] dark:border-[#2C333F] focus:outline-none focus:border-[#102A43]"
              />
              <button
                type="submit"
                className="px-5 py-2.5 text-sm font-semibold bg-[#102A43] text-white hover:bg-[#163A5F] dark:bg-[#FAF8F4] dark:text-[#141413] whitespace-nowrap"
              >
                {FR_TEXTS.home.newsletterCta}
              </button>
            </form>
          </div>
        </div>

        {/* 4 colonnes de liens */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 py-10 text-sm">
          <div>
            <h3 className="text-xs uppercase tracking-widest text-[#57534E] dark:text-[#9CA3AF] font-semibold mb-4">
              {FR_TEXTS.footer.colSections}
            </h3>
            <ul className="space-y-2">
              {categories.map((c) => (
                <li key={c.slug}>
                  <Link to={`/rubrique/${c.slug}`} className="hover:underline">
                    {c.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-xs uppercase tracking-widest text-[#57534E] dark:text-[#9CA3AF] font-semibold mb-4">
              {FR_TEXTS.footer.colMagazine}
            </h3>
            <ul className="space-y-2">
              <li><Link to="/a-propos" className="hover:underline">À propos et équipe</Link></li>
              <li><Link to="/charte" className="hover:underline">Charte éditoriale et éthique</Link></li>
              <li><Link to="/carrieres" className="hover:underline">Carrières à la rédaction</Link></li>
              <li><Link to="/contact" className="hover:underline">Contact & tuyau anonyme</Link></li>
              <li><Link to="/redaction" className="hover:underline">{FR_TEXTS.utility.newsroom}</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs uppercase tracking-widest text-[#57534E] dark:text-[#9CA3AF] font-semibold mb-4">
              {FR_TEXTS.footer.colServices}
            </h3>
            <ul className="space-y-2">
              <li><Link to="/newsletter" className="hover:underline">Newsletters thématiques</Link></li>
              <li><Link to="/abonnement" className="hover:underline">Formules d’abonnement</Link></li>
              <li><Link to="/publicite" className="hover:underline">Publicité & annonceurs</Link></li>
              <li><Link to="/podcasts" className="hover:underline">Podcasts & Audio</Link></li>
              <li><Link to="/plan-du-site" className="hover:underline">Plan du site & Flux RSS</Link></li>
            </ul>
            <div className="mt-4">
              <PWAInstallButton />
            </div>
          </div>

          <div>
            <h3 className="text-xs uppercase tracking-widest text-[#57534E] dark:text-[#9CA3AF] font-semibold mb-4">
              {FR_TEXTS.footer.colLegal}
            </h3>
            <ul className="space-y-2">
              <li><Link to="/mentions-legales" className="hover:underline">Mentions légales</Link></li>
              <li><Link to="/confidentialite" className="hover:underline">Politique de confidentialité</Link></li>
              <li><Link to="/cookies" className="hover:underline">Gestion des cookies</Link></li>
              <li><Link to="/mentions-legales#conditions" className="hover:underline">Conditions générales</Link></li>
            </ul>
          </div>
        </div>

        {/* Bas de pied de page */}
        <div className="pt-6 border-t border-[#E2DDD3] dark:border-[#262C36] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#57534E] dark:text-[#9CA3AF]">
          <p>
            © {currentYear} {settings.magazineName}. {FR_TEXTS.footer.copyright} {FR_TEXTS.brand.demoDisclaimer}
          </p>
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="inline-flex items-center gap-1.5 font-medium text-[#141413] dark:text-[#FAF8F4] hover:underline whitespace-nowrap shrink-0"
          >
            <span>{FR_TEXTS.footer.backToTop}</span>
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </footer>
  );
};

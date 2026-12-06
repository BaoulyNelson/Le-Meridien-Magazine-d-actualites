/* Point d'entrée principal de l'application Le Méridien */
import React, { Suspense, lazy, useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { DonationModal } from './components/common/DonationModal';
import { OfflineIndicator } from './components/common/PWAWidgets';
import { ToastStack } from './components/common/ToastStack';
import {
  CookieConsentBar,
  FloatingPodcastPlayer,
} from './components/layout/CookieAndPodcastBars';
import { MobileBottomNav } from './components/layout/MobileBottomNav';
import { SiteFooter } from './components/layout/SiteFooter';
import { SiteHeader } from './components/layout/SiteHeader';
import { EditorialProvider } from './context/EditorialContext';

const HomePage = lazy(() =>
  import('./pages/HomePage').then((m) => ({ default: m.HomePage }))
);
const CategoryPage = lazy(() =>
  import('./pages/CategoryPage').then((m) => ({ default: m.CategoryPage }))
);
const ArticlePage = lazy(() =>
  import('./pages/ArticlePage').then((m) => ({ default: m.ArticlePage }))
);
const CmsShell = lazy(() =>
  import('./pages/cms/CmsShell').then((m) => ({ default: m.CmsShell }))
);
const GoogleCallbackPage = lazy(() =>
  import('./pages/GoogleCallbackPage').then((m) => ({ default: m.GoogleCallbackPage }))
);

const SearchPage = lazy(() =>
  import('./pages/SearchAndTaxonomyPages').then((m) => ({ default: m.SearchPage }))
);
const AuthorPage = lazy(() =>
  import('./pages/SearchAndTaxonomyPages').then((m) => ({ default: m.AuthorPage }))
);
const TagPage = lazy(() =>
  import('./pages/SearchAndTaxonomyPages').then((m) => ({ default: m.TagPage }))
);

const LiveBlogPage = lazy(() =>
  import('./pages/MediaAndLivePages').then((m) => ({ default: m.LiveBlogPage }))
);
const FactCheckPage = lazy(() =>
  import('./pages/MediaAndLivePages').then((m) => ({ default: m.FactCheckPage }))
);
const DossiersPage = lazy(() =>
  import('./pages/MediaAndLivePages').then((m) => ({ default: m.DossiersPage }))
);
const VideosPage = lazy(() =>
  import('./pages/MediaAndLivePages').then((m) => ({ default: m.VideosPage }))
);
const PodcastsPage = lazy(() =>
  import('./pages/MediaAndLivePages').then((m) => ({ default: m.PodcastsPage }))
);
const GalleriesPage = lazy(() =>
  import('./pages/MediaAndLivePages').then((m) => ({ default: m.GalleriesPage }))
);
const AgendaPage = lazy(() =>
  import('./pages/MediaAndLivePages').then((m) => ({ default: m.AgendaPage }))
);

const AccountPage = lazy(() =>
  import('./pages/ReaderAndServicePages').then((m) => ({ default: m.AccountPage }))
);
const AdvertisingPage = lazy(() =>
  import('./pages/ReaderAndServicePages').then((m) => ({ default: m.AdvertisingPage }))
);
const NewsletterPage = lazy(() =>
  import('./pages/ReaderAndServicePages').then((m) => ({ default: m.NewsletterPage }))
);
const SubscriptionPage = lazy(() =>
  import('./pages/ReaderAndServicePages').then((m) => ({ default: m.SubscriptionPage }))
);

const AboutPage = lazy(() =>
  import('./pages/InstitutionalAndLegalPages').then((m) => ({ default: m.AboutPage }))
);
const CareersPage = lazy(() =>
  import('./pages/InstitutionalAndLegalPages').then((m) => ({ default: m.CareersPage }))
);
const CharterPage = lazy(() =>
  import('./pages/InstitutionalAndLegalPages').then((m) => ({ default: m.CharterPage }))
);
const ContactPage = lazy(() =>
  import('./pages/InstitutionalAndLegalPages').then((m) => ({ default: m.ContactPage }))
);
const CookiesPage = lazy(() =>
  import('./pages/InstitutionalAndLegalPages').then((m) => ({ default: m.CookiesPage }))
);
const LegalPage = lazy(() =>
  import('./pages/InstitutionalAndLegalPages').then((m) => ({ default: m.LegalPage }))
);
const PrivacyPage = lazy(() =>
  import('./pages/InstitutionalAndLegalPages').then((m) => ({ default: m.PrivacyPage }))
);
const SitemapPage = lazy(() =>
  import('./pages/InstitutionalAndLegalPages').then((m) => ({ default: m.SitemapPage }))
);
const NotFoundPage = lazy(() =>
  import('./pages/InstitutionalAndLegalPages').then((m) => ({ default: m.NotFoundPage }))
);

const PageFallback: React.FC = () => (
  <div className="py-16 text-center text-sm text-[#57534E] dark:text-[#9CA3AF]">
    Chargement...
  </div>
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
    },
  },
});

const ScrollToTop: React.FC = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
};

const AppRoutes: React.FC = () => {
  const { pathname } = useLocation();
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isCmsRoute = pathname.startsWith('/redaction');

  if (isCmsRoute) {
    return (
      <>
        <ScrollToTop />
        <Suspense fallback={<PageFallback />}>
          <Routes>
            <Route path="/redaction/*" element={<CmsShell />} />
            <Route path="/redaction" element={<CmsShell />} />
          </Routes>
        </Suspense>
        <ToastStack />
        <OfflineIndicator />
      </>
    );
  }

  return (
    <div className="min-h-screen w-full overflow-x-clip flex flex-col bg-[#FAF8F4] text-[#141413] dark:bg-[#0D1014] dark:text-[#F4F1EA]">
      <ScrollToTop />
      <SiteHeader
        searchOpen={searchOpen}
        setSearchOpen={setSearchOpen}
        mobileMenuOpen={mobileMenuOpen}
        setMobileMenuOpen={setMobileMenuOpen}
      />

      <div className="flex-1 w-full min-w-0">
        <Suspense fallback={<PageFallback />}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/rubrique/:slug" element={<CategoryPage />} />
            <Route path="/article/:slug" element={<ArticlePage />} />
            <Route path="/recherche" element={<SearchPage />} />
            <Route path="/auteur/:id" element={<AuthorPage />} />
            <Route path="/mot-cle/:tag" element={<TagPage />} />
            <Route path="/en-direct" element={<LiveBlogPage />} />
            <Route path="/fact-check" element={<FactCheckPage />} />
            <Route path="/dossiers" element={<DossiersPage />} />
            <Route path="/videos" element={<VideosPage />} />
            <Route path="/podcasts" element={<PodcastsPage />} />
            <Route path="/galeries" element={<GalleriesPage />} />
            <Route path="/agenda" element={<AgendaPage />} />
            <Route path="/newsletter" element={<NewsletterPage />} />
            <Route path="/abonnement" element={<SubscriptionPage />} />
            <Route path="/publicite" element={<AdvertisingPage />} />
            <Route path="/compte" element={<AccountPage />} />
            <Route path="/auth/google/callback" element={<GoogleCallbackPage />} />
            <Route path="/a-propos" element={<AboutPage />} />
            <Route path="/charte" element={<CharterPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/carrieres" element={<CareersPage />} />
            <Route path="/mentions-legales" element={<LegalPage />} />
            <Route path="/confidentialite" element={<PrivacyPage />} />
            <Route path="/cookies" element={<CookiesPage />} />
            <Route path="/plan-du-site" element={<SitemapPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </div>

      <SiteFooter />
      <MobileBottomNav
        onOpenSearch={() => setSearchOpen(true)}
        onOpenMenu={() => setMobileMenuOpen(true)}
      />
      <FloatingPodcastPlayer />
      <CookieConsentBar />
      <DonationModal />
      <ToastStack />
      <OfflineIndicator />
    </div>
  );
};

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <EditorialProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </EditorialProvider>
    </QueryClientProvider>
  );
}

/* Enveloppe complète de l'Espace Rédaction (CMS / Back-Office) avec RBAC strict côté serveur */
import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowLeft,
  BarChart3,
  Calendar,
  CreditCard,
  ExternalLink,
  FileText,
  Film,
  FolderKanban,
  GitPullRequest,
  Image as ImageIcon,
  Layout,
  LayoutDashboard,
  Lock,
  Mail,
  Megaphone,
  MessageSquare,
  PenSquare,
  Plus,
  Radio,
  Settings,
  ShieldCheck,
  Tags,
  Users,
  UserCheck,
  X,
} from 'lucide-react';
import { API_BASE_URL } from '../../api/client';
import { LogoutConfirmModal } from '../../components/common/LogoutConfirmModal';
import { SeoHead } from '../../components/common/SeoHead';
import { useEditorial } from '../../context/EditorialContext';
import {
  CmsAdsModule,
  CmsAnalyticsModule,
  CmsLogsModule,
  CmsSettingsModule,
  CmsSubscriptionsModule,
  CmsUsersRolesModule,
} from './CmsBusinessAndAdminModules';
import {
  CmsArticleEditorModule,
  CmsArticlesListModule,
  CmsDashboardModule,
  CmsPlanningModule,
  CmsWorkflowModule,
} from './CmsEditorialModules';
import {
  CmsCommentsModule,
  CmsFrontPageModule,
  CmsLiveModule,
  CmsMediaModule,
  CmsMultimediaModule,
  CmsNewsletterModule,
  CmsTaxonomyModule,
  CmsTeamModule,
} from './CmsMediaAndCommunityModules';

const CMS_MODULE_IDS = new Set([
  'dashboard',
  'articles',
  'editor',
  'workflow',
  'planning',
  'media',
  'taxonomy',
  'team',
  'comments',
  'newsletter',
  'frontpage',
  'live',
  'multimedia',
  'ads',
  'subscriptions',
  'analytics',
  'users',
  'logs',
  'settings',
]);

export const CmsShell: React.FC = () => {
  const { authUser, isLoading, permissions, settings, texts } = useEditorial();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);

  const { activeModule, editingArticleId } = useMemo(() => {
    const trimmed = location.pathname.replace(/^\/redaction\/?/, '').replace(/\/+$/, '');
    const segments = trimmed ? trimmed.split('/').filter(Boolean) : [];
    const search = new URLSearchParams(location.search);

    let mod = segments[0] || search.get('module') || 'dashboard';
    if (!CMS_MODULE_IDS.has(mod)) {
      mod = 'dashboard';
    }

    let articleId: string | undefined;
    if (mod === 'editor') {
      const rawId = segments[1] || search.get('article') || undefined;
      if (rawId) {
        try {
          articleId = decodeURIComponent(rawId);
        } catch {
          articleId = rawId;
        }
      }
    }
    return { activeModule: mod, editingArticleId: articleId };
  }, [location.pathname, location.search]);

  const navigateModule = (modId: string, articleId?: string) => {
    const targetMod = CMS_MODULE_IDS.has(modId) ? modId : 'dashboard';
    if (targetMod === 'editor' && articleId) {
      navigate(`/redaction/editor/${encodeURIComponent(articleId)}`);
      return;
    }
    if (targetMod === 'dashboard') {
      navigate('/redaction/dashboard');
      return;
    }
    navigate(`/redaction/${targetMod}`);
  };

  const navItems = useMemo(
    () => [
      { id: 'dashboard', label: texts.cms.modules.dashboard, icon: LayoutDashboard, allowed: permissions.canAccessCms },
      { id: 'articles', label: texts.cms.modules.articles, icon: FileText, allowed: permissions.canWrite || permissions.canReview },
      { id: 'editor', label: texts.cms.modules.editor, icon: PenSquare, allowed: permissions.canWrite },
      { id: 'workflow', label: texts.cms.modules.workflow, icon: GitPullRequest, allowed: permissions.canWrite || permissions.canReview },
      { id: 'planning', label: texts.cms.modules.planning, icon: Calendar, allowed: permissions.canWrite || permissions.canReview },
      { id: 'media', label: texts.cms.modules.media, icon: ImageIcon, allowed: permissions.canManageMedia },
      { id: 'taxonomy', label: texts.cms.modules.taxonomy, icon: Tags, allowed: permissions.canReview },
      { id: 'team', label: texts.cms.modules.team, icon: Users, allowed: permissions.canManageUsers || permissions.canReview },
      { id: 'comments', label: texts.cms.modules.comments, icon: MessageSquare, allowed: permissions.canModerateComments },
      { id: 'newsletter', label: texts.cms.modules.newsletter, icon: Mail, allowed: permissions.canManageNewsletters },
      { id: 'frontpage', label: texts.cms.modules.frontpage, icon: Layout, allowed: permissions.canManageFrontPage },
      { id: 'live', label: texts.cms.modules.live, icon: Radio, allowed: permissions.canWrite },
      { id: 'multimedia', label: texts.cms.modules.multimedia, icon: Film, allowed: permissions.canWrite },
      { id: 'ads', label: texts.cms.modules.ads, icon: Megaphone, allowed: permissions.canManageAds },
      { id: 'subscriptions', label: texts.cms.modules.subscriptions, icon: CreditCard, allowed: permissions.canManageSubscriptions },
      { id: 'analytics', label: texts.cms.modules.analytics, icon: BarChart3, allowed: permissions.canViewAnalytics },
      { id: 'users', label: texts.cms.modules.users, icon: UserCheck, allowed: permissions.canManageUsers },
      { id: 'logs', label: texts.cms.modules.logs, icon: Activity, allowed: permissions.canAccessCms },
      { id: 'settings', label: texts.cms.modules.settings, icon: Settings, allowed: permissions.canEditSettings },
    ],
    [permissions, texts.cms.modules]
  );

  // Ne vérifie les permissions de module qu'une fois la session utilisateur chargée
  useEffect(() => {
    if (isLoading || !authUser || !permissions.canAccessCms) return;
    const current = navItems.find((n) => n.id === activeModule);
    if (current && !current.allowed) {
      navigate('/redaction/dashboard', { replace: true });
    }
  }, [activeModule, authUser, isLoading, navItems, navigate, permissions.canAccessCms]);

  // Verrouille le défilement de la page derrière le tiroir mobile CMS
  useEffect(() => {
    if (!mobileDrawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileDrawerOpen]);

  const openEditor = (articleId?: string) => {
    navigateModule('editor', articleId);
    setMobileDrawerOpen(false);
  };

  const loginRedirectTarget = `/compte?next=${encodeURIComponent(
    `${location.pathname}${location.search}`
  )}`;

  const hasSafeLogo = Boolean(settings.logoUrl && /^(https?:\/\/|\/)/i.test(settings.logoUrl));

  const djangoAdminUrl = useMemo(() => {
    if (/^https?:\/\//i.test(API_BASE_URL)) {
      try {
        return `${new URL(API_BASE_URL).origin}/admin/`;
      } catch {
        return '/admin/';
      }
    }
    return '/admin/';
  }, []);

  const renderSidebarInner = (onAfterSelect?: () => void) => (
    <>
      <div>
        <div className="pb-4 border-b border-[#E2DDD3] dark:border-[#262C36] flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {hasSafeLogo && (
              <img
                src={settings.logoUrl}
                alt={settings.magazineName}
                className="h-8 w-8 object-contain shrink-0 rounded-sm bg-[#FAF8F4] dark:bg-[#0D1014] p-0.5 border border-[#E2DDD3] dark:border-[#262C36]"
              />
            )}
            <div className="min-w-0">
              <Link to="/" className="font-editorial text-2xl font-bold block truncate">
                {settings.magazineName}
              </Link>
              <p className="text-xs text-[#57534E] dark:text-[#9CA3AF] mt-0.5">{texts.cms.title}</p>
            </div>
          </div>
          {onAfterSelect && (
            <button
              type="button"
              onClick={onAfterSelect}
              aria-label={texts.utility.close}
              className="lg:hidden min-w-[44px] min-h-[44px] -mr-2 -mt-1 flex items-center justify-center text-[#57534E] hover:text-[#141413] dark:text-[#9CA3AF] dark:hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Compte authentifié par le serveur */}
        <div className="my-4 p-3 bg-[#EFECE5] dark:bg-[#1B2028] border border-[#D6CEBE] dark:border-[#2C333F] text-xs space-y-1">
          {authUser ? (
            <div className="flex items-center gap-2.5">
              {authUser.avatarUrl && /^(https?:\/\/|\/)/i.test(authUser.avatarUrl) ? (
                <img
                  src={authUser.avatarUrl}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 rounded-full object-cover border border-[#D6CEBE] dark:border-[#2C333F] shrink-0"
                />
              ) : (
                <div className="w-9 h-9 rounded-full bg-[#102A43] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                  {(authUser.fullName || authUser.email || 'U')
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((p) => p[0]?.toUpperCase() || '')
                    .join('')}
                </div>
              )}
              <div className="min-w-0">
                <p className="font-semibold truncate">{authUser.fullName}</p>
                <p className="text-[11px] text-[#57534E] dark:text-[#9CA3AF] truncate">{authUser.email}</p>
                <p className="pt-0.5 text-[10px] uppercase tracking-wider font-bold text-[#102A43] dark:text-sky-300">
                  {texts.roles[authUser.role]}
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-[#57534E] dark:text-[#9CA3AF]">{texts.cms.unauthenticatedSession}</p>
              <Link
                to={loginRedirectTarget}
                onClick={onAfterSelect}
                className="inline-block px-3 py-1.5 bg-[#102A43] text-white font-semibold"
              >
                {texts.utility.login}
              </Link>
            </div>
          )}
        </div>

        <nav aria-label={texts.cms.modulesLabel} className="space-y-0.5">
          {navItems
            .filter((item) => item.allowed)
            .map((item) => {
              const Icon = item.icon;
              const active = activeModule === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    navigateModule(item.id);
                    onAfterSelect?.();
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-left transition-colors ${
                    active
                      ? 'bg-[#102A43] text-white'
                      : 'text-[#57534E] dark:text-[#D1D5DB] hover:bg-[#EFECE5] dark:hover:bg-[#1B2028]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
        </nav>

        {authUser?.isSuperuser && (
          <div className="mt-3 pt-3 border-t border-[#E2DDD3] dark:border-[#262C36]">
            <a
              href={djangoAdminUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onAfterSelect}
              className="w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-semibold text-[#102A43] dark:text-sky-300 bg-[#EFECE5]/70 dark:bg-[#1B2028] border border-[#D6CEBE] dark:border-[#2C333F] hover:bg-[#EFECE5] dark:hover:bg-[#232A35] transition-colors"
            >
              <span className="inline-flex items-center gap-2.5 min-w-0">
                <ShieldCheck className="w-4 h-4 shrink-0 text-[#B91C1C] dark:text-red-400" />
                <span className="truncate">{texts.cms.djangoAdmin}</span>
              </span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-75" />
            </a>
          </div>
        )}
      </div>

      <div className="pt-4 mt-4 border-t border-[#E2DDD3] dark:border-[#262C36] flex items-center justify-between gap-2 shrink-0">
        <Link
          to="/"
          onClick={onAfterSelect}
          className="inline-flex items-center gap-2 text-xs font-semibold text-[#102A43] dark:text-sky-300 hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{texts.nav.backToSite}</span>
        </Link>
        {authUser && (
          <button
            type="button"
            onClick={() => {
              onAfterSelect?.();
              setLogoutModalOpen(true);
            }}
            className="text-[11px] font-medium text-[#57534E] hover:text-[#B91C1C]"
          >
            {texts.utility.logout}
          </button>
        )}
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-[#FAF8F4] dark:bg-[#0D1014] text-[#141413] dark:text-[#F4F1EA] flex flex-col lg:flex-row">
      <SeoHead
        title={`${texts.cms.title} — ${settings.magazineName}`}
        description={`${texts.cms.title} — ${settings.magazineName}.`}
      />

      {/* En-tête mobile compact (< lg) sans bouton burger en haut à droite */}
      <div className="lg:hidden sticky top-0 z-30 bg-white dark:bg-[#151921] border-b border-[#E2DDD3] dark:border-[#262C36] px-4 h-14 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          {hasSafeLogo && (
            <img
              src={settings.logoUrl}
              alt=""
              className="h-7 w-7 object-contain shrink-0 rounded-sm bg-[#FAF8F4] dark:bg-[#0D1014] p-0.5 border border-[#E2DDD3] dark:border-[#262C36]"
            />
          )}
          <div className="min-w-0">
            <Link to="/" className="font-editorial text-xl font-bold truncate block">
              {settings.magazineName}
            </Link>
            <p className="text-[11px] text-[#57534E] dark:text-[#9CA3AF] truncate">{texts.cms.title}</p>
          </div>
        </div>
        {authUser && (
          <span className="text-[10px] uppercase tracking-wider font-semibold px-2 py-1 bg-[#EFECE5] dark:bg-[#1B2028] text-[#102A43] dark:text-sky-300 shrink-0">
            {texts.roles[authUser.role]}
          </span>
        )}
      </div>

      {/* Tiroir mobile (< lg) bloquant le défilement de la page en arrière-plan */}
      {mobileDrawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/50"
            aria-hidden="true"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <aside
            id="cms-mobile-drawer"
            role="dialog"
            aria-modal="true"
            aria-label={texts.cms.title}
            className="relative z-10 w-[280px] max-w-[85vw] h-[100dvh] overflow-y-auto overscroll-contain bg-white dark:bg-[#151921] border-r border-[#E2DDD3] dark:border-[#262C36] p-4 flex flex-col justify-between shadow-xl"
          >
            {renderSidebarInner(() => setMobileDrawerOpen(false))}
          </aside>
        </div>
      )}

      {/* Barre latérale CMS desktop fixe avec défilement vertical indépendant */}
      <aside
        aria-label={texts.cms.title}
        className="hidden lg:flex lg:flex-col lg:justify-between lg:w-[270px] shrink-0 lg:sticky lg:top-0 lg:h-[100dvh] lg:max-h-[100dvh] lg:overflow-y-auto overscroll-contain lg:self-start border-r border-[#E2DDD3] dark:border-[#262C36] bg-white dark:bg-[#151921] p-4"
      >
        {renderSidebarInner()}
      </aside>

      {/* Contenu principal CMS */}
      <div className="flex-1 min-w-0 p-4 md:p-8 pb-20 lg:pb-8">
        <div className="mb-6 pb-3 border-b border-[#E2DDD3] dark:border-[#262C36] flex flex-wrap items-center justify-between gap-2 text-xs text-[#57534E]">
          <div className="flex items-center gap-2">
            <FolderKanban className="w-3.5 h-3.5" />
            <span>{texts.cms.title}</span>
            <span>/</span>
            <span className="font-semibold text-[#141413] dark:text-[#FAF8F4]">
              {navItems.find((n) => n.id === activeModule)?.label || texts.nav.home}
            </span>
          </div>
          {authUser && <span>{texts.cms.accreditationLabel} {texts.roles[authUser.role]}</span>}
        </div>

        {isLoading ? (
          <div className="p-8 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] max-w-xl text-sm text-[#57534E]">
            {texts.cms.restrictedChecking}
          </div>
        ) : !authUser ? (
          <div className="p-8 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] max-w-xl space-y-4">
            <div className="flex items-center gap-2 text-[#102A43] dark:text-sky-300 font-semibold text-xs uppercase tracking-widest">
              <Lock className="w-4 h-4" />
              <span>{texts.cms.authRequired}</span>
            </div>
            <h1 className="font-editorial text-2xl font-bold">{texts.cms.accessHeading}</h1>
            <p className="text-sm text-[#57534E] dark:text-[#9CA3AF]">
              {texts.cms.accessBody}
            </p>
            <Link
              to={loginRedirectTarget}
              className="inline-block px-5 py-2.5 text-xs font-semibold bg-[#102A43] text-white hover:bg-[#163A5F]"
            >
              {texts.cms.signInAccount}
            </Link>
          </div>
        ) : !permissions.canAccessCms ? (
          <div className="p-8 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] max-w-xl space-y-4">
            <h1 className="font-editorial text-2xl font-bold">{texts.cms.restrictedHeading}</h1>
            <p className="text-sm text-[#57534E] dark:text-[#9CA3AF]">
              {texts.cms.accreditationLabel}{' '}
              <strong>{texts.roles[authUser.role]}</strong>. {texts.cms.accessBody}
            </p>
            <Link
              to="/"
              className="inline-block px-4 py-2 text-xs font-semibold bg-[#102A43] text-white"
            >
              {texts.nav.backToSite}
            </Link>
          </div>
        ) : (
          <>
            {activeModule === 'dashboard' && (
              <CmsDashboardModule onOpenEditor={openEditor} onNavigateModule={navigateModule} />
            )}
            {activeModule === 'articles' && <CmsArticlesListModule onOpenEditor={openEditor} />}
            {activeModule === 'editor' && (
              <CmsArticleEditorModule
                key={editingArticleId || 'new'}
                editingId={editingArticleId}
                onDone={() => navigateModule('articles')}
              />
            )}
            {activeModule === 'workflow' && <CmsWorkflowModule onOpenEditor={openEditor} />}
            {activeModule === 'planning' && <CmsPlanningModule onOpenEditor={openEditor} />}
            {activeModule === 'media' && <CmsMediaModule />}
            {activeModule === 'taxonomy' && <CmsTaxonomyModule />}
            {activeModule === 'team' && <CmsTeamModule />}
            {activeModule === 'comments' && <CmsCommentsModule />}
            {activeModule === 'newsletter' && <CmsNewsletterModule />}
            {activeModule === 'frontpage' && <CmsFrontPageModule />}
            {activeModule === 'live' && <CmsLiveModule />}
            {activeModule === 'multimedia' && <CmsMultimediaModule />}
            {activeModule === 'ads' && <CmsAdsModule />}
            {activeModule === 'subscriptions' && <CmsSubscriptionsModule />}
            {activeModule === 'analytics' && <CmsAnalyticsModule />}
            {activeModule === 'users' && <CmsUsersRolesModule />}
            {activeModule === 'logs' && <CmsLogsModule />}
            {activeModule === 'settings' && <CmsSettingsModule />}
          </>
        )}
      </div>

      {/* Barre inférieure mobile CMS avec accès « Plus » en bas à droite */}
      <nav
        aria-label={texts.cms.modulesLabel}
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 h-14 bg-[#FAF8F4]/95 dark:bg-[#0D1014]/95 backdrop-blur border-t border-[#E2DDD3] dark:border-[#262C36] grid grid-cols-4 text-[11px]"
      >
        <button
          type="button"
          onClick={() => navigateModule('dashboard')}
          className={`flex flex-col items-center justify-center gap-0.5 ${
            activeModule === 'dashboard'
              ? 'text-[#B91C1C] font-semibold'
              : 'text-[#57534E] dark:text-[#9CA3AF]'
          }`}
        >
          <LayoutDashboard className="w-4 h-4" />
          <span className="truncate max-w-[78px]">{texts.cms.modules.dashboard}</span>
        </button>
        {permissions.canWrite || permissions.canReview ? (
          <button
            type="button"
            onClick={() => navigateModule('articles')}
            className={`flex flex-col items-center justify-center gap-0.5 ${
              activeModule === 'articles'
                ? 'text-[#B91C1C] font-semibold'
                : 'text-[#57534E] dark:text-[#9CA3AF]'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span className="truncate max-w-[78px]">{texts.cms.modules.articles}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => navigateModule(permissions.canManageMedia ? 'media' : 'logs')}
            className={`flex flex-col items-center justify-center gap-0.5 ${
              activeModule === 'media' || activeModule === 'logs'
                ? 'text-[#B91C1C] font-semibold'
                : 'text-[#57534E] dark:text-[#9CA3AF]'
            }`}
          >
            <ImageIcon className="w-4 h-4" />
            <span className="truncate max-w-[78px]">
              {permissions.canManageMedia ? texts.cms.modules.media : texts.cms.modules.logs}
            </span>
          </button>
        )}
        <Link
          to="/"
          className="flex flex-col items-center justify-center gap-0.5 text-[#57534E] dark:text-[#9CA3AF]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span className="truncate max-w-[78px]">{texts.nav.home}</span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileDrawerOpen(true)}
          aria-expanded={mobileDrawerOpen}
          aria-controls="cms-mobile-drawer"
          className={`flex flex-col items-center justify-center gap-0.5 ${
            mobileDrawerOpen
              ? 'text-[#B91C1C] font-semibold'
              : 'text-[#102A43] dark:text-sky-300 font-semibold'
          }`}
        >
          <Plus className="w-4 h-4" />
          <span>{texts.nav.more}</span>
        </button>
      </nav>

      <LogoutConfirmModal open={logoutModalOpen} onClose={() => setLogoutModalOpen(false)} />
    </div>
  );
};

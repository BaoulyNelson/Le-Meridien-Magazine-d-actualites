/* Enveloppe complète de l'Espace Rédaction (CMS / Back-Office) avec RBAC strict côté serveur */
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowLeft,
  BarChart3,
  Calendar,
  CreditCard,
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
  Menu,
  MessageSquare,
  PenSquare,
  Radio,
  Settings,
  Tags,
  Users,
  UserCheck,
  X,
} from 'lucide-react';
import { SeoHead } from '../../components/common/SeoHead';
import { useEditorial } from '../../context/EditorialContext';
import { FR_TEXTS } from '../../i18n/fr';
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

export const CmsShell: React.FC = () => {
  const { authUser, isLoading, permissions, settings, logoutReader } = useEditorial();
  const [activeModule, setActiveModule] = useState<string>('dashboard');
  const [editingArticleId, setEditingArticleId] = useState<string | undefined>(undefined);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const navItems = [
    { id: 'dashboard', label: FR_TEXTS.cms.modules.dashboard, icon: LayoutDashboard, allowed: permissions.canAccessCms },
    { id: 'articles', label: FR_TEXTS.cms.modules.articles, icon: FileText, allowed: permissions.canWrite || permissions.canReview },
    { id: 'editor', label: FR_TEXTS.cms.modules.editor, icon: PenSquare, allowed: permissions.canWrite },
    { id: 'workflow', label: FR_TEXTS.cms.modules.workflow, icon: GitPullRequest, allowed: permissions.canWrite || permissions.canReview },
    { id: 'planning', label: FR_TEXTS.cms.modules.planning, icon: Calendar, allowed: permissions.canWrite || permissions.canReview },
    { id: 'media', label: FR_TEXTS.cms.modules.media, icon: ImageIcon, allowed: permissions.canManageMedia },
    { id: 'taxonomy', label: FR_TEXTS.cms.modules.taxonomy, icon: Tags, allowed: permissions.canReview },
    { id: 'team', label: FR_TEXTS.cms.modules.team, icon: Users, allowed: permissions.canManageUsers || permissions.canReview },
    { id: 'comments', label: FR_TEXTS.cms.modules.comments, icon: MessageSquare, allowed: permissions.canModerateComments },
    { id: 'newsletter', label: FR_TEXTS.cms.modules.newsletter, icon: Mail, allowed: permissions.canManageNewsletters },
    { id: 'frontpage', label: FR_TEXTS.cms.modules.frontpage, icon: Layout, allowed: permissions.canManageFrontPage },
    { id: 'live', label: FR_TEXTS.cms.modules.live, icon: Radio, allowed: permissions.canWrite },
    { id: 'multimedia', label: FR_TEXTS.cms.modules.multimedia, icon: Film, allowed: permissions.canWrite },
    { id: 'ads', label: FR_TEXTS.cms.modules.ads, icon: Megaphone, allowed: permissions.canManageAds },
    { id: 'subscriptions', label: FR_TEXTS.cms.modules.subscriptions, icon: CreditCard, allowed: permissions.canManageSubscriptions },
    { id: 'analytics', label: FR_TEXTS.cms.modules.analytics, icon: BarChart3, allowed: permissions.canViewAnalytics },
    { id: 'users', label: FR_TEXTS.cms.modules.users, icon: UserCheck, allowed: permissions.canManageUsers },
    { id: 'logs', label: FR_TEXTS.cms.modules.logs, icon: Activity, allowed: permissions.canAccessCms },
    { id: 'settings', label: FR_TEXTS.cms.modules.settings, icon: Settings, allowed: permissions.canEditSettings },
  ];

  useEffect(() => {
    const current = navItems.find((n) => n.id === activeModule);
    if (current && !current.allowed) {
      setActiveModule('dashboard');
    }
  }, [activeModule, permissions]);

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
    setEditingArticleId(articleId);
    setActiveModule('editor');
    setMobileDrawerOpen(false);
  };

  const renderSidebarInner = (onAfterSelect?: () => void) => (
    <>
      <div>
        <div className="pb-4 border-b border-[#E2DDD3] dark:border-[#262C36] flex items-start justify-between gap-2">
          <div>
            <Link to="/" className="font-editorial text-2xl font-bold block">
              {settings.magazineName}
            </Link>
            <p className="text-xs text-[#57534E] dark:text-[#9CA3AF] mt-0.5">{FR_TEXTS.cms.title}</p>
          </div>
          {onAfterSelect && (
            <button
              type="button"
              onClick={onAfterSelect}
              aria-label="Fermer le menu rédaction"
              className="lg:hidden min-w-[44px] min-h-[44px] -mr-2 -mt-1 flex items-center justify-center text-[#57534E] hover:text-[#141413] dark:text-[#9CA3AF] dark:hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Compte authentifié par le serveur */}
        <div className="my-4 p-3 bg-[#EFECE5] dark:bg-[#1B2028] border border-[#D6CEBE] dark:border-[#2C333F] text-xs space-y-1">
          {authUser ? (
            <>
              <p className="font-semibold truncate">{authUser.fullName}</p>
              <p className="text-[11px] text-[#57534E] dark:text-[#9CA3AF] truncate">{authUser.email}</p>
              <p className="pt-1 text-[11px] uppercase tracking-wider font-bold text-[#102A43] dark:text-sky-300">
                {FR_TEXTS.roles[authUser.role]}
              </p>
            </>
          ) : (
            <div className="space-y-2">
              <p className="text-[#57534E] dark:text-[#9CA3AF]">Session non authentifiée</p>
              <Link
                to="/compte?next=/redaction"
                onClick={onAfterSelect}
                className="inline-block px-3 py-1.5 bg-[#102A43] text-white font-semibold"
              >
                Se connecter
              </Link>
            </div>
          )}
        </div>

        <nav aria-label="Modules de rédaction" className="space-y-0.5">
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
                    if (item.id === 'editor') setEditingArticleId(undefined);
                    setActiveModule(item.id);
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
      </div>

      <div className="pt-4 mt-4 border-t border-[#E2DDD3] dark:border-[#262C36] flex items-center justify-between gap-2 shrink-0">
        <Link
          to="/"
          onClick={onAfterSelect}
          className="inline-flex items-center gap-2 text-xs font-semibold text-[#102A43] dark:text-sky-300 hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{FR_TEXTS.nav.backToSite}</span>
        </Link>
        {authUser && (
          <button
            type="button"
            onClick={() => {
              onAfterSelect?.();
              void logoutReader();
            }}
            className="text-[11px] text-[#57534E] hover:text-[#B91C1C]"
          >
            Déconnexion
          </button>
        )}
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-[#FAF8F4] dark:bg-[#0D1014] text-[#141413] dark:text-[#F4F1EA] flex flex-col lg:flex-row">
      <SeoHead
        title={`${FR_TEXTS.cms.title} — ${settings.magazineName}`}
        description="Interface rédactionnelle et gestion éditoriale du Méridien."
      />

      {/* Barre supérieure compacte sur mobile (< lg) pour ouvrir le tiroir latéral CMS */}
      <div className="lg:hidden sticky top-0 z-30 bg-white dark:bg-[#151921] border-b border-[#E2DDD3] dark:border-[#262C36] px-4 h-14 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <Link to="/" className="font-editorial text-xl font-bold truncate block">
            {settings.magazineName}
          </Link>
          <p className="text-[11px] text-[#57534E] dark:text-[#9CA3AF] truncate">{FR_TEXTS.cms.title}</p>
        </div>
        <button
          type="button"
          onClick={() => setMobileDrawerOpen(true)}
          aria-expanded={mobileDrawerOpen}
          aria-controls="cms-mobile-drawer"
          className="inline-flex items-center gap-2 px-3 min-h-[44px] text-xs font-semibold border border-[#D6CEBE] dark:border-[#2C333F] bg-[#FAF8F4] dark:bg-[#0D1014]"
        >
          <Menu className="w-4 h-4" />
          <span>Modules</span>
        </button>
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
            aria-label="Navigation de l’espace rédaction"
            className="relative z-10 w-[280px] max-w-[85vw] h-[100dvh] overflow-y-auto overscroll-contain bg-white dark:bg-[#151921] border-r border-[#E2DDD3] dark:border-[#262C36] p-4 flex flex-col justify-between shadow-xl"
          >
            {renderSidebarInner(() => setMobileDrawerOpen(false))}
          </aside>
        </div>
      )}

      {/* Barre latérale CMS desktop fixe avec défilement vertical indépendant */}
      <aside
        aria-label="Menu de l’espace rédaction"
        className="hidden lg:flex lg:flex-col lg:justify-between lg:w-[270px] shrink-0 lg:sticky lg:top-0 lg:h-[100dvh] lg:max-h-[100dvh] lg:overflow-y-auto overscroll-contain lg:self-start border-r border-[#E2DDD3] dark:border-[#262C36] bg-white dark:bg-[#151921] p-4"
      >
        {renderSidebarInner()}
      </aside>

      {/* Contenu principal CMS */}
      <div className="flex-1 min-w-0 p-4 md:p-8">
        <div className="mb-6 pb-3 border-b border-[#E2DDD3] dark:border-[#262C36] flex flex-wrap items-center justify-between gap-2 text-xs text-[#57534E]">
          <div className="flex items-center gap-2">
            <FolderKanban className="w-3.5 h-3.5" />
            <span>{FR_TEXTS.cms.title}</span>
            <span>/</span>
            <span className="font-semibold text-[#141413] dark:text-[#FAF8F4]">
              {navItems.find((n) => n.id === activeModule)?.label || 'Accueil'}
            </span>
          </div>
          {authUser && <span>Accréditation : {FR_TEXTS.roles[authUser.role]}</span>}
        </div>

        {isLoading ? (
          <div className="p-8 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] max-w-xl text-sm text-[#57534E]">
            Vérification des droits rédactionnels...
          </div>
        ) : !authUser ? (
          <div className="p-8 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] max-w-xl space-y-4">
            <div className="flex items-center gap-2 text-[#102A43] dark:text-sky-300 font-semibold text-xs uppercase tracking-widest">
              <Lock className="w-4 h-4" />
              <span>Authentification requise</span>
            </div>
            <h1 className="font-editorial text-2xl font-bold">Accès à l’espace rédaction</h1>
            <p className="text-sm text-[#57534E] dark:text-[#9CA3AF]">
              Veuillez vous connecter avec votre compte rédactionnel pour accéder aux outils éditoriaux.
            </p>
            <Link
              to="/compte?next=/redaction"
              className="inline-block px-5 py-2.5 text-xs font-semibold bg-[#102A43] text-white hover:bg-[#163A5F]"
            >
              Se connecter à mon compte
            </Link>
          </div>
        ) : !permissions.canAccessCms ? (
          <div className="p-8 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] max-w-xl space-y-4">
            <h1 className="font-editorial text-2xl font-bold">Accès réservé à la rédaction</h1>
            <p className="text-sm text-[#57534E] dark:text-[#9CA3AF]">
              Votre compte est enregistré avec le rôle{' '}
              <strong>{FR_TEXTS.roles[authUser.role]}</strong>. L’accès au back-office éditorial nécessite une accréditation attribuée par un administrateur ou un rédacteur en chef.
            </p>
            <Link
              to="/"
              className="inline-block px-4 py-2 text-xs font-semibold bg-[#102A43] text-white"
            >
              Retourner au journal
            </Link>
          </div>
        ) : (
          <>
            {activeModule === 'dashboard' && (
              <CmsDashboardModule onOpenEditor={openEditor} onNavigateModule={setActiveModule} />
            )}
            {activeModule === 'articles' && <CmsArticlesListModule onOpenEditor={openEditor} />}
            {activeModule === 'editor' && (
              <CmsArticleEditorModule
                key={editingArticleId || 'new'}
                editingId={editingArticleId}
                onDone={() => setActiveModule('articles')}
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
    </div>
  );
};

/* Contexte global de Le Méridien : connecté exclusivement à l'API Django (aucun stockage navigateur pour les données métier) */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '../api/client';
import {
  addCategorySubtopicApi,
  addInternalNoteApi,
  addJournalistApi,
  addLiveUpdateApi,
  changeArticleStatusApi,
  changePasswordApi,
  completeGoogleCallbackApi,
  confirmGoogleMergeEmailApi,
  confirmGoogleMergePasswordApi,
  confirmPasswordResetApi,
  confirmPublicNewsletterApi,
  createAdCampaignApi,
  createCmsCategoryApi,
  createCmsJobOpeningApi,
  createCmsPodcastApi,
  createCmsSubscriptionPlanApi,
  createCmsUserApi,
  createCmsVideoApi,
  createCommentApi,
  createLiveBlogApi,
  createNewsletterCampaignApi,
  createPollApi,
  deleteAvatarApi,
  deleteCmsArticleApi,
  deleteCmsCategoryApi,
  deleteCmsMediaApi,
  deleteCmsPodcastApi,
  deleteCmsPollApi,
  deleteCmsSubscriptionPlanApi,
  deleteCmsVideoApi,
  deleteGdprAccountApi,
  exportGdprApi,
  fetchAuthMe,
  fetchCmsAdInquiries,
  fetchCmsAds,
  fetchCmsAnalytics,
  fetchCmsArticles,
  fetchCmsComments,
  fetchCmsContactMessages,
  fetchCmsJobApplications,
  fetchCmsJobOpenings,
  fetchCmsLogs,
  fetchCmsMedia,
  fetchCmsNewsletters,
  fetchCmsSubscriptions,
  fetchCmsTasks,
  fetchCmsTips,
  fetchCmsUsers,
  fetchFavoritesApi,
  fetchPublicBusiness,
  fetchPublicFrontPage,
  fetchPublicMultimedia,
  fetchReaderNewslettersApi,
  fetchReadingHistoryApi,
  GoogleCallbackApiResponse,
  loginApi,
  logoutApi,
  markAdInquiryReviewedApi,
  markContactMessageReviewedApi,
  markTipReviewedApi,
  moderateCommentApi,
  reauthenticateApi,
  registerApi,
  reorderFrontPageApi,
  reportCommentApi,
  requestPasswordResetApi,
  saveCmsArticleApi,
  sendGoogleMergeEmailApi,
  setPasswordApi,
  startGoogleAuthApi,
  subscribePlanApi,
  subscribePublicNewsletterApi,
  toggleAdStatusApi,
  toggleCmsJobOpeningApi,
  toggleCmsPollApi,
  toggleFavoriteApi,
  toggleReaderNewsletterApi,
  toggleTaskApi,
  unlinkGoogleApi,
  unsubscribePublicNewsletterApi,
  updateCmsCategoryApi,
  updateCmsJobApplicationStatusApi,
  updateCmsKeyFigureApi,
  updateCmsMediaApi,
  updateCmsSettingsApi,
  updateCmsSubscriptionPlanApi,
  updateCmsUserApi,
  SubscriptionPlanInput,
  updateProfileApi,
  uploadAvatarApi,
  uploadCmsMediaApi,
  verifyEmailApi,
  voteCommentApi,
  votePollApi,
} from '../hooks/useEditorialApi';
import { applyDocumentTabIcon } from '../components/common/SeoHead';
import { CATEGORIES, FR_TEXTS, ROLE_PERMISSIONS } from '../i18n/fr';
import { AppTexts, getTexts } from '../i18n/translations';
import {
  ActivityLog,
  AdInquiryItem,
  AdvertiserCampaign,
  AnalyticsDashboardResponse,
  AnonymousTipItem,
  Article,
  ArticleStatus,
  AuthUser,
  CategoryInfo,
  CategorySlug,
  CmsSubscriptionItem,
  CmsUserItem,
  Comment,
  ContactMessageItem,
  CommentStatus,
  Dossier,
  EditorialTask,
  EventItem,
  FavoriteItem,
  JobApplicationItem,
  JobApplicationStatus,
  JobOpeningItem,
  Journalist,
  KeyFigure,
  LiveBlog,
  MediaAsset,
  NewsletterCampaign,
  NewsletterTopic,
  PhotoGallery,
  PodcastItem,
  Poll,
  ReaderAccount,
  RolePermissions,
  SiteSettings,
  SubscriptionPlan,
  SupportedLanguage,
  UserRoleId,
  VideoItem,
} from '../types/editorial';
import {
  CookieConsentChoice,
  FontSizeChoice,
  getUiPreferences,
  LanguageChoice,
  normalizeLanguageCode,
  saveCookieConsentPreference,
  saveFontSizePreference,
  saveLanguagePreference,
  saveReadingModePreference,
  saveThemePreference,
  ThemeChoice,
} from '../utils/uiPreferences';

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'info' | 'success' | 'warning';
}

const DEFAULT_SETTINGS: SiteSettings = {
  magazineName: FR_TEXTS.brand.name,
  slogan: FR_TEXTS.brand.slogan,
  editionLabel: FR_TEXTS.brand.edition,
  regionCoverage: 'Couverture internationale et régionale',
  logoUrl: '',
  faviconUrl: '',
  primaryColor: '#102A43',
  accentColor: '#B91C1C',
  defaultLanguage: 'fr',
  supportedLanguages: ['fr', 'en', 'es', 'ht'],
  contactEmail: 'redaction@exemple.org',
  legalPublisher: 'Éditeur indépendant de démonstration',
  legalAddress: 'Adresse configurable dans la console',
  demoDisclaimer: FR_TEXTS.brand.demoDisclaimer,
  seoGlobalTitle: `${FR_TEXTS.brand.name} — ${FR_TEXTS.brand.slogan}`,
  seoGlobalDescription:
    'Enquêtes, analyses politiques, économie, culture, sciences et planète.',
  cookiesPolicyVersion: '2026.1',
  socialLinks: {
    x: 'https://x.com',
    facebook: 'https://facebook.com',
    linkedin: 'https://linkedin.com',
    instagram: 'https://instagram.com',
    youtube: 'https://youtube.com',
  },
  showUtilityTicker: false,
  weatherDisplay: '',
  exchangeDisplay: '',
};

interface EditorialContextValue {
  isLoading: boolean;
  theme: ThemeChoice;
  readingMode: boolean;
  fontSize: FontSizeChoice;
  cookieConsent: CookieConsentChoice;
  language: SupportedLanguage;
  texts: AppTexts;
  authUser: AuthUser | null;
  permissions: RolePermissions;
  articles: Article[];
  publishedArticles: Article[];
  journalists: Journalist[];
  categories: CategoryInfo[];
  dossiers: Dossier[];
  videos: VideoItem[];
  podcasts: PodcastItem[];
  galleries: PhotoGallery[];
  liveBlogs: LiveBlog[];
  polls: Poll[];
  votedPolls: Record<string, string>;
  comments: Comment[];
  commentVotes: Record<string, 'up' | 'down'>;
  events: EventItem[];
  plans: SubscriptionPlan[];
  ads: AdvertiserCampaign[];
  newsletterTopics: NewsletterTopic[];
  newsletterCampaigns: NewsletterCampaign[];
  media: MediaAsset[];
  tasks: EditorialTask[];
  activityLogs: ActivityLog[];
  cmsSubscriptions: CmsSubscriptionItem[];
  cmsAnalytics: AnalyticsDashboardResponse | null;
  cmsUsers: CmsUserItem[];
  cmsTips: AnonymousTipItem[];
  cmsContactMessages: ContactMessageItem[];
  cmsAdInquiries: AdInquiryItem[];
  cmsJobOpenings: JobOpeningItem[];
  cmsJobApplications: JobApplicationItem[];
  keyFigure: KeyFigure;
  settings: SiteSettings;
  reader: ReaderAccount;
  favoriteItems: FavoriteItem[];
  recentSearches: string[];
  toasts: ToastMessage[];
  activePodcast: PodcastItem | null;
  setActivePodcast: (podcast: PodcastItem | null) => void;
  donationModalOpen: boolean;
  openDonationModal: () => void;
  closeDonationModal: () => void;
  pushToast: (text: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;
  toggleTheme: () => void;
  setReadingMode: (v: boolean) => void;
  setFontSize: (s: FontSizeChoice) => void;
  setCookieConsent: (v: 'all' | 'essential') => void;
  setLanguage: (lang: SupportedLanguage) => void;
  loginWithPassword: (email: string, password: string) => Promise<AuthUser>;
  registerReader: (email: string, fullName: string, password: string) => Promise<void>;
  logoutReader: () => Promise<void>;
  verifyEmail: (token: string) => Promise<string>;
  requestPasswordReset: (email: string) => Promise<string>;
  confirmPasswordReset: (token: string, newPassword: string) => Promise<string>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<string>;
  setInitialPassword: (newPassword: string) => Promise<AuthUser>;
  reauthenticate: (password: string) => Promise<AuthUser>;
  startGoogleAuth: (
    intent: 'login' | 'link',
    nextPath?: string
  ) => Promise<{ authorizationUrl: string; state: string; redirectUri: string }>;
  completeGoogleCallback: (params: {
    code?: string;
    state?: string;
    redirectUri?: string;
    error?: string;
  }) => Promise<GoogleCallbackApiResponse>;
  sendGoogleMergeEmail: (mergeToken: string) => Promise<string>;
  confirmGoogleMergePassword: (mergeToken: string, password: string) => Promise<AuthUser>;
  confirmGoogleMergeEmail: (token: string) => Promise<AuthUser>;
  unlinkGoogleAccount: () => Promise<AuthUser>;
  updateProfile: (patch: {
    fullName?: string;
    interests?: CategorySlug[];
    notificationsEnabled?: boolean;
  }) => Promise<void>;
  uploadAvatar: (file: File) => Promise<AuthUser>;
  deleteAvatar: () => Promise<AuthUser>;
  exportGdprData: () => Promise<Record<string, unknown>>;
  deleteReaderAccount: () => Promise<void>;
  toggleFavorite: (articleId: string) => Promise<void>;
  subscribePlan: (planId: string | null, billingCycle?: 'monthly' | 'annual') => Promise<boolean>;
  toggleInterest: (slug: CategorySlug) => Promise<void>;
  toggleNewsletterTopic: (topicId: string) => Promise<void>;
  subscribeEmailNewsletter: (email: string, topicIds?: string[]) => Promise<void>;
  confirmNewsletterToken: (token: string) => Promise<string>;
  unsubscribeNewsletterToken: (token: string) => Promise<string>;
  votePoll: (pollId: string, optionId: string) => Promise<void>;
  addComment: (articleId: string, content: string, parentId?: string) => Promise<Comment | null>;
  voteComment: (commentId: string, dir: 'up' | 'down') => Promise<void>;
  reportComment: (commentId: string) => Promise<void>;
  moderateComment: (commentId: string, status: CommentStatus, blockUser?: boolean) => Promise<void>;
  saveArticle: (
    article: Article,
    options: { isExisting: boolean; revisionNote?: string }
  ) => Promise<Article>;
  deleteArticle: (articleId: string) => Promise<void>;
  changeArticleStatus: (articleId: string, status: ArticleStatus, scheduledFor?: string) => Promise<void>;
  addInternalNote: (articleId: string, text: string) => Promise<void>;
  reorderFrontPage: (featuredId: string, subFeaturedIds: string[]) => Promise<void>;
  addLiveUpdate: (liveBlogId: string, title: string, content: string, isKeyEvent?: boolean) => Promise<void>;
  uploadMediaAsset: (input: {
    title: string;
    assetType: MediaAsset['type'] | 'auto';
    caption: string;
    credit: string;
    cropFocus?: MediaAsset['cropFocus'];
    file?: File;
    externalUrl?: string;
  }) => Promise<MediaAsset | null>;
  updateMediaAsset: (asset: MediaAsset) => Promise<void>;
  deleteMediaAsset: (mediaId: string) => Promise<void>;
  createCategory: (input: {
    slug?: string;
    name: string;
    description: string;
    accentColor: string;
    displayOrder?: number;
    subtopics?: string[];
  }) => Promise<CategoryInfo | null>;
  updateCategory: (
    slug: CategorySlug,
    input: {
      name: string;
      description: string;
      accentColor: string;
      displayOrder?: number;
      subtopics?: string[];
    }
  ) => Promise<CategoryInfo | null>;
  deleteCategory: (slug: CategorySlug) => Promise<boolean>;
  addCategorySubtopic: (slug: CategorySlug, subtopic: string) => Promise<void>;
  addJournalist: (journalist: Journalist) => Promise<Journalist | null>;
  createLiveBlog: (input: {
    title: string;
    summary: string;
    category: CategorySlug;
  }) => Promise<LiveBlog | null>;
  createPoll: (question: string, category: CategorySlug, options: string[]) => Promise<boolean>;
  togglePoll: (pollId: string) => Promise<void>;
  deletePoll: (pollId: string) => Promise<void>;
  createNewsletterCampaign: (input: {
    subject: string;
    segment: string;
    template: NewsletterCampaign['template'];
    status?: NewsletterCampaign['status'];
  }) => Promise<void>;
  toggleAdStatus: (adId: string) => Promise<void>;
  createAdCampaign: (ad: AdvertiserCampaign) => Promise<void>;
  toggleTask: (taskId: string) => Promise<void>;
  updateSettings: (settings: SiteSettings) => Promise<void>;
  createCmsUser: (input: {
    email: string;
    fullName: string;
    role: UserRoleId;
    password?: string;
    allowGoogleLogin?: boolean;
  }) => Promise<CmsUserItem>;
  updateCmsUserRole: (
    userId: string,
    patch: { role?: UserRoleId; isActive?: boolean; allowGoogleLogin?: boolean }
  ) => Promise<void>;
  markTipReviewed: (tipId: string, reviewed: boolean) => Promise<void>;
  markContactMessageReviewed: (messageId: string, reviewed: boolean) => Promise<void>;
  markAdInquiryReviewed: (inquiryId: string, reviewed: boolean) => Promise<void>;
  createJobOpening: (input: {
    title: string;
    location: string;
    team: string;
    contractType: string;
    description: string;
  }) => Promise<void>;
  toggleJobOpening: (openingId: string, isActive: boolean) => Promise<void>;
  updateJobApplicationStatus: (
    applicationId: string,
    status: JobApplicationStatus
  ) => Promise<void>;
  updateKeyFigure: (input: KeyFigure) => Promise<void>;
  createVideo: (input: {
    title: string;
    category: CategorySlug;
    duration: string;
    thumbnail: string;
    videoUrl?: string;
    summary: string;
    authorName: string;
  }) => Promise<boolean>;
  deleteVideo: (videoId: string) => Promise<void>;
  createPodcast: (input: {
    title: string;
    series: string;
    episodeNumber: number;
    durationSeconds: number;
    durationLabel: string;
    coverImage: string;
    audioUrl?: string;
    hostName: string;
    summary: string;
  }) => Promise<boolean>;
  deletePodcast: (podcastId: string) => Promise<void>;
  createSubscriptionPlan: (input: SubscriptionPlanInput) => Promise<boolean>;
  updateSubscriptionPlan: (
    planId: string,
    input: Partial<SubscriptionPlanInput>
  ) => Promise<boolean>;
  deleteSubscriptionPlan: (planId: string) => Promise<boolean>;
  addRecentSearch: (term: string) => void;
}

const EditorialContext = createContext<EditorialContextValue | null>(null);

export const EditorialProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const queryClient = useQueryClient();
  const initialPrefs = useMemo(() => getUiPreferences(), []);

  const [theme, setTheme] = useState<ThemeChoice>(initialPrefs.theme);
  const [readingMode, setReadingModeState] = useState<boolean>(initialPrefs.readingMode);
  const [fontSize, setFontSizeState] = useState<FontSizeChoice>(initialPrefs.fontSize);
  const [cookieConsent, setCookieConsentState] = useState<CookieConsentChoice>(
    initialPrefs.cookieConsent
  );
  const [explicitLanguage, setExplicitLanguage] = useState<LanguageChoice | null>(
    initialPrefs.language
  );
  const [votedPolls, setVotedPolls] = useState<Record<string, string>>({});
  const [commentVotes, setCommentVotes] = useState<Record<string, 'up' | 'down'>>({});
  const [recentSearches, setRecentSearches] = useState<string[]>([
    'Strasbourg',
    'quantique',
    'glaciers',
    'fact-check',
  ]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [activePodcast, setActivePodcast] = useState<PodcastItem | null>(null);
  const [donationModalOpen, setDonationModalOpen] = useState(false);

  const openDonationModal = useCallback(() => setDonationModalOpen(true), []);
  const closeDonationModal = useCallback(() => setDonationModalOpen(false), []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'sombre') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  const pushToast = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, text, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const handleApiError = useCallback(
    (err: unknown, fallback = 'Une erreur est survenue.') => {
      if (err instanceof ApiError) {
        pushToast(err.message, 'warning');
      } else {
        pushToast(fallback, 'warning');
      }
    },
    [pushToast]
  );

  /* ==================== Requêtes publiques ==================== */
  const frontpageQuery = useQuery({
    queryKey: ['public', 'frontpage'],
    queryFn: fetchPublicFrontPage,
  });

  const multimediaQuery = useQuery({
    queryKey: ['public', 'multimedia'],
    queryFn: fetchPublicMultimedia,
  });

  const businessQuery = useQuery({
    queryKey: ['public', 'business'],
    queryFn: fetchPublicBusiness,
  });

  /* ==================== Authentification & Lecteur ==================== */
  const authQuery = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: fetchAuthMe,
    retry: false,
  });

  const authUser = authQuery.data ?? null;
  const isLoggedIn = Boolean(authUser);
  const permissions: RolePermissions = useMemo(
    () => authUser?.permissions ?? ROLE_PERMISSIONS.lecteur,
    [authUser]
  );

  const favoritesQuery = useQuery({
    queryKey: ['reader', 'favorites'],
    queryFn: fetchFavoritesApi,
    enabled: isLoggedIn,
  });

  const historyQuery = useQuery({
    queryKey: ['reader', 'history'],
    queryFn: fetchReadingHistoryApi,
    enabled: isLoggedIn,
  });

  const readerNewslettersQuery = useQuery({
    queryKey: ['reader', 'newsletters'],
    queryFn: fetchReaderNewslettersApi,
    enabled: isLoggedIn,
  });

  /* ==================== Requêtes CMS (conditionnées au droit serveur) ==================== */
  const canCms = permissions.canAccessCms;

  const cmsArticlesQuery = useQuery({
    queryKey: ['cms', 'articles'],
    queryFn: fetchCmsArticles,
    enabled: canCms,
  });

  const cmsMediaQuery = useQuery({
    queryKey: ['cms', 'media'],
    queryFn: fetchCmsMedia,
    enabled: canCms && permissions.canManageMedia,
  });

  const cmsCommentsQuery = useQuery({
    queryKey: ['cms', 'comments'],
    queryFn: fetchCmsComments,
    enabled: canCms && permissions.canModerateComments,
  });

  const cmsNewslettersQuery = useQuery({
    queryKey: ['cms', 'newsletters'],
    queryFn: fetchCmsNewsletters,
    enabled: canCms && permissions.canManageNewsletters,
  });

  const cmsAdsQuery = useQuery({
    queryKey: ['cms', 'ads'],
    queryFn: fetchCmsAds,
    enabled: canCms && permissions.canManageAds,
  });

  const cmsSubscriptionsQuery = useQuery({
    queryKey: ['cms', 'subscriptions'],
    queryFn: fetchCmsSubscriptions,
    enabled: canCms && permissions.canManageSubscriptions,
  });

  const cmsTasksQuery = useQuery({
    queryKey: ['cms', 'tasks'],
    queryFn: fetchCmsTasks,
    enabled: canCms,
  });

  const cmsLogsQuery = useQuery({
    queryKey: ['cms', 'logs'],
    queryFn: fetchCmsLogs,
    enabled: canCms,
  });

  const cmsAnalyticsQuery = useQuery({
    queryKey: ['cms', 'analytics'],
    queryFn: fetchCmsAnalytics,
    enabled: canCms && permissions.canViewAnalytics,
  });

  const cmsUsersQuery = useQuery({
    queryKey: ['cms', 'users'],
    queryFn: fetchCmsUsers,
    enabled: canCms && permissions.canManageUsers,
  });

  const cmsTipsQuery = useQuery({
    queryKey: ['cms', 'tips'],
    queryFn: fetchCmsTips,
    enabled: canCms && permissions.canPublish,
  });

  const cmsContactMessagesQuery = useQuery({
    queryKey: ['cms', 'contact-messages'],
    queryFn: fetchCmsContactMessages,
    enabled: canCms && permissions.canModerateComments,
  });

  const cmsAdInquiriesQuery = useQuery({
    queryKey: ['cms', 'ad-inquiries'],
    queryFn: fetchCmsAdInquiries,
    enabled: canCms && permissions.canManageAds,
  });

  const cmsJobOpeningsQuery = useQuery({
    queryKey: ['cms', 'job-openings'],
    queryFn: fetchCmsJobOpenings,
    enabled: canCms && permissions.canManageUsers,
  });

  const cmsJobApplicationsQuery = useQuery({
    queryKey: ['cms', 'job-applications'],
    queryFn: fetchCmsJobApplications,
    enabled: canCms && permissions.canManageUsers,
  });

  /* ==================== Préférences UI (cookies navigateur autorisés) ==================== */
  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: ThemeChoice = prev === 'clair' ? 'sombre' : 'clair';
      saveThemePreference(next);
      return next;
    });
  }, []);

  const setReadingMode = useCallback((v: boolean) => {
    setReadingModeState(v);
    saveReadingModePreference(v);
  }, []);

  const setFontSize = useCallback((s: FontSizeChoice) => {
    setFontSizeState(s);
    saveFontSizePreference(s);
  }, []);

  const setCookieConsent = useCallback((v: 'all' | 'essential') => {
    setCookieConsentState(v);
    saveCookieConsentPreference(v);
  }, []);

  const setLanguage = useCallback((lang: SupportedLanguage) => {
    setExplicitLanguage(lang);
    saveLanguagePreference(lang);
  }, []);

  /* ==================== Actions Auth & Lecteur ==================== */
  const loginWithPassword = useCallback(
    async (email: string, password: string) => {
      const user = await loginApi(email, password);
      await queryClient.invalidateQueries({ queryKey: ['auth'] });
      await queryClient.invalidateQueries({ queryKey: ['reader'] });
      await queryClient.invalidateQueries({ queryKey: ['cms'] });
      pushToast(`Bienvenue, ${user.fullName}.`, 'success');
      return user;
    },
    [pushToast, queryClient]
  );

  const registerReader = useCallback(
    async (email: string, fullName: string, password: string) => {
      const res = await registerApi(email, fullName, password);
      await queryClient.invalidateQueries({ queryKey: ['auth'] });
      await queryClient.invalidateQueries({ queryKey: ['reader'] });
      pushToast(res.message, 'success');
    },
    [pushToast, queryClient]
  );

  const logoutReader = useCallback(async () => {
    await logoutApi();
    queryClient.setQueryData(['auth', 'me'], null);
    queryClient.removeQueries({ queryKey: ['reader'] });
    queryClient.removeQueries({ queryKey: ['cms'] });
    pushToast('Vous êtes déconnecté.', 'info');
  }, [pushToast, queryClient]);

  const verifyEmail = useCallback(
    async (token: string) => {
      const res = await verifyEmailApi(token);
      await queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
      pushToast(res.message, 'success');
      return res.message;
    },
    [pushToast, queryClient]
  );

  const requestPasswordReset = useCallback(
    async (email: string) => {
      const res = await requestPasswordResetApi(email);
      pushToast(res.message, 'info');
      return res.message;
    },
    [pushToast]
  );

  const confirmPasswordReset = useCallback(
    async (token: string, newPassword: string) => {
      const res = await confirmPasswordResetApi(token, newPassword);
      pushToast(res.message, 'success');
      return res.message;
    },
    [pushToast]
  );

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      const res = await changePasswordApi(currentPassword, newPassword);
      pushToast(res.message, 'success');
      return res.message;
    },
    [pushToast]
  );

  const setInitialPassword = useCallback(
    async (newPassword: string) => {
      const res = await setPasswordApi(newPassword);
      queryClient.setQueryData(['auth', 'me'], res.user);
      pushToast(res.message, 'success');
      return res.user;
    },
    [pushToast, queryClient]
  );

  const reauthenticate = useCallback(
    async (password: string) => {
      const res = await reauthenticateApi(password);
      queryClient.setQueryData(['auth', 'me'], res.user);
      pushToast(res.message, 'success');
      return res.user;
    },
    [pushToast, queryClient]
  );

  const startGoogleAuth = useCallback(async (intent: 'login' | 'link', nextPath = '/compte') => {
    const redirectUri = `${window.location.origin}/auth/google/callback`;
    const res = await startGoogleAuthApi({ intent, redirectUri, nextPath });
    return { ...res, redirectUri };
  }, []);

  const completeGoogleCallback = useCallback(
    async (params: { code?: string; state?: string; redirectUri?: string; error?: string }) => {
      const res = await completeGoogleCallbackApi(params);
      if (res.status === 'authenticated') {
        queryClient.setQueryData(['auth', 'me'], res.user);
        await queryClient.invalidateQueries({ queryKey: ['auth'] });
        await queryClient.invalidateQueries({ queryKey: ['reader'] });
        await queryClient.invalidateQueries({ queryKey: ['cms'] });
        await queryClient.invalidateQueries({ queryKey: ['public', 'article'] });
        pushToast(res.message, 'success');
      }
      return res;
    },
    [pushToast, queryClient]
  );

  const sendGoogleMergeEmail = useCallback(
    async (mergeToken: string) => {
      const res = await sendGoogleMergeEmailApi(mergeToken);
      pushToast(res.message, 'info');
      return res.message;
    },
    [pushToast]
  );

  const confirmGoogleMergePassword = useCallback(
    async (mergeToken: string, password: string) => {
      const res = await confirmGoogleMergePasswordApi(mergeToken, password);
      queryClient.setQueryData(['auth', 'me'], res.user);
      await queryClient.invalidateQueries({ queryKey: ['auth'] });
      await queryClient.invalidateQueries({ queryKey: ['reader'] });
      await queryClient.invalidateQueries({ queryKey: ['cms'] });
      await queryClient.invalidateQueries({ queryKey: ['public', 'article'] });
      pushToast(res.message, 'success');
      return res.user;
    },
    [pushToast, queryClient]
  );

  const confirmGoogleMergeEmail = useCallback(
    async (token: string) => {
      const res = await confirmGoogleMergeEmailApi(token);
      queryClient.setQueryData(['auth', 'me'], res.user);
      await queryClient.invalidateQueries({ queryKey: ['auth'] });
      await queryClient.invalidateQueries({ queryKey: ['reader'] });
      await queryClient.invalidateQueries({ queryKey: ['cms'] });
      await queryClient.invalidateQueries({ queryKey: ['public', 'article'] });
      pushToast(res.message, 'success');
      return res.user;
    },
    [pushToast, queryClient]
  );

  const unlinkGoogleAccount = useCallback(async () => {
    const res = await unlinkGoogleApi();
    queryClient.setQueryData(['auth', 'me'], res.user);
    await queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
    pushToast(res.message, 'success');
    return res.user;
  }, [pushToast, queryClient]);

  const updateProfile = useCallback(
    async (patch: {
      fullName?: string;
      interests?: CategorySlug[];
      notificationsEnabled?: boolean;
    }) => {
      const updated = await updateProfileApi(patch);
      queryClient.setQueryData(['auth', 'me'], updated);
      pushToast('Profil mis à jour.', 'success');
    },
    [pushToast, queryClient]
  );

  const uploadAvatar = useCallback(
    async (file: File) => {
      const updated = await uploadAvatarApi(file);
      queryClient.setQueryData(['auth', 'me'], updated);
      return updated;
    },
    [queryClient]
  );

  const deleteAvatar = useCallback(
    async () => {
      const updated = await deleteAvatarApi();
      queryClient.setQueryData(['auth', 'me'], updated);
      return updated;
    },
    [queryClient]
  );

  const exportGdprData = useCallback(async () => {
    const data = await exportGdprApi();
    pushToast('Export RGPD prêt au téléchargement.', 'success');
    return data;
  }, [pushToast]);

  const deleteReaderAccount = useCallback(async () => {
    const res = await deleteGdprAccountApi();
    queryClient.setQueryData(['auth', 'me'], null);
    queryClient.removeQueries({ queryKey: ['reader'] });
    queryClient.removeQueries({ queryKey: ['cms'] });
    pushToast(res.message, 'info');
  }, [pushToast, queryClient]);

  const toggleFavorite = useCallback(
    async (articleId: string) => {
      if (!isLoggedIn) {
        pushToast('Connectez-vous pour enregistrer vos articles favoris.', 'warning');
        return;
      }
      try {
        const res = await toggleFavoriteApi(articleId);
        await queryClient.invalidateQueries({ queryKey: ['reader', 'favorites'] });
        pushToast(
          res.saved
            ? 'Article enregistré dans vos favoris (disponible hors-ligne).'
            : 'Article retiré de vos favoris.',
          'success'
        );
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, isLoggedIn, pushToast, queryClient]
  );

  const subscribePlan = useCallback(
    async (planId: string | null, billingCycle: 'monthly' | 'annual' = 'monthly') => {
      if (!isLoggedIn) {
        pushToast('Veuillez vous connecter pour activer ou gérer un abonnement.', 'warning');
        return false;
      }
      try {
        const res = await subscribePlanApi(planId, billingCycle);
        await queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
        await queryClient.invalidateQueries({ queryKey: ['public', 'article'] });
        pushToast(res.message, 'success');
        return true;
      } catch (err) {
        handleApiError(err);
        return false;
      }
    },
    [handleApiError, isLoggedIn, pushToast, queryClient]
  );

  const toggleInterest = useCallback(
    async (slug: CategorySlug) => {
      if (!authUser) {
        pushToast('Connectez-vous pour enregistrer vos rubriques suivies.', 'warning');
        return;
      }
      try {
        const exists = authUser.interests.includes(slug);
        const next = exists
          ? authUser.interests.filter((s) => s !== slug)
          : [...authUser.interests, slug];
        const updated = await updateProfileApi({ interests: next });
        queryClient.setQueryData(['auth', 'me'], updated);
      } catch (err) {
        handleApiError(err);
      }
    },
    [authUser, handleApiError, pushToast, queryClient]
  );

  const toggleNewsletterTopic = useCallback(
    async (topicId: string) => {
      if (!isLoggedIn) {
        pushToast('Connectez-vous ou utilisez le formulaire courriel ci-dessous.', 'info');
        return;
      }
      try {
        await toggleReaderNewsletterApi(topicId);
        await queryClient.invalidateQueries({ queryKey: ['reader', 'newsletters'] });
        pushToast('Préférences newsletter mises à jour.', 'success');
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, isLoggedIn, pushToast, queryClient]
  );

  const subscribeEmailNewsletter = useCallback(
    async (email: string, topicIds = ['nl-matinale']) => {
      try {
        const res = await subscribePublicNewsletterApi(email, topicIds);
        pushToast(res.message, 'success');
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, pushToast]
  );

  const confirmNewsletterToken = useCallback(
    async (token: string) => {
      const res = await confirmPublicNewsletterApi(token);
      pushToast(res.message, 'success');
      return res.message;
    },
    [pushToast]
  );

  const unsubscribeNewsletterToken = useCallback(
    async (token: string) => {
      const res = await unsubscribePublicNewsletterApi(token);
      pushToast(res.message, 'info');
      return res.message;
    },
    [pushToast]
  );

  /* ==================== Communauté ==================== */
  const votePoll = useCallback(
    async (pollId: string, optionId: string) => {
      try {
        const updated = await votePollApi(pollId, optionId);
        setVotedPolls((prev) => ({ ...prev, [pollId]: optionId }));
        queryClient.setQueryData(['public', 'multimedia'], (old: any) => {
          if (!old) return old;
          return {
            ...old,
            polls: (old.polls || []).map((p: Poll) => (p.id === pollId ? updated : p)),
          };
        });
        pushToast('Votre vote a été enregistré.', 'success');
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, pushToast, queryClient]
  );

  const addComment = useCallback(
    async (articleId: string, content: string, parentId?: string) => {
      if (!isLoggedIn) {
        pushToast(FR_TEXTS.article.loginToComment, 'warning');
        return null;
      }
      try {
        const created = await createCommentApi(articleId, content, parentId);
        await queryClient.invalidateQueries({ queryKey: ['public', 'comments', articleId] });
        pushToast(
          created.status === 'approuve'
            ? 'Votre commentaire a été publié.'
            : 'Votre commentaire a été transmis à la modération.',
          'success'
        );
        return created;
      } catch (err) {
        handleApiError(err);
        return null;
      }
    },
    [handleApiError, isLoggedIn, pushToast, queryClient]
  );

  const voteComment = useCallback(
    async (commentId: string, dir: 'up' | 'down') => {
      try {
        await voteCommentApi(commentId, dir);
        setCommentVotes((prev) => ({ ...prev, [commentId]: dir }));
        await queryClient.invalidateQueries({ queryKey: ['public', 'comments'] });
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, queryClient]
  );

  const reportComment = useCallback(
    async (commentId: string) => {
      try {
        await reportCommentApi(commentId);
        await queryClient.invalidateQueries({ queryKey: ['public', 'comments'] });
        pushToast(FR_TEXTS.article.reported, 'warning');
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, pushToast, queryClient]
  );

  /* ==================== Actions CMS ==================== */
  const moderateComment = useCallback(
    async (commentId: string, status: CommentStatus, blockUser = false) => {
      try {
        await moderateCommentApi(commentId, status, blockUser);
        await queryClient.invalidateQueries({ queryKey: ['cms', 'comments'] });
        await queryClient.invalidateQueries({ queryKey: ['public', 'comments'] });
        pushToast('Statut du commentaire mis à jour.', 'success');
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, pushToast, queryClient]
  );

  const saveArticle = useCallback(
    async (article: Article, options: { isExisting: boolean; revisionNote?: string }) => {
      const saved = await saveCmsArticleApi(article, options);
      await queryClient.invalidateQueries({ queryKey: ['cms', 'articles'] });
      await queryClient.invalidateQueries({ queryKey: ['public', 'frontpage'] });
      await queryClient.invalidateQueries({ queryKey: ['public', 'article'] });
      pushToast('Article enregistré en base de données.', 'success');
      return saved;
    },
    [pushToast, queryClient]
  );

  const deleteArticle = useCallback(
    async (articleId: string) => {
      try {
        await deleteCmsArticleApi(articleId);
        await queryClient.invalidateQueries({ queryKey: ['cms', 'articles'] });
        await queryClient.invalidateQueries({ queryKey: ['public', 'frontpage'] });
        pushToast('Article supprimé.', 'warning');
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, pushToast, queryClient]
  );

  const changeArticleStatus = useCallback(
    async (articleId: string, status: ArticleStatus, scheduledFor?: string) => {
      try {
        await changeArticleStatusApi(articleId, status, scheduledFor);
        await queryClient.invalidateQueries({ queryKey: ['cms', 'articles'] });
        await queryClient.invalidateQueries({ queryKey: ['public', 'frontpage'] });
        pushToast(`Statut mis à jour : ${FR_TEXTS.statuses[status]}.`, 'success');
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, pushToast, queryClient]
  );

  const addInternalNote = useCallback(
    async (articleId: string, text: string) => {
      try {
        await addInternalNoteApi(articleId, text);
        await queryClient.invalidateQueries({ queryKey: ['cms', 'articles'] });
        pushToast('Note de relecture ajoutée.', 'info');
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, pushToast, queryClient]
  );

  const reorderFrontPage = useCallback(
    async (featuredId: string, subFeaturedIds: string[]) => {
      try {
        const res = await reorderFrontPageApi(featuredId, subFeaturedIds);
        await queryClient.invalidateQueries({ queryKey: ['public', 'frontpage'] });
        await queryClient.invalidateQueries({ queryKey: ['cms', 'articles'] });
        pushToast(res.message, 'success');
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, pushToast, queryClient]
  );

  const addLiveUpdate = useCallback(
    async (liveBlogId: string, title: string, content: string, isKeyEvent = false) => {
      try {
        await addLiveUpdateApi(liveBlogId, title, content, isKeyEvent);
        await queryClient.invalidateQueries({ queryKey: ['public', 'frontpage'] });
        pushToast('Mise à jour en direct publiée.', 'success');
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, pushToast, queryClient]
  );

  const uploadMediaAsset = useCallback(
    async (input: {
      title: string;
      assetType: MediaAsset['type'] | 'auto';
      caption: string;
      credit: string;
      cropFocus?: MediaAsset['cropFocus'];
      file?: File;
      externalUrl?: string;
    }) => {
      try {
        const created = await uploadCmsMediaApi(input);
        await queryClient.invalidateQueries({ queryKey: ['cms', 'media'] });
        pushToast('Fichier enregistré dans la médiathèque.', 'success');
        return created;
      } catch (err) {
        handleApiError(err);
        return null;
      }
    },
    [handleApiError, pushToast, queryClient]
  );

  const updateMediaAsset = useCallback(
    async (asset: MediaAsset) => {
      try {
        await updateCmsMediaApi(asset);
        await queryClient.invalidateQueries({ queryKey: ['cms', 'media'] });
        pushToast('Métadonnées média mises à jour.', 'success');
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, pushToast, queryClient]
  );

  const deleteMediaAsset = useCallback(
    async (mediaId: string) => {
      try {
        await deleteCmsMediaApi(mediaId);
        await queryClient.invalidateQueries({ queryKey: ['cms', 'media'] });
        pushToast('Fichier supprimé de la médiathèque.', 'warning');
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, pushToast, queryClient]
  );

  const createCategory = useCallback(
    async (input: {
      slug?: string;
      name: string;
      description: string;
      accentColor: string;
      displayOrder?: number;
      subtopics?: string[];
    }) => {
      try {
        const created = await createCmsCategoryApi(input);
        await queryClient.invalidateQueries({ queryKey: ['public', 'frontpage'] });
        pushToast(`Rubrique « ${created.name} » créée.`, 'success');
        return created;
      } catch (err) {
        handleApiError(err);
        return null;
      }
    },
    [handleApiError, pushToast, queryClient]
  );

  const updateCategory = useCallback(
    async (
      slug: CategorySlug,
      input: {
        name: string;
        description: string;
        accentColor: string;
        displayOrder?: number;
        subtopics?: string[];
      }
    ) => {
      try {
        const updated = await updateCmsCategoryApi(slug, input);
        await queryClient.invalidateQueries({ queryKey: ['public', 'frontpage'] });
        pushToast(`Rubrique « ${updated.name} » mise à jour.`, 'success');
        return updated;
      } catch (err) {
        handleApiError(err);
        return null;
      }
    },
    [handleApiError, pushToast, queryClient]
  );

  const deleteCategory = useCallback(
    async (slug: CategorySlug) => {
      try {
        await deleteCmsCategoryApi(slug);
        await queryClient.invalidateQueries({ queryKey: ['public', 'frontpage'] });
        pushToast('Rubrique supprimée.', 'warning');
        return true;
      } catch (err) {
        handleApiError(err);
        return false;
      }
    },
    [handleApiError, pushToast, queryClient]
  );

  const addCategorySubtopic = useCallback(
    async (slug: CategorySlug, subtopic: string) => {
      try {
        await addCategorySubtopicApi(slug, subtopic);
        await queryClient.invalidateQueries({ queryKey: ['public', 'frontpage'] });
        pushToast('Sous-rubrique ajoutée.', 'success');
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, pushToast, queryClient]
  );

  const addJournalist = useCallback(
    async (journalist: Journalist): Promise<Journalist | null> => {
      try {
        const created = await addJournalistApi(journalist);
        await queryClient.invalidateQueries({ queryKey: ['public', 'frontpage'] });
        pushToast('Profil journaliste ajouté.', 'success');
        return created;
      } catch (err) {
        handleApiError(err);
        return null;
      }
    },
    [handleApiError, pushToast, queryClient]
  );

  const createLiveBlog = useCallback(
    async (input: {
      title: string;
      summary: string;
      category: CategorySlug;
    }): Promise<LiveBlog | null> => {
      try {
        const created = await createLiveBlogApi(input);
        await queryClient.invalidateQueries({ queryKey: ['public', 'frontpage'] });
        pushToast(`Fil en direct « ${created.title} » créé.`, 'success');
        return created;
      } catch (err) {
        handleApiError(err);
        return null;
      }
    },
    [handleApiError, pushToast, queryClient]
  );

  const createPoll = useCallback(
    async (question: string, category: CategorySlug, options: string[]): Promise<boolean> => {
      try {
        await createPollApi(question, category, options);
        await queryClient.invalidateQueries({ queryKey: ['public', 'multimedia'] });
        pushToast('Sondage activé sur la page d’accueil.', 'success');
        return true;
      } catch (err) {
        handleApiError(err);
        return false;
      }
    },
    [handleApiError, pushToast, queryClient]
  );

  const togglePoll = useCallback(
    async (pollId: string) => {
      try {
        const updated = await toggleCmsPollApi(pollId);
        await queryClient.invalidateQueries({ queryKey: ['public', 'multimedia'] });
        pushToast(
          updated.isActive ? 'Sondage activé en Une.' : 'Sondage clôturé.',
          'success'
        );
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, pushToast, queryClient]
  );

  const deletePoll = useCallback(
    async (pollId: string) => {
      try {
        await deleteCmsPollApi(pollId);
        await queryClient.invalidateQueries({ queryKey: ['public', 'multimedia'] });
        pushToast('Sondage retiré.', 'warning');
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, pushToast, queryClient]
  );

  const createNewsletterCampaign = useCallback(
    async (input: {
      subject: string;
      segment: string;
      template: NewsletterCampaign['template'];
      status?: NewsletterCampaign['status'];
    }) => {
      try {
        await createNewsletterCampaignApi(input);
        await queryClient.invalidateQueries({ queryKey: ['cms', 'newsletters'] });
        pushToast('Campagne newsletter enregistrée.', 'success');
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, pushToast, queryClient]
  );

  const toggleAdStatus = useCallback(
    async (adId: string) => {
      try {
        await toggleAdStatusApi(adId);
        await queryClient.invalidateQueries({ queryKey: ['cms', 'ads'] });
        await queryClient.invalidateQueries({ queryKey: ['public', 'business'] });
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, queryClient]
  );

  const createAdCampaign = useCallback(
    async (ad: AdvertiserCampaign) => {
      try {
        await createAdCampaignApi(ad);
        await queryClient.invalidateQueries({ queryKey: ['cms', 'ads'] });
        await queryClient.invalidateQueries({ queryKey: ['public', 'business'] });
        pushToast('Campagne publicitaire créée.', 'success');
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, pushToast, queryClient]
  );

  const toggleTask = useCallback(
    async (taskId: string) => {
      try {
        await toggleTaskApi(taskId);
        await queryClient.invalidateQueries({ queryKey: ['cms', 'tasks'] });
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, queryClient]
  );

  const updateSettings = useCallback(
    async (nextSettings: SiteSettings) => {
      try {
        await updateCmsSettingsApi(nextSettings);
        await queryClient.invalidateQueries({ queryKey: ['public', 'business'] });
        pushToast('Paramètres généraux enregistrés.', 'success');
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, pushToast, queryClient]
  );

  const createCmsUser = useCallback(
    async (input: {
      email: string;
      fullName: string;
      role: UserRoleId;
      password?: string;
      allowGoogleLogin?: boolean;
    }) => {
      const created = await createCmsUserApi(input);
      await queryClient.invalidateQueries({ queryKey: ['cms', 'users'] });
      pushToast(`Compte créé pour ${created.fullName || created.email}.`, 'success');
      return created;
    },
    [pushToast, queryClient]
  );

  const updateCmsUserRole = useCallback(
    async (
      userId: string,
      patch: { role?: UserRoleId; isActive?: boolean; allowGoogleLogin?: boolean }
    ) => {
      try {
        await updateCmsUserApi(userId, patch);
        await queryClient.invalidateQueries({ queryKey: ['cms', 'users'] });
        await queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
        pushToast('Droits utilisateur mis à jour.', 'success');
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, pushToast, queryClient]
  );

  const markTipReviewed = useCallback(
    async (tipId: string, reviewed: boolean) => {
      try {
        await markTipReviewedApi(tipId, reviewed);
        await queryClient.invalidateQueries({ queryKey: ['cms', 'tips'] });
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, queryClient]
  );

  const markContactMessageReviewed = useCallback(
    async (messageId: string, reviewed: boolean) => {
      try {
        await markContactMessageReviewedApi(messageId, reviewed);
        await queryClient.invalidateQueries({ queryKey: ['cms', 'contact-messages'] });
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, queryClient]
  );

  const markAdInquiryReviewed = useCallback(
    async (inquiryId: string, reviewed: boolean) => {
      try {
        await markAdInquiryReviewedApi(inquiryId, reviewed);
        await queryClient.invalidateQueries({ queryKey: ['cms', 'ad-inquiries'] });
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, queryClient]
  );

  const createJobOpening = useCallback(
    async (input: {
      title: string;
      location: string;
      team: string;
      contractType: string;
      description: string;
    }) => {
      try {
        await createCmsJobOpeningApi(input);
        await queryClient.invalidateQueries({ queryKey: ['cms', 'job-openings'] });
        await queryClient.invalidateQueries({ queryKey: ['public', 'careers'] });
        pushToast('Offre d’emploi publiée.', 'success');
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, pushToast, queryClient]
  );

  const toggleJobOpening = useCallback(
    async (openingId: string, isActive: boolean) => {
      try {
        await toggleCmsJobOpeningApi(openingId, isActive);
        await queryClient.invalidateQueries({ queryKey: ['cms', 'job-openings'] });
        await queryClient.invalidateQueries({ queryKey: ['public', 'careers'] });
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, queryClient]
  );

  const updateJobApplicationStatus = useCallback(
    async (applicationId: string, status: JobApplicationStatus) => {
      try {
        await updateCmsJobApplicationStatusApi(applicationId, status);
        await queryClient.invalidateQueries({ queryKey: ['cms', 'job-applications'] });
        pushToast('Statut de candidature mis à jour.', 'success');
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, pushToast, queryClient]
  );

  const updateKeyFigure = useCallback(
    async (input: KeyFigure) => {
      try {
        await updateCmsKeyFigureApi(input);
        await queryClient.invalidateQueries({ queryKey: ['public', 'business'] });
        pushToast('Chiffre du jour mis à jour.', 'success');
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, pushToast, queryClient]
  );

  const createVideo = useCallback(
    async (input: {
      title: string;
      category: CategorySlug;
      duration: string;
      thumbnail: string;
      videoUrl?: string;
      summary: string;
      authorName: string;
    }): Promise<boolean> => {
      try {
        await createCmsVideoApi(input);
        await queryClient.invalidateQueries({ queryKey: ['public', 'multimedia'] });
        pushToast('Vidéo ajoutée.', 'success');
        return true;
      } catch (err) {
        handleApiError(err);
        return false;
      }
    },
    [handleApiError, pushToast, queryClient]
  );

  const deleteVideo = useCallback(
    async (videoId: string) => {
      try {
        await deleteCmsVideoApi(videoId);
        await queryClient.invalidateQueries({ queryKey: ['public', 'multimedia'] });
        pushToast('Vidéo retirée.', 'warning');
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, pushToast, queryClient]
  );

  const createPodcast = useCallback(
    async (input: {
      title: string;
      series: string;
      episodeNumber: number;
      durationSeconds: number;
      durationLabel: string;
      coverImage: string;
      audioUrl?: string;
      hostName: string;
      summary: string;
    }): Promise<boolean> => {
      try {
        await createCmsPodcastApi(input);
        await queryClient.invalidateQueries({ queryKey: ['public', 'multimedia'] });
        pushToast('Épisode podcast ajouté.', 'success');
        return true;
      } catch (err) {
        handleApiError(err);
        return false;
      }
    },
    [handleApiError, pushToast, queryClient]
  );

  const deletePodcast = useCallback(
    async (podcastId: string) => {
      try {
        await deleteCmsPodcastApi(podcastId);
        await queryClient.invalidateQueries({ queryKey: ['public', 'multimedia'] });
        pushToast('Épisode podcast retiré.', 'warning');
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, pushToast, queryClient]
  );

  const createSubscriptionPlan = useCallback(
    async (input: SubscriptionPlanInput): Promise<boolean> => {
      try {
        await createCmsSubscriptionPlanApi(input);
        await queryClient.invalidateQueries({ queryKey: ['public', 'business'] });
        await queryClient.invalidateQueries({ queryKey: ['cms', 'subscriptions'] });
        pushToast('Formule d’abonnement créée.', 'success');
        return true;
      } catch (err) {
        handleApiError(err);
        return false;
      }
    },
    [handleApiError, pushToast, queryClient]
  );

  const updateSubscriptionPlan = useCallback(
    async (planId: string, input: Partial<SubscriptionPlanInput>): Promise<boolean> => {
      try {
        await updateCmsSubscriptionPlanApi(planId, input);
        await queryClient.invalidateQueries({ queryKey: ['public', 'business'] });
        await queryClient.invalidateQueries({ queryKey: ['cms', 'subscriptions'] });
        pushToast('Formule d’abonnement mise à jour.', 'success');
        return true;
      } catch (err) {
        handleApiError(err);
        return false;
      }
    },
    [handleApiError, pushToast, queryClient]
  );

  const deleteSubscriptionPlan = useCallback(
    async (planId: string): Promise<boolean> => {
      try {
        await deleteCmsSubscriptionPlanApi(planId);
        await queryClient.invalidateQueries({ queryKey: ['public', 'business'] });
        await queryClient.invalidateQueries({ queryKey: ['cms', 'subscriptions'] });
        pushToast('Formule d’abonnement supprimée.', 'warning');
        return true;
      } catch (err) {
        handleApiError(err);
        return false;
      }
    },
    [handleApiError, pushToast, queryClient]
  );

  const addRecentSearch = useCallback((term: string) => {
    const clean = term.trim();
    if (!clean) return;
    setRecentSearches((prev) => [clean, ...prev.filter((t) => t !== clean)].slice(0, 6));
  }, []);

  /* ==================== Valeurs exposées ==================== */
  const categories = frontpageQuery.data?.categories ?? (frontpageQuery.isLoading ? CATEGORIES : []);
  const journalists = frontpageQuery.data?.authors ?? [];
  const dossiers = frontpageQuery.data?.dossiers ?? [];
  const liveBlogs = frontpageQuery.data?.liveBlogs ?? [];
  const publishedArticles = frontpageQuery.data?.articles ?? [];
  const articles = canCms ? (cmsArticlesQuery.data ?? publishedArticles) : publishedArticles;

  const videos = multimediaQuery.data?.videos ?? [];
  const podcasts = multimediaQuery.data?.podcasts ?? [];
  const galleries = multimediaQuery.data?.galleries ?? [];
  const events = multimediaQuery.data?.events ?? [];
  const newsletterTopics = multimediaQuery.data?.newsletterTopics ?? [];
  const polls = multimediaQuery.data?.polls ?? [];

  const plans = businessQuery.data?.plans ?? [];
  const settings = businessQuery.data?.settings ?? DEFAULT_SETTINGS;
  const language: SupportedLanguage = useMemo(() => {
    const candidate = explicitLanguage || normalizeLanguageCode(settings.defaultLanguage);
    const allowed = settings.supportedLanguages?.length
      ? settings.supportedLanguages
      : ['fr', 'en', 'es', 'ht'];
    return allowed.includes(candidate) ? candidate : normalizeLanguageCode(settings.defaultLanguage);
  }, [explicitLanguage, settings.defaultLanguage, settings.supportedLanguages]);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = language;
    }
  }, [language]);

  useEffect(() => {
    applyDocumentTabIcon(settings.logoUrl, settings.faviconUrl);
  }, [settings.logoUrl, settings.faviconUrl]);

  const texts = useMemo(() => getTexts(language), [language]);

  const keyFigure: KeyFigure = businessQuery.data?.keyFigure ?? {
    valueLabel: '',
    description: '',
    series: [],
  };
  const ads = canCms && permissions.canManageAds
    ? (cmsAdsQuery.data ?? businessQuery.data?.ads ?? [])
    : (businessQuery.data?.ads ?? []);

  const favoriteItems = favoritesQuery.data ?? [];
  const reader: ReaderAccount = useMemo(
    () => ({
      isLoggedIn,
      name: authUser?.fullName || '',
      email: authUser?.email || '',
      role: authUser?.role || 'lecteur',
      emailVerified: Boolean(authUser?.emailVerified),
      subscriptionPlanId: authUser?.subscriptionPlanId ?? null,
      favorites: favoriteItems.map((f) => f.articleId),
      readingHistory: historyQuery.data ?? [],
      interests: authUser?.interests ?? [],
      subscribedNewsletters: readerNewslettersQuery.data?.topic_ids ?? [],
      notificationsEnabled: authUser?.notificationsEnabled ?? true,
    }),
    [authUser, favoriteItems, historyQuery.data, isLoggedIn, readerNewslettersQuery.data]
  );

  const value: EditorialContextValue = {
    isLoading: frontpageQuery.isLoading || authQuery.isLoading,
    theme,
    readingMode,
    fontSize,
    cookieConsent,
    language,
    texts,
    authUser,
    permissions,
    articles,
    publishedArticles,
    journalists,
    categories,
    dossiers,
    videos,
    podcasts,
    galleries,
    liveBlogs,
    polls,
    votedPolls,
    comments: cmsCommentsQuery.data ?? [],
    commentVotes,
    events,
    plans,
    ads,
    newsletterTopics,
    newsletterCampaigns: cmsNewslettersQuery.data ?? [],
    media: cmsMediaQuery.data ?? [],
    tasks: cmsTasksQuery.data ?? [],
    activityLogs: cmsLogsQuery.data ?? [],
    cmsSubscriptions: cmsSubscriptionsQuery.data ?? [],
    cmsAnalytics: cmsAnalyticsQuery.data ?? null,
    cmsUsers: cmsUsersQuery.data ?? [],
    cmsTips: cmsTipsQuery.data ?? [],
    cmsContactMessages: cmsContactMessagesQuery.data ?? [],
    cmsAdInquiries: cmsAdInquiriesQuery.data ?? [],
    cmsJobOpenings: cmsJobOpeningsQuery.data ?? [],
    cmsJobApplications: cmsJobApplicationsQuery.data ?? [],
    keyFigure,
    settings,
    reader,
    favoriteItems,
    recentSearches,
    toasts,
    activePodcast,
    setActivePodcast,
    donationModalOpen,
    openDonationModal,
    closeDonationModal,
    pushToast,
    dismissToast,
    toggleTheme,
    setReadingMode,
    setFontSize,
    setCookieConsent,
    setLanguage,
    loginWithPassword,
    registerReader,
    logoutReader,
    verifyEmail,
    requestPasswordReset,
    confirmPasswordReset,
    changePassword,
    setInitialPassword,
    reauthenticate,
    startGoogleAuth,
    completeGoogleCallback,
    sendGoogleMergeEmail,
    confirmGoogleMergePassword,
    confirmGoogleMergeEmail,
    unlinkGoogleAccount,
    updateProfile,
    uploadAvatar,
    deleteAvatar,
    exportGdprData,
    deleteReaderAccount,
    toggleFavorite,
    subscribePlan,
    toggleInterest,
    toggleNewsletterTopic,
    subscribeEmailNewsletter,
    confirmNewsletterToken,
    unsubscribeNewsletterToken,
    votePoll,
    addComment,
    voteComment,
    reportComment,
    moderateComment,
    saveArticle,
    deleteArticle,
    changeArticleStatus,
    addInternalNote,
    reorderFrontPage,
    addLiveUpdate,
    uploadMediaAsset,
    updateMediaAsset,
    deleteMediaAsset,
    createCategory,
    updateCategory,
    deleteCategory,
    addCategorySubtopic,
    addJournalist,
    createLiveBlog,
    createPoll,
    togglePoll,
    deletePoll,
    createNewsletterCampaign,
    toggleAdStatus,
    createAdCampaign,
    toggleTask,
    updateSettings,
    createCmsUser,
    updateCmsUserRole,
    markTipReviewed,
    markContactMessageReviewed,
    markAdInquiryReviewed,
    createJobOpening,
    toggleJobOpening,
    updateJobApplicationStatus,
    updateKeyFigure,
    createVideo,
    deleteVideo,
    createPodcast,
    deletePodcast,
    createSubscriptionPlan,
    updateSubscriptionPlan,
    deleteSubscriptionPlan,
    addRecentSearch,
  };

  return <EditorialContext.Provider value={value}>{children}</EditorialContext.Provider>;
};

export function useEditorial() {
  const ctx = useContext(EditorialContext);
  if (!ctx) throw new Error('useEditorial doit être utilisé à l’intérieur de EditorialProvider');
  return ctx;
}

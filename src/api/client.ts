/* Client HTTP de l'API Django : cookies JWT httpOnly, jeton CSRF automatique, rafraîchissement single-flight et mappers snake_case <-> camelCase */
import {
  ActivityLog,
  AdInquiryItem,
  AdvertiserCampaign,
  AnalyticsDashboardResponse,
  AnonymousTipItem,
  Article,
  ArticleRevision,
  AuthUser,
  CategoryInfo,
  CategorySlug,
  CmsSubscriptionItem,
  CmsUserItem,
  Comment,
  ContactMessageItem,
  ContentBlock,
  Dossier,
  EditorialTask,
  EventItem,
  FavoriteItem,
  InternalNote,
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
  ReadingHistoryEntry,
  RolePermissions,
  SiteSettings,
  SocialAccountSummary,
  SubscriptionPlan,
  UserRoleId,
  VideoItem,
} from '../types/editorial';
import { readCookie } from '../utils/uiPreferences';

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '/api/v1';

export class ApiError extends Error {
  code: string;
  statusCode: number;
  details: unknown;

  constructor(message: string, code = 'erreur_api', statusCode = 500, details: unknown = null) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }
}

let csrfPromise: Promise<string> | null = null;
let refreshPromise: Promise<boolean> | null = null;

async function ensureCsrfToken(): Promise<string> {
  const existing = readCookie('csrftoken');
  if (existing) return existing;

  if (!csrfPromise) {
    csrfPromise = fetch(`${API_BASE_URL}/auth/csrf/`, {
      method: 'GET',
      credentials: 'include',
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        return readCookie('csrftoken') || (data?.csrfToken as string) || '';
      })
      .finally(() => {
        csrfPromise = null;
      });
  }
  return csrfPromise;
}

async function refreshSessionCookie(): Promise<boolean> {
  if (!refreshPromise) {
    const csrf = await ensureCsrfToken();
    refreshPromise = fetch(`${API_BASE_URL}/auth/refresh/`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(csrf ? { 'X-CSRFToken': csrf } : {}),
      },
    })
      .then((res) => res.ok)
      .catch(() => false)
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

function flattenValidationDetails(details: unknown): string[] {
  if (!details) return [];
  if (typeof details === 'string') return [details];
  if (Array.isArray(details)) {
    return details.flatMap((item) => flattenValidationDetails(item));
  }
  if (typeof details === 'object') {
    return Object.values(details as Record<string, unknown>).flatMap((val) =>
      flattenValidationDetails(val)
    );
  }
  return [];
}

function extractApiError(payload: unknown, fallbackStatus: number): ApiError {
  if (payload && typeof payload === 'object') {
    const obj = payload as Record<string, unknown>;
    if (obj.error && typeof obj.error === 'object') {
      const err = obj.error as Record<string, unknown>;
      const detailMessages = flattenValidationDetails(err.details);
      const baseMessage = String(
        err.message || 'Une erreur est survenue lors de l’appel serveur.'
      );
      const combinedMessage =
        detailMessages.length > 0 ? detailMessages.join(' ') : baseMessage;
      return new ApiError(
        combinedMessage,
        String(err.code || 'erreur_api'),
        Number(err.status_code || fallbackStatus),
        err.details ?? null
      );
    }
    if (typeof obj.detail === 'string') {
      return new ApiError(obj.detail, 'erreur_api', fallbackStatus, obj);
    }
  }
  return new ApiError('Erreur de communication avec le serveur.', 'erreur_reseau', fallbackStatus);
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    headers?: Record<string, string>;
    retryOnAuth?: boolean;
  } = {}
): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const retryOnAuth = options.retryOnAuth ?? true;
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;

  const headers: Record<string, string> = {
    ...(options.headers || {}),
  };

  if (!isFormData && options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    const csrf = await ensureCsrfToken();
    if (csrf) {
      headers['X-CSRFToken'] = csrf;
    }
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    credentials: 'include',
    headers,
    body:
      options.body === undefined
        ? undefined
        : isFormData
          ? (options.body as FormData)
          : JSON.stringify(options.body),
  });

  if (
    response.status === 401 &&
    retryOnAuth &&
    !path.startsWith('/auth/login') &&
    !path.startsWith('/auth/register') &&
    !path.startsWith('/auth/refresh')
  ) {
    const refreshed = await refreshSessionCookie();
    if (refreshed) {
      return apiRequest<T>(path, { ...options, retryOnAuth: false });
    }
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw extractApiError(payload, response.status);
  }
  return payload as T;
}

export function unwrapResults<T>(payload: T[] | { results?: T[] } | null | undefined): T[] {
  if (!payload) return [];
  if (Array.isArray(payload)) return payload;
  return Array.isArray(payload.results) ? payload.results : [];
}

/* ==================== Mappers snake_case -> camelCase ==================== */

export function mapPermissions(raw: Record<string, boolean> | undefined): RolePermissions {
  const p = raw || {};
  return {
    canAccessCms: Boolean(p.can_access_cms),
    canWrite: Boolean(p.can_write),
    canReview: Boolean(p.can_review),
    canPublish: Boolean(p.can_publish),
    canDeleteArticles: Boolean(p.can_delete_articles),
    canManageFrontPage: Boolean(p.can_manage_frontpage),
    canModerateComments: Boolean(p.can_moderate_comments),
    canManageMedia: Boolean(p.can_manage_media),
    canManageNewsletters: Boolean(p.can_manage_newsletters),
    canManageAds: Boolean(p.can_manage_ads),
    canManageSubscriptions: Boolean(p.can_manage_subscriptions),
    canViewAnalytics: Boolean(p.can_view_analytics),
    canManageUsers: Boolean(p.can_manage_users),
    canEditSettings: Boolean(p.can_edit_settings),
  };
}

export function mapSocialAccount(raw: Record<string, any>): SocialAccountSummary {
  return {
    provider: String(raw.provider || ''),
    providerLabel: String(raw.provider_label || raw.provider || ''),
    emailAtProvider: String(raw.email_at_provider || ''),
    linkedAt: String(raw.linked_at || ''),
    lastLoginAt: raw.last_login_at ? String(raw.last_login_at) : null,
  };
}

export function mapAuthUser(raw: Record<string, any>): AuthUser {
  return {
    id: String(raw.id),
    email: String(raw.email || ''),
    fullName: String(raw.full_name || ''),
    avatarUrl: String(raw.avatar_url || ''),
    role: (raw.role || 'lecteur') as UserRoleId,
    isSuperuser: Boolean(raw.is_superuser),
    allowGoogleLogin: Boolean(raw.allow_google_login),
    emailVerified: Boolean(raw.email_verified),
    hasPassword: raw.has_password !== undefined ? Boolean(raw.has_password) : true,
    hasRecentReauth: Boolean(raw.has_recent_reauth),
    socialAccounts: Array.isArray(raw.social_accounts)
      ? raw.social_accounts.map(mapSocialAccount)
      : [],
    permissions: mapPermissions(raw.permissions),
    subscriptionPlanId: raw.subscription_plan_id ?? null,
    interests: (raw.interests || []) as CategorySlug[],
    notificationsEnabled: raw.notifications_enabled ?? true,
    createdAt: String(raw.created_at || ''),
  };
}

export function mapCategory(raw: Record<string, any>): CategoryInfo {
  return {
    slug: raw.slug as CategorySlug,
    name: String(raw.name || ''),
    description: String(raw.description || ''),
    subtopics: Array.isArray(raw.subtopics) ? raw.subtopics : [],
    accentColor: String(raw.accent_color || '#102A43'),
    displayOrder: raw.display_order !== undefined ? Number(raw.display_order) : 0,
  };
}

export function mapAuthor(raw: Record<string, any>): Journalist {
  return {
    id: String(raw.id),
    name: String(raw.name || ''),
    role: String(raw.role_title || raw.role || 'Journaliste'),
    bio: String(raw.bio || ''),
    initials: String(raw.initials || 'RD'),
    avatarBg: String(raw.avatar_bg || '#102A43'),
    beat: String(raw.beat || '') as CategorySlug,
    email: String(raw.email || ''),
    location: String(raw.location || ''),
    articleCount: Number(raw.article_count ?? 0),
  };
}

function mapRevision(raw: Record<string, any>): ArticleRevision {
  return {
    id: String(raw.id),
    versionNumber: raw.version_number !== undefined ? Number(raw.version_number) : undefined,
    savedAt: String(raw.saved_at || ''),
    authorName: String(raw.author_name || 'Rédaction'),
    note: String(raw.note || ''),
    title: String(raw.title || ''),
  };
}

function mapInternalNote(raw: Record<string, any>): InternalNote {
  return {
    id: String(raw.id),
    authorName: String(raw.author_name || ''),
    roleLabel: String(raw.role_label || ''),
    createdAt: String(raw.created_at || ''),
    text: String(raw.text || ''),
  };
}

export function mapArticle(raw: Record<string, any>): Article {
  return {
    id: String(raw.id),
    slug: String(raw.slug || ''),
    kicker: String(raw.kicker || ''),
    title: String(raw.title || ''),
    deck: String(raw.deck || ''),
    category: String(raw.category || '') as CategorySlug,
    subtopic: String(raw.subtopic || ''),
    badge: (raw.badge ?? null) as Article['badge'],
    status: (raw.status || 'publie') as Article['status'],
    allowedTransitions: Array.isArray(raw.allowed_transitions)
      ? (raw.allowed_transitions as Article['status'][])
      : undefined,
    authorId: String(raw.author_id || ''),
    authorName: raw.author_name ? String(raw.author_name) : undefined,
    coAuthorId: raw.co_author_id ? String(raw.co_author_id) : undefined,
    publishedAt: String(raw.published_at || new Date().toISOString()),
    updatedAt: raw.updated_at ? String(raw.updated_at) : undefined,
    scheduledFor: raw.scheduled_for ? String(raw.scheduled_for) : undefined,
    readTimeMinutes: Number(raw.read_time_minutes ?? 4),
    image: String(raw.image || ''),
    imageCaption: String(raw.image_caption || ''),
    imageCredit: String(raw.image_credit || ''),
    tags: Array.isArray(raw.tags) ? raw.tags : [],
    isPremium: Boolean(raw.is_premium),
    isFeatured: Boolean(raw.is_featured),
    isSubFeatured: Boolean(raw.is_sub_featured),
    isUrgent: Boolean(raw.is_urgent),
    isDontMiss: Boolean(raw.is_dont_miss),
    views: Number(raw.views ?? 0),
    avgReadCompletion: Number(raw.avg_read_completion ?? 0),
    dossierId: raw.dossier_id ? String(raw.dossier_id) : undefined,
    factCheckVerdict: raw.fact_check_verdict || undefined,
    factCheckClaim: raw.fact_check_claim || undefined,
    seoTitle: raw.seo_title || undefined,
    seoDescription: raw.seo_description || undefined,
    seoKeyword: raw.seo_keyword || undefined,
    version: raw.version !== undefined ? Number(raw.version) : 1,
    isPaywalled: raw.is_paywalled !== undefined ? Boolean(raw.is_paywalled) : undefined,
    blocks: Array.isArray(raw.blocks) ? (raw.blocks as ContentBlock[]) : [],
    revisions: Array.isArray(raw.revisions) ? raw.revisions.map(mapRevision) : [],
    internalNotes: Array.isArray(raw.internal_notes) ? raw.internal_notes.map(mapInternalNote) : [],
    assignedReviewerId: raw.assigned_reviewer_id ? String(raw.assigned_reviewer_id) : undefined,
  };
}

export function mapDossier(raw: Record<string, any>): Dossier {
  return {
    id: String(raw.id),
    slug: String(raw.slug || ''),
    title: String(raw.title || ''),
    subtitle: String(raw.subtitle || ''),
    description: String(raw.description || ''),
    coverImage: String(raw.cover_image || ''),
    category: String(raw.category || '') as CategorySlug,
    articleIds: Array.isArray(raw.article_ids) ? raw.article_ids.map(String) : [],
    updatedAt: String(raw.updated_at || ''),
  };
}

export function mapLiveBlog(raw: Record<string, any>): LiveBlog {
  return {
    id: String(raw.id),
    slug: String(raw.slug || ''),
    title: String(raw.title || ''),
    summary: String(raw.summary || ''),
    category: String(raw.category || '') as CategorySlug,
    isActive: Boolean(raw.is_active),
    startedAt: String(raw.started_at || ''),
    updates: Array.isArray(raw.updates)
      ? raw.updates.map((u: Record<string, any>) => ({
          id: String(u.id),
          timestamp: String(u.timestamp || ''),
          title: String(u.title || ''),
          content: String(u.content || ''),
          authorName: String(u.author_name || 'Rédaction'),
          isKeyEvent: Boolean(u.is_key_event),
        }))
      : [],
  };
}

export function mapVideo(raw: Record<string, any>): VideoItem {
  return {
    id: String(raw.id),
    title: String(raw.title || ''),
    category: String(raw.category || '') as CategorySlug,
    duration: String(raw.duration || '0:00'),
    publishedAt: String(raw.published_at || ''),
    thumbnail: String(raw.thumbnail || ''),
    videoUrl: String(raw.video_url || ''),
    summary: String(raw.summary || ''),
    authorName: String(raw.author_name || ''),
    views: Number(raw.views ?? 0),
  };
}

export function mapPodcast(raw: Record<string, any>): PodcastItem {
  return {
    id: String(raw.id),
    title: String(raw.title || ''),
    series: String(raw.series || ''),
    episodeNumber: Number(raw.episode_number ?? 1),
    durationSeconds: Number(raw.duration_seconds ?? 0),
    durationLabel: String(raw.duration_label || '0 min'),
    publishedAt: String(raw.published_at || ''),
    coverImage: String(raw.cover_image || ''),
    audioUrl: String(raw.audio_url || ''),
    hostName: String(raw.host_name || ''),
    summary: String(raw.summary || ''),
  };
}

export function mapGallery(raw: Record<string, any>): PhotoGallery {
  return {
    id: String(raw.id),
    title: String(raw.title || ''),
    category: (raw.category || 'culture') as CategorySlug,
    photographer: String(raw.photographer || ''),
    publishedAt: String(raw.published_at || ''),
    description: String(raw.description || ''),
    photos: Array.isArray(raw.photos)
      ? raw.photos.map((p: Record<string, any>) => ({
          id: String(p.id),
          src: String(p.src || ''),
          caption: String(p.caption || ''),
          credit: String(p.credit || ''),
          location: String(p.location || ''),
        }))
      : [],
  };
}

export function mapPoll(raw: Record<string, any>): Poll {
  return {
    id: String(raw.id),
    question: String(raw.question || ''),
    category: String(raw.category || '') as CategorySlug,
    isActive: Boolean(raw.is_active),
    closesAt: String(raw.closes_at || ''),
    options: Array.isArray(raw.options)
      ? raw.options.map((o: Record<string, any>) => ({
          id: String(o.id),
          label: String(o.label || ''),
          votes: Number(o.votes ?? 0),
        }))
      : [],
  };
}

export function mapComment(raw: Record<string, any>): Comment {
  return {
    id: String(raw.id),
    articleId: String(raw.article_id || ''),
    authorName: String(raw.author_name || 'Lecteur'),
    authorBadge: raw.author_badge || undefined,
    createdAt: String(raw.created_at || ''),
    content: String(raw.content || ''),
    status: (raw.status || 'en_attente') as Comment['status'],
    helpfulCount: Number(raw.helpful_count ?? 0),
    notHelpfulCount: Number(raw.not_helpful_count ?? 0),
    parentId: raw.parent_id ? String(raw.parent_id) : undefined,
    isBlockedUser: Boolean(raw.is_blocked_user),
  };
}

export function mapEvent(raw: Record<string, any>): EventItem {
  return {
    id: String(raw.id),
    title: String(raw.title || ''),
    date: String(raw.event_date || raw.date || ''),
    time: String(raw.time_label || raw.time || ''),
    city: String(raw.city || ''),
    venue: String(raw.venue || ''),
    category: (raw.category || 'societe') as CategorySlug,
    description: String(raw.description || ''),
    isFree: Boolean(raw.is_free),
  };
}

export function mapNewsletterTopic(raw: Record<string, any>): NewsletterTopic {
  return {
    id: String(raw.id),
    name: String(raw.name || ''),
    frequency: String(raw.frequency || ''),
    description: String(raw.description || ''),
    subscriberCount: Number(raw.subscriber_count ?? 0),
  };
}

export function mapNewsletterCampaign(raw: Record<string, any>): NewsletterCampaign {
  return {
    id: String(raw.id),
    subject: String(raw.subject || ''),
    segment: String(raw.segment || ''),
    template: (raw.template || 'matinale') as NewsletterCampaign['template'],
    status: (raw.status || 'brouillon') as NewsletterCampaign['status'],
    sentAt: raw.sent_at ? String(raw.sent_at) : undefined,
    recipients: Number(raw.recipients ?? 0),
    openRate: Number(raw.open_rate ?? 0),
    clickRate: Number(raw.click_rate ?? 0),
  };
}

export function mapSubscriptionPlan(raw: Record<string, any>): SubscriptionPlan {
  return {
    id: String(raw.id),
    name: String(raw.name || ''),
    tagline: String(raw.tagline || ''),
    monthlyPrice: Number(raw.monthly_price ?? 0),
    annualPrice: Number(raw.annual_price ?? 0),
    features: Array.isArray(raw.features) ? raw.features : [],
    highlighted: Boolean(raw.highlighted),
  };
}

export function mapCmsSubscription(raw: Record<string, any>): CmsSubscriptionItem {
  return {
    id: String(raw.id),
    userEmail: String(raw.user_email || ''),
    userName: String(raw.user_name || ''),
    plan: mapSubscriptionPlan(raw.plan || {}),
    billingCycle: raw.billing_cycle === 'annual' ? 'annual' : 'monthly',
    isActive: Boolean(raw.is_active),
    startedAt: String(raw.started_at || ''),
    expiresAt: raw.expires_at ? String(raw.expires_at) : undefined,
  };
}

export function mapAdCampaign(raw: Record<string, any>): AdvertiserCampaign {
  return {
    id: String(raw.id),
    advertiser: String(raw.advertiser_name || raw.advertiser || 'Annonceur'),
    title: String(raw.title || ''),
    placement: (raw.placement || 'banniere_haut') as AdvertiserCampaign['placement'],
    ctaLabel: String(raw.cta_label || 'En savoir plus'),
    tagline: String(raw.tagline || ''),
    startDate: String(raw.start_date || ''),
    endDate: String(raw.end_date || ''),
    impressions: Number(raw.impressions ?? 0),
    clicks: Number(raw.clicks ?? 0),
    budgetEur: Number(raw.budget_eur ?? 0),
    active: Boolean(raw.active),
  };
}

export function mapMediaAsset(raw: Record<string, any>): MediaAsset {
  return {
    id: String(raw.id),
    title: String(raw.title || ''),
    type: (raw.asset_type || raw.type || 'document') as MediaAsset['type'],
    url: String(raw.url || ''),
    mimeType: raw.mime_type ? String(raw.mime_type) : undefined,
    originalFilename: raw.original_filename ? String(raw.original_filename) : undefined,
    fileSize: raw.file_size !== undefined ? Number(raw.file_size) : undefined,
    caption: String(raw.caption || ''),
    credit: String(raw.credit || ''),
    uploadedAt: String(raw.uploaded_at || ''),
    dimensions: raw.dimensions || undefined,
    cropFocus: (raw.crop_focus || 'center') as MediaAsset['cropFocus'],
  };
}

export function mapTask(raw: Record<string, any>): EditorialTask {
  return {
    id: String(raw.id),
    title: String(raw.title || ''),
    assigneeId: String(raw.assignee_id || ''),
    dueDate: String(raw.due_date || ''),
    priority: (raw.priority || 'normale') as EditorialTask['priority'],
    done: Boolean(raw.done),
  };
}

export function mapActivityLog(raw: Record<string, any>): ActivityLog {
  return {
    id: String(raw.id),
    actorName: String(raw.actor_name || ''),
    actorRole: (raw.actor_role || 'lecteur') as UserRoleId,
    action: String(raw.action || ''),
    target: String(raw.target || ''),
    ipAddress: raw.ip_address ? String(raw.ip_address) : null,
    userAgent: raw.user_agent ? String(raw.user_agent) : '',
    timestamp: String(raw.timestamp || ''),
  };
}

export function mapSiteSettings(raw: Record<string, any>): SiteSettings {
  const sl = raw.social_links || {};
  const rawSupported = Array.isArray(raw.supported_languages)
    ? raw.supported_languages
    : ['fr', 'en', 'es', 'ht'];
  const supported = rawSupported
    .map((l: unknown) => String(l).split('-')[0].toLowerCase())
    .filter(
      (l: string): l is 'fr' | 'en' | 'es' | 'ht' =>
        l === 'fr' || l === 'en' || l === 'es' || l === 'ht'
    );
  return {
    magazineName: String(raw.magazine_name || 'Le Méridien'),
    slogan: String(raw.slogan || "L'information vérifiée, le recul en plus."),
    editionLabel: String(raw.edition_label || 'Édition numérique internationale'),
    regionCoverage: String(raw.region_coverage || ''),
    logoUrl: String(raw.logo_url || ''),
    faviconUrl: String(raw.favicon_url || ''),
    primaryColor: String(raw.primary_color || '#102A43'),
    accentColor: String(raw.accent_color || '#B91C1C'),
    defaultLanguage: String(raw.default_language || 'fr').split('-')[0].toLowerCase(),
    supportedLanguages: supported.length > 0 ? supported : ['fr', 'en', 'es', 'ht'],
    contactEmail: String(raw.contact_email || ''),
    legalPublisher: String(raw.legal_publisher || ''),
    legalAddress: String(raw.legal_address || ''),
    demoDisclaimer: String(raw.demo_disclaimer || ''),
    seoGlobalTitle: String(raw.seo_global_title || ''),
    seoGlobalDescription: String(raw.seo_global_description || ''),
    cookiesPolicyVersion: String(raw.cookies_policy_version || '2026.1'),
    socialLinks: {
      x: String(sl.x || ''),
      facebook: String(sl.facebook || ''),
      linkedin: String(sl.linkedin || ''),
      instagram: String(sl.instagram || ''),
      youtube: String(sl.youtube || ''),
    },
    showUtilityTicker: Boolean(raw.show_utility_ticker),
    weatherDisplay: String(raw.weather_display || ''),
    exchangeDisplay: String(raw.exchange_display || ''),
  };
}

export function mapFavoriteItem(raw: Record<string, any>): FavoriteItem {
  return {
    id: String(raw.id),
    articleId: String(raw.article_id || raw.article?.id || ''),
    articleSlug: String(raw.article_slug || raw.article?.slug || ''),
    articleTitle: String(raw.article_title || raw.article?.title || ''),
    articleCategory: String(raw.article_category || raw.article?.category || '') as CategorySlug,
    article: mapArticle(raw.article || {}),
    createdAt: String(raw.created_at || ''),
  };
}

export function mapReadingHistory(raw: Record<string, any>): ReadingHistoryEntry {
  return {
    articleId: String(raw.article_id || ''),
    articleSlug: raw.article_slug ? String(raw.article_slug) : undefined,
    articleTitle: raw.article_title ? String(raw.article_title) : undefined,
    readAt: String(raw.read_at || ''),
  };
}

export function mapCmsUser(raw: Record<string, any>): CmsUserItem {
  return {
    id: String(raw.id),
    email: String(raw.email || ''),
    fullName: String(raw.full_name || ''),
    role: (raw.role || 'lecteur') as UserRoleId,
    isActive: Boolean(raw.is_active),
    emailVerified: Boolean(raw.email_verified),
    allowGoogleLogin: Boolean(raw.allow_google_login),
    createdAt: String(raw.created_at || ''),
  };
}

export function mapAnonymousTip(raw: Record<string, any>): AnonymousTipItem {
  return {
    id: String(raw.id),
    subject: String(raw.subject || ''),
    message: String(raw.message || ''),
    submittedDate: String(raw.submitted_date || ''),
    reviewed: Boolean(raw.reviewed),
  };
}

export function mapContactMessage(raw: Record<string, any>): ContactMessageItem {
  return {
    id: String(raw.id),
    senderName: String(raw.sender_name || ''),
    senderEmail: String(raw.sender_email || ''),
    subject: String(raw.subject || ''),
    message: String(raw.message || ''),
    reviewed: Boolean(raw.reviewed),
    createdAt: String(raw.created_at || ''),
  };
}

export function mapAdInquiry(raw: Record<string, any>): AdInquiryItem {
  return {
    id: String(raw.id),
    company: String(raw.company || ''),
    email: String(raw.email || ''),
    message: String(raw.message || ''),
    reviewed: Boolean(raw.reviewed),
    createdAt: String(raw.created_at || ''),
  };
}

export function mapJobOpening(raw: Record<string, any>): JobOpeningItem {
  return {
    id: String(raw.id),
    title: String(raw.title || ''),
    location: String(raw.location || ''),
    team: String(raw.team || ''),
    contractType: String(raw.contract_type || 'CDI'),
    description: String(raw.description || ''),
    isActive: raw.is_active !== undefined ? Boolean(raw.is_active) : true,
    createdAt: raw.created_at ? String(raw.created_at) : undefined,
  };
}

export function mapJobApplication(raw: Record<string, any>): JobApplicationItem {
  return {
    id: String(raw.id),
    openingId: String(raw.opening_id || ''),
    openingTitle: String(raw.opening_title || ''),
    applicantName: String(raw.applicant_name || ''),
    email: String(raw.email || ''),
    message: String(raw.message || ''),
    portfolioUrl: String(raw.portfolio_url || ''),
    status: (raw.status || 'nouvelle') as JobApplicationStatus,
    createdAt: String(raw.created_at || ''),
  };
}

export function mapKeyFigure(raw: Record<string, any>): KeyFigure {
  const rawSeries = Array.isArray(raw.series) ? raw.series : [];
  return {
    valueLabel: String(raw.value_label || ''),
    description: String(raw.description || ''),
    series: rawSeries
      .filter((pt: any) => pt && typeof pt === 'object')
      .map((pt: Record<string, any>) => ({
        annee: String(pt.annee || ''),
        valeur: Number(pt.valeur ?? pt.capacite ?? 0),
      })),
    updatedAt: raw.updated_at ? String(raw.updated_at) : undefined,
  };
}

export function mapAnalyticsDashboard(raw: Record<string, any>): AnalyticsDashboardResponse {
  const k = raw.kpis || {};
  return {
    kpis: {
      publishedArticles: Number(k.published_articles ?? 0),
      draftOrReviewArticles: Number(k.draft_or_review_articles ?? 0),
      totalViews: Number(k.total_views ?? 0),
      avgReadCompletion: Number(k.avg_read_completion ?? 0),
      activeSubscribers: Number(k.active_subscribers ?? 0),
      confirmedNewsletterSubscribers: Number(k.confirmed_newsletter_subscribers ?? 0),
      pendingComments: Number(k.pending_comments ?? 0),
      registeredUsers: Number(k.registered_users ?? 0),
    },
    byCategory: Array.isArray(raw.by_category)
      ? raw.by_category.map((row: Record<string, any>) => ({
          categoryName: String(row.category__name || row.category_id || ''),
          categoryId: String(row.category_id || '') as CategorySlug,
          articles: Number(row.articles ?? 0),
          views: Number(row.views ?? 0),
        }))
      : [],
    topArticles: Array.isArray(raw.top_articles)
      ? raw.top_articles.map((row: Record<string, any>) => ({
          id: String(row.id),
          slug: String(row.slug || ''),
          title: String(row.title || ''),
          categoryId: String(row.category_id || '') as CategorySlug,
          views: Number(row.views ?? 0),
          avgReadCompletion: Number(row.avg_read_completion ?? 0),
        }))
      : [],
    dailySeries: Array.isArray(raw.daily_series)
      ? raw.daily_series.map((row: Record<string, any>) => ({
          date: String(row.date || ''),
          visitors: Number(row.visitors ?? 0),
          pageViews: Number(row.page_views ?? 0),
          avgReadSeconds: Number(row.avg_read_seconds ?? 0),
        }))
      : [],
  };
}

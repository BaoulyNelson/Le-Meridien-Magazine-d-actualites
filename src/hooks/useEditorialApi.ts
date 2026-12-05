/* Couche d'appels API REST et hooks React Query pour Le Méridien */
import { useQuery } from '@tanstack/react-query';
import {
  apiRequest,
  mapActivityLog,
  mapAdCampaign,
  mapAdInquiry,
  mapAnalyticsDashboard,
  mapAnonymousTip,
  mapArticle,
  mapAuthor,
  mapAuthUser,
  mapCategory,
  mapCmsSubscription,
  mapCmsUser,
  mapComment,
  mapContactMessage,
  mapDossier,
  mapEvent,
  mapFavoriteItem,
  mapGallery,
  mapJobApplication,
  mapJobOpening,
  mapKeyFigure,
  mapLiveBlog,
  mapMediaAsset,
  mapNewsletterCampaign,
  mapNewsletterTopic,
  mapPodcast,
  mapPoll,
  mapReadingHistory,
  mapSiteSettings,
  mapSubscriptionPlan,
  mapTask,
  mapVideo,
  unwrapResults,
} from '../api/client';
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
  CommentStatus,
  ContactMessageItem,
  Dossier,
  EditorialTask,
  EventItem,
  FavoriteItem,
  GoogleMergeChallenge,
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
  SiteSettings,
  SubscriptionPlan,
  UserRoleId,
  VideoItem,
} from '../types/editorial';

/* ==================== Endpoints publics ==================== */

export async function fetchPublicFrontPage() {
  const res = await apiRequest<Record<string, any>>('/public/frontpage/');
  const fp = res.frontpage || {};
  const featuredId = fp.featured_id ? String(fp.featured_id) : null;
  const subIds: string[] = Array.isArray(fp.sub_featured_ids)
    ? fp.sub_featured_ids.map(String)
    : [];

  return {
    categories: (res.categories || []).map(mapCategory) as CategoryInfo[],
    authors: (res.authors || []).map(mapAuthor) as Journalist[],
    dossiers: (res.dossiers || []).map(mapDossier) as Dossier[],
    liveBlogs: (res.live_blogs || []).map(mapLiveBlog) as LiveBlog[],
    articles: (res.articles || []).map((raw: Record<string, any>) => {
      const mapped = mapArticle(raw);
      return {
        ...mapped,
        isFeatured: featuredId ? mapped.id === featuredId : mapped.isFeatured,
        isSubFeatured: subIds.length > 0 ? subIds.includes(mapped.id) : mapped.isSubFeatured,
      };
    }) as Article[],
    featuredId,
    subFeaturedIds: subIds,
  };
}

export async function fetchPublicMultimedia() {
  const res = await apiRequest<Record<string, any>>('/public/multimedia/');
  return {
    videos: (res.videos || []).map(mapVideo) as VideoItem[],
    podcasts: (res.podcasts || []).map(mapPodcast) as PodcastItem[],
    galleries: (res.galleries || []).map(mapGallery) as PhotoGallery[],
    events: (res.events || []).map(mapEvent) as EventItem[],
    newsletterTopics: (res.newsletter_topics || []).map(mapNewsletterTopic) as NewsletterTopic[],
    polls: (res.polls || []).map(mapPoll) as Poll[],
  };
}

export async function fetchPublicBusiness() {
  const res = await apiRequest<Record<string, any>>('/public/business/');
  return {
    plans: (res.plans || []).map(mapSubscriptionPlan) as SubscriptionPlan[],
    settings: mapSiteSettings(res.settings || {}) as SiteSettings,
    ads: (res.ads || []).map(mapAdCampaign) as AdvertiserCampaign[],
    keyFigure: mapKeyFigure(res.key_figure || {}) as KeyFigure,
  };
}

export async function fetchPublicArticles(params: {
  category?: string;
  subtopic?: string;
  badge?: string;
  author?: string;
  tag?: string;
  period?: 'week' | 'month';
  q?: string;
  ordering?: string;
  page?: number;
  pageSize?: number;
}) {
  const search = new URLSearchParams();
  if (params.category && params.category !== 'all') search.set('category', params.category);
  if (params.subtopic && params.subtopic !== 'Tous') search.set('subtopic', params.subtopic);
  if (params.badge && params.badge !== 'all') search.set('badge', params.badge);
  if (params.author && params.author !== 'all') search.set('author', params.author);
  if (params.tag) search.set('tag', params.tag);
  if (params.period) search.set('period', params.period);
  if (params.q) search.set('q', params.q);
  if (params.ordering) search.set('ordering', params.ordering);
  if (params.page) search.set('page', String(params.page));
  search.set('page_size', String(params.pageSize || 50));

  const res = await apiRequest<{ count?: number; results?: Record<string, any>[] }>(
    `/public/articles/?${search.toString()}`
  );
  return {
    count: Number(res.count ?? 0),
    results: unwrapResults(res).map(mapArticle),
  };
}

export async function fetchArticleBySlug(slug: string): Promise<Article> {
  const res = await apiRequest<Record<string, any>>(`/public/articles/${encodeURIComponent(slug)}/`);
  return mapArticle(res);
}

export async function fetchArticleComments(articleId: string): Promise<Comment[]> {
  const res = await apiRequest<Record<string, any>[]>(`/public/articles/${articleId}/comments/`);
  return unwrapResults(res).map(mapComment);
}

export function useArticleDetailQuery(slug?: string) {
  return useQuery({
    queryKey: ['public', 'article', slug],
    queryFn: () => fetchArticleBySlug(slug!),
    enabled: Boolean(slug),
    retry: 1,
  });
}

export function useArticleCommentsQuery(articleId?: string) {
  return useQuery({
    queryKey: ['public', 'comments', articleId],
    queryFn: () => fetchArticleComments(articleId!),
    enabled: Boolean(articleId),
  });
}

export function trackAdClickApi(adId: string) {
  return apiRequest<{ ok: boolean }>(`/public/ads/${adId}/click/`, { method: 'POST' }).catch(() => null);
}

/* ==================== Authentification & Espace lecteur ==================== */

export async function fetchAuthMe(): Promise<AuthUser | null> {
  try {
    const res = await apiRequest<Record<string, any>>('/auth/me/', { retryOnAuth: true });
    return mapAuthUser(res);
  } catch {
    return null;
  }
}

export async function loginApi(email: string, password: string): Promise<AuthUser> {
  const res = await apiRequest<{ user: Record<string, any> }>('/auth/login/', {
    method: 'POST',
    body: { email, password },
    retryOnAuth: false,
  });
  return mapAuthUser(res.user);
}

export async function registerApi(email: string, fullName: string, password: string) {
  const res = await apiRequest<{ user: Record<string, any>; message: string }>('/auth/register/', {
    method: 'POST',
    body: { email, full_name: fullName, password },
    retryOnAuth: false,
  });
  return { user: mapAuthUser(res.user), message: res.message };
}

export async function logoutApi() {
  return apiRequest<{ message: string }>('/auth/logout/', { method: 'POST', retryOnAuth: false });
}

export async function verifyEmailApi(token: string) {
  return apiRequest<{ message: string }>('/auth/verify-email/', {
    method: 'POST',
    body: { token },
    retryOnAuth: false,
  });
}

export async function requestPasswordResetApi(email: string) {
  return apiRequest<{ message: string }>('/auth/password-reset/', {
    method: 'POST',
    body: { email },
    retryOnAuth: false,
  });
}

export async function confirmPasswordResetApi(token: string, newPassword: string) {
  return apiRequest<{ message: string }>('/auth/password-reset/confirm/', {
    method: 'POST',
    body: { token, new_password: newPassword },
    retryOnAuth: false,
  });
}

export async function changePasswordApi(currentPassword: string, newPassword: string) {
  return apiRequest<{ message: string }>('/auth/change-password/', {
    method: 'POST',
    body: { current_password: currentPassword, new_password: newPassword },
    retryOnAuth: true,
  });
}

export async function setPasswordApi(newPassword: string) {
  const res = await apiRequest<{ message: string; user: Record<string, any> }>('/auth/set-password/', {
    method: 'POST',
    body: { new_password: newPassword },
    retryOnAuth: true,
  });
  return { message: res.message, user: mapAuthUser(res.user) };
}

export async function reauthenticateApi(password: string) {
  const res = await apiRequest<{ message?: string; user: Record<string, any> }>('/auth/reauthenticate/', {
    method: 'POST',
    body: { password },
    retryOnAuth: true,
  });
  return { message: res.message || 'Identité re-confirmée.', user: mapAuthUser(res.user) };
}

export type GoogleCallbackApiResponse =
  | {
      status: 'authenticated';
      user: AuthUser;
      nextPath: string;
      intent: 'login' | 'link';
      message: string;
    }
  | {
      status: 'merge_required';
      challenge: GoogleMergeChallenge;
      nextPath: string;
    };

export async function startGoogleAuthApi(params: {
  intent: 'login' | 'link';
  redirectUri: string;
  nextPath?: string;
}) {
  const res = await apiRequest<{ authorization_url: string; state: string }>('/auth/google/start/', {
    method: 'POST',
    body: {
      intent: params.intent,
      redirect_uri: params.redirectUri,
      next_path: params.nextPath || '',
    },
    retryOnAuth: params.intent === 'link',
  });
  return { authorizationUrl: res.authorization_url, state: res.state };
}

export async function completeGoogleCallbackApi(params: {
  code?: string;
  state?: string;
  redirectUri?: string;
  error?: string;
}): Promise<GoogleCallbackApiResponse> {
  const res = await apiRequest<Record<string, any>>('/auth/google/callback/', {
    method: 'POST',
    body: {
      code: params.code || '',
      state: params.state || '',
      redirect_uri: params.redirectUri || '',
      error: params.error || '',
    },
    retryOnAuth: false,
  });
  if (res.status === 'merge_required') {
    return {
      status: 'merge_required',
      challenge: {
        mergeToken: String(res.merge_token || ''),
        email: String(res.email || ''),
        providerLabel: String(res.provider_label || 'Google'),
        message: String(res.message || ''),
      },
      nextPath: String(res.next_path || '/compte'),
    };
  }
  return {
    status: 'authenticated',
    user: mapAuthUser(res.user || {}),
    nextPath: String(res.next_path || '/compte'),
    intent: res.intent === 'link' ? 'link' : 'login',
    message: String(res.message || 'Connexion réussie.'),
  };
}

export async function sendGoogleMergeEmailApi(mergeToken: string) {
  return apiRequest<{ message: string }>('/auth/google/merge/send-email/', {
    method: 'POST',
    body: { merge_token: mergeToken },
    retryOnAuth: false,
  });
}

export async function confirmGoogleMergePasswordApi(mergeToken: string, password: string) {
  const res = await apiRequest<{ status: string; user: Record<string, any>; message: string }>(
    '/auth/google/merge/confirm-password/',
    {
      method: 'POST',
      body: { merge_token: mergeToken, password },
      retryOnAuth: false,
    }
  );
  return { user: mapAuthUser(res.user), message: res.message };
}

export async function confirmGoogleMergeEmailApi(token: string) {
  const res = await apiRequest<{ status: string; user: Record<string, any>; message: string }>(
    '/auth/google/merge/confirm-email/',
    {
      method: 'POST',
      body: { token },
      retryOnAuth: false,
    }
  );
  return { user: mapAuthUser(res.user), message: res.message };
}

export async function unlinkGoogleApi() {
  const res = await apiRequest<{ message: string; user: Record<string, any> }>('/auth/google/unlink/', {
    method: 'POST',
    retryOnAuth: true,
  });
  return { message: res.message, user: mapAuthUser(res.user) };
}

export async function updateProfileApi(patch: {
  fullName?: string;
  interests?: CategorySlug[];
  notificationsEnabled?: boolean;
}): Promise<AuthUser> {
  const body: Record<string, unknown> = {};
  if (patch.fullName !== undefined) body.full_name = patch.fullName;
  if (patch.interests !== undefined) body.interests = patch.interests;
  if (patch.notificationsEnabled !== undefined) {
    body.notifications_enabled = patch.notificationsEnabled;
  }
  const res = await apiRequest<Record<string, any>>('/auth/me/', {
    method: 'PATCH',
    body,
  });
  return mapAuthUser(res);
}

export async function uploadAvatarApi(file: File): Promise<AuthUser> {
  const form = new FormData();
  form.append('file', file);
  const res = await apiRequest<Record<string, any>>('/auth/me/avatar/', {
    method: 'POST',
    body: form,
  });
  return mapAuthUser(res);
}

export async function deleteAvatarApi(): Promise<AuthUser> {
  const res = await apiRequest<Record<string, any>>('/auth/me/avatar/', {
    method: 'DELETE',
  });
  return mapAuthUser(res);
}

export async function fetchFavoritesApi(): Promise<FavoriteItem[]> {
  const res = await apiRequest<Record<string, any>[]>('/reader/favorites/');
  return unwrapResults(res).map(mapFavoriteItem);
}

export async function toggleFavoriteApi(articleId: string) {
  return apiRequest<{ saved: boolean; article_id: string }>('/reader/favorites/', {
    method: 'POST',
    body: { article_id: articleId },
  });
}

export async function fetchReadingHistoryApi(): Promise<ReadingHistoryEntry[]> {
  const res = await apiRequest<Record<string, any>[]>('/reader/history/');
  return unwrapResults(res).map(mapReadingHistory);
}

export async function fetchReaderNewslettersApi() {
  return apiRequest<{ topic_ids: string[]; is_confirmed: boolean }>('/reader/newsletters/');
}

export async function toggleReaderNewsletterApi(topicId: string) {
  return apiRequest<{ subscribed: boolean; topic_ids: string[] }>('/reader/newsletters/', {
    method: 'POST',
    body: { topic_id: topicId },
  });
}

export async function subscribePlanApi(planId: string | null, billingCycle: 'monthly' | 'annual' = 'monthly') {
  return apiRequest<{ subscription_plan_id: string | null; message: string }>('/reader/subscribe/', {
    method: 'POST',
    body: { plan_id: planId, billing_cycle: billingCycle },
  });
}

export async function exportGdprApi() {
  return apiRequest<Record<string, unknown>>('/reader/gdpr/export/');
}

export async function deleteGdprAccountApi() {
  return apiRequest<{ message: string }>('/reader/gdpr/delete/', { method: 'DELETE' });
}

/* ==================== Communauté publique ==================== */

export async function votePollApi(pollId: string, optionId: string): Promise<Poll> {
  const res = await apiRequest<Record<string, any>>(`/public/polls/${pollId}/vote/`, {
    method: 'POST',
    body: { option_id: optionId },
  });
  return mapPoll(res);
}

export async function createCommentApi(articleId: string, content: string, parentId?: string): Promise<Comment> {
  const res = await apiRequest<Record<string, any>>(`/public/articles/${articleId}/comments/`, {
    method: 'POST',
    body: { content, parent_id: parentId ?? null },
  });
  return mapComment(res);
}

export async function voteCommentApi(commentId: string, direction: 'up' | 'down'): Promise<Comment> {
  const res = await apiRequest<Record<string, any>>(`/public/comments/${commentId}/vote/`, {
    method: 'POST',
    body: { direction },
  });
  return mapComment(res);
}

export async function reportCommentApi(commentId: string) {
  return apiRequest<{ message: string }>(`/public/comments/${commentId}/report/`, {
    method: 'POST',
  });
}

export async function subscribePublicNewsletterApi(email: string, topicIds: string[] = ['nl-matinale']) {
  return apiRequest<{ message: string; is_confirmed: boolean }>('/public/newsletter/subscribe/', {
    method: 'POST',
    body: { email, topic_ids: topicIds },
  });
}

export async function confirmPublicNewsletterApi(token: string) {
  return apiRequest<{ message: string }>('/public/newsletter/confirm/', {
    method: 'POST',
    body: { token },
  });
}

export async function unsubscribePublicNewsletterApi(token: string) {
  return apiRequest<{ message: string }>('/public/newsletter/unsubscribe/', {
    method: 'POST',
    body: { token },
  });
}

export async function submitAnonymousTipApi(subject: string, message: string, website = '') {
  return apiRequest<{ id: string | null; message: string }>('/public/tips/', {
    method: 'POST',
    body: { subject, message, website },
    retryOnAuth: false,
  });
}

export async function submitContactMessageApi(input: {
  senderName: string;
  senderEmail: string;
  subject: string;
  message: string;
  website?: string;
}) {
  return apiRequest<{ id: string | null; message: string }>('/public/contact/', {
    method: 'POST',
    body: {
      sender_name: input.senderName,
      sender_email: input.senderEmail,
      subject: input.subject,
      message: input.message,
      website: input.website || '',
    },
    retryOnAuth: false,
  });
}

export async function submitAdInquiryApi(input: {
  company: string;
  email: string;
  message?: string;
  website?: string;
}) {
  return apiRequest<{ id: string | null; message: string }>('/public/ad-inquiries/', {
    method: 'POST',
    body: {
      company: input.company,
      email: input.email,
      message: input.message || '',
      website: input.website || '',
    },
    retryOnAuth: false,
  });
}

export async function fetchPublicCareersApi(): Promise<JobOpeningItem[]> {
  const res = await apiRequest<{ results?: Record<string, any>[] } | Record<string, any>[]>('/public/careers/');
  return unwrapResults(res).map(mapJobOpening);
}

export async function submitCareerApplicationApi(input: {
  openingId: string;
  applicantName: string;
  email: string;
  message: string;
  portfolioUrl?: string;
  website?: string;
}) {
  return apiRequest<{ id: string | null; message: string }>('/public/careers/apply/', {
    method: 'POST',
    body: {
      opening_id: input.openingId,
      applicant_name: input.applicantName,
      email: input.email,
      message: input.message,
      portfolio_url: input.portfolioUrl || '',
      website: input.website || '',
    },
    retryOnAuth: false,
  });
}

/* ==================== Back-office rédactionnel (CMS) ==================== */

export async function fetchCmsArticles(): Promise<Article[]> {
  const res = await apiRequest<{ results?: Record<string, any>[] } | Record<string, any>[]>(
    '/cms/articles/?page_size=100'
  );
  return unwrapResults(res).map(mapArticle);
}

export async function fetchCmsArticleById(articleId: string): Promise<Article> {
  const res = await apiRequest<Record<string, any>>(`/cms/articles/${articleId}/`);
  return mapArticle(res);
}

export async function saveCmsArticleApi(
  article: Article,
  options: { isExisting: boolean; revisionNote?: string }
): Promise<Article> {
  const payload = {
    slug: article.slug || undefined,
    kicker: article.kicker,
    title: article.title,
    deck: article.deck,
    category: article.category,
    subtopic: article.subtopic,
    badge: article.badge,
    author_id: article.authorId,
    co_author: article.coAuthorId || null,
    scheduled_for: article.scheduledFor ? new Date(article.scheduledFor).toISOString() : null,
    image: article.image,
    image_caption: article.imageCaption,
    image_credit: article.imageCredit,
    tags: article.tags,
    is_premium: article.isPremium,
    is_featured: article.isFeatured,
    is_sub_featured: article.isSubFeatured,
    is_urgent: article.isUrgent,
    is_dont_miss: article.isDontMiss,
    fact_check_verdict: article.factCheckVerdict || null,
    fact_check_claim: article.factCheckClaim || '',
    seo_title: article.seoTitle || '',
    seo_description: article.seoDescription || '',
    seo_keyword: article.seoKeyword || '',
    blocks: article.blocks,
    version: article.version,
    revision_note: options.revisionNote || 'Sauvegarde de l’éditeur',
  };

  if (options.isExisting) {
    const saved = await apiRequest<Record<string, any>>(`/cms/articles/${article.id}/`, {
      method: 'PATCH',
      body: payload,
      headers: article.version ? { 'If-Match': `"${article.version}"` } : {},
    });
    return fetchCmsArticleById(String(saved.id || article.id));
  }

  const created = await apiRequest<Record<string, any>>('/cms/articles/', {
    method: 'POST',
    body: payload,
  });
  return fetchCmsArticleById(String(created.id));
}

export async function deleteCmsArticleApi(articleId: string) {
  return apiRequest<void>(`/cms/articles/${articleId}/`, { method: 'DELETE' });
}

export async function changeArticleStatusApi(
  articleId: string,
  status: ArticleStatus,
  scheduledFor?: string
): Promise<Article> {
  const res = await apiRequest<Record<string, any>>(`/cms/articles/${articleId}/workflow/`, {
    method: 'POST',
    body: {
      status,
      ...(scheduledFor ? { scheduled_for: new Date(scheduledFor).toISOString() } : {}),
    },
  });
  return mapArticle(res);
}

export async function addInternalNoteApi(articleId: string, text: string) {
  return apiRequest<Record<string, any>>(`/cms/articles/${articleId}/notes/`, {
    method: 'POST',
    body: { text },
  });
}

export async function fetchCmsMedia(): Promise<MediaAsset[]> {
  const res = await apiRequest<{ results?: Record<string, any>[] } | Record<string, any>[]>(
    '/cms/media/?page_size=100'
  );
  return unwrapResults(res).map(mapMediaAsset);
}

export async function uploadCmsMediaApi(input: {
  title: string;
  assetType: MediaAsset['type'] | 'auto';
  caption: string;
  credit: string;
  cropFocus?: MediaAsset['cropFocus'];
  file?: File;
  externalUrl?: string;
}): Promise<MediaAsset> {
  const form = new FormData();
  form.append('title', input.title);
  form.append('asset_type', input.assetType || 'auto');
  form.append('caption', input.caption);
  form.append('credit', input.credit);
  form.append('crop_focus', input.cropFocus || 'center');
  if (input.file) {
    form.append('file', input.file);
  } else if (input.externalUrl) {
    form.append('external_url', input.externalUrl);
  }
  const res = await apiRequest<Record<string, any>>('/cms/media/', {
    method: 'POST',
    body: form,
  });
  return mapMediaAsset(res);
}

export async function updateCmsMediaApi(asset: MediaAsset): Promise<MediaAsset> {
  const res = await apiRequest<Record<string, any>>(`/cms/media/${asset.id}/`, {
    method: 'PATCH',
    body: {
      title: asset.title,
      caption: asset.caption,
      credit: asset.credit,
      crop_focus: asset.cropFocus || 'center',
    },
  });
  return mapMediaAsset(res);
}

export async function deleteCmsMediaApi(mediaId: string): Promise<void> {
  await apiRequest<void>(`/cms/media/${mediaId}/`, { method: 'DELETE' });
}

export async function reorderFrontPageApi(featuredId: string, subFeaturedIds: string[]) {
  return apiRequest<{ featured_id: string; sub_featured_ids: string[]; message: string }>(
    '/cms/frontpage/',
    {
      method: 'PUT',
      body: { featured_id: featuredId, sub_featured_ids: subFeaturedIds },
    }
  );
}

export async function createCmsCategoryApi(input: {
  slug?: string;
  name: string;
  description: string;
  accentColor: string;
  displayOrder?: number;
  subtopics?: string[];
}): Promise<CategoryInfo> {
  const res = await apiRequest<Record<string, any>>('/cms/categories/', {
    method: 'POST',
    body: {
      ...(input.slug ? { slug: input.slug } : {}),
      name: input.name,
      description: input.description,
      accent_color: input.accentColor,
      display_order: input.displayOrder ?? 0,
      ...(input.subtopics ? { subtopics_list: input.subtopics } : {}),
    },
  });
  return mapCategory(res);
}

export async function updateCmsCategoryApi(
  slug: CategorySlug,
  input: {
    name: string;
    description: string;
    accentColor: string;
    displayOrder?: number;
    subtopics?: string[];
  }
): Promise<CategoryInfo> {
  const res = await apiRequest<Record<string, any>>(`/cms/categories/${encodeURIComponent(slug)}/`, {
    method: 'PATCH',
    body: {
      name: input.name,
      description: input.description,
      accent_color: input.accentColor,
      display_order: input.displayOrder ?? 0,
      ...(input.subtopics ? { subtopics_list: input.subtopics } : {}),
    },
  });
  return mapCategory(res);
}

export async function deleteCmsCategoryApi(slug: CategorySlug): Promise<void> {
  await apiRequest<void>(`/cms/categories/${encodeURIComponent(slug)}/`, { method: 'DELETE' });
}

export async function addCategorySubtopicApi(slug: CategorySlug, name: string): Promise<CategoryInfo> {
  const res = await apiRequest<Record<string, any>>(`/cms/categories/${slug}/subtopics/`, {
    method: 'POST',
    body: { name },
  });
  return mapCategory(res);
}

export async function addJournalistApi(journalist: Journalist): Promise<Journalist> {
  const res = await apiRequest<Record<string, any>>('/cms/authors/', {
    method: 'POST',
    body: {
      id: journalist.id,
      name: journalist.name,
      role_title: journalist.role,
      bio: journalist.bio,
      initials: journalist.initials,
      avatar_bg: journalist.avatarBg,
      beat: journalist.beat,
      email: journalist.email,
      location: journalist.location,
    },
  });
  return mapAuthor(res);
}

export async function fetchCmsComments(): Promise<Comment[]> {
  const res = await apiRequest<{ results?: Record<string, any>[] } | Record<string, any>[]>(
    '/cms/comments/?page_size=100'
  );
  return unwrapResults(res).map(mapComment);
}

export async function moderateCommentApi(
  commentId: string,
  status: CommentStatus,
  blockUser = false
): Promise<Comment> {
  const res = await apiRequest<Record<string, any>>(`/cms/comments/${commentId}/moderate/`, {
    method: 'POST',
    body: { status, block_user: blockUser },
  });
  return mapComment(res);
}

export async function createPollApi(question: string, category: CategorySlug, options: string[]): Promise<Poll> {
  const res = await apiRequest<Record<string, any>>('/cms/polls/', {
    method: 'POST',
    body: { question, category, options },
  });
  return mapPoll(res);
}

export async function toggleCmsPollApi(pollId: string): Promise<Poll> {
  const res = await apiRequest<Record<string, any>>(`/cms/polls/${pollId}/toggle/`, {
    method: 'POST',
  });
  return mapPoll(res);
}

export async function deleteCmsPollApi(pollId: string): Promise<void> {
  await apiRequest<void>(`/cms/polls/${pollId}/`, { method: 'DELETE' });
}

export async function addLiveUpdateApi(
  liveBlogId: string,
  title: string,
  content: string,
  isKeyEvent = false
) {
  return apiRequest<Record<string, any>>(`/cms/live-blogs/${liveBlogId}/updates/`, {
    method: 'POST',
    body: { title, content, is_key_event: isKeyEvent },
  });
}

export async function createLiveBlogApi(input: {
  title: string;
  summary: string;
  category: CategorySlug;
}): Promise<LiveBlog> {
  const nowId = `lb-${Date.now()}`;
  const slugBase = input.title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  const res = await apiRequest<Record<string, any>>('/cms/live-blogs/', {
    method: 'POST',
    body: {
      id: nowId,
      slug: `${slugBase || 'direct'}-${Date.now().toString().slice(-5)}`,
      title: input.title,
      summary: input.summary,
      category: input.category,
      is_active: true,
    },
  });
  return {
    id: String(res.id),
    slug: String(res.slug),
    title: String(res.title),
    summary: String(res.summary || ''),
    category: String(res.category || input.category),
    isActive: Boolean(res.is_active ?? true),
    startedAt: String(res.started_at || new Date().toISOString()),
    updates: [],
  };
}

export async function fetchCmsNewsletters(): Promise<NewsletterCampaign[]> {
  const res = await apiRequest<{ results?: Record<string, any>[] } | Record<string, any>[]>(
    '/cms/newsletters/?page_size=100'
  );
  return unwrapResults(res).map(mapNewsletterCampaign);
}

export async function createNewsletterCampaignApi(input: {
  subject: string;
  segment: string;
  template: NewsletterCampaign['template'];
  status?: NewsletterCampaign['status'];
}): Promise<NewsletterCampaign> {
  const res = await apiRequest<Record<string, any>>('/cms/newsletters/', {
    method: 'POST',
    body: {
      subject: input.subject,
      segment: input.segment,
      template: input.template,
      status: input.status || 'envoyee',
    },
  });
  return mapNewsletterCampaign(res);
}

export async function fetchCmsAds(): Promise<AdvertiserCampaign[]> {
  const res = await apiRequest<{ results?: Record<string, any>[] } | Record<string, any>[]>(
    '/cms/ads/?page_size=100'
  );
  return unwrapResults(res).map(mapAdCampaign);
}

export async function createAdCampaignApi(ad: AdvertiserCampaign): Promise<AdvertiserCampaign> {
  const res = await apiRequest<Record<string, any>>('/cms/ads/', {
    method: 'POST',
    body: {
      advertiser: ad.advertiser,
      title: ad.title,
      placement: ad.placement,
      cta_label: ad.ctaLabel,
      tagline: ad.tagline,
      start_date: ad.startDate,
      end_date: ad.endDate,
      budget_eur: ad.budgetEur,
      active: ad.active,
    },
  });
  return mapAdCampaign(res);
}

export async function toggleAdStatusApi(adId: string): Promise<AdvertiserCampaign> {
  const res = await apiRequest<Record<string, any>>(`/cms/ads/${adId}/toggle/`, {
    method: 'POST',
  });
  return mapAdCampaign(res);
}

export async function fetchCmsSubscriptions(): Promise<CmsSubscriptionItem[]> {
  const res = await apiRequest<{ results?: Record<string, any>[] } | Record<string, any>[]>(
    '/cms/subscriptions/?page_size=100'
  );
  return unwrapResults(res).map(mapCmsSubscription);
}

export interface SubscriptionPlanInput {
  id?: string;
  name: string;
  tagline: string;
  monthlyPrice: number;
  annualPrice: number;
  features: string[];
  highlighted?: boolean;
}

export async function createCmsSubscriptionPlanApi(
  input: SubscriptionPlanInput
): Promise<SubscriptionPlan> {
  const body: Record<string, unknown> = {
    name: input.name,
    tagline: input.tagline,
    monthly_price: input.monthlyPrice,
    annual_price: input.annualPrice,
    features: input.features,
    highlighted: Boolean(input.highlighted),
  };
  if (input.id?.trim()) body.id = input.id.trim();
  const res = await apiRequest<Record<string, any>>('/cms/subscription-plans/', {
    method: 'POST',
    body,
  });
  return mapSubscriptionPlan(res);
}

export async function updateCmsSubscriptionPlanApi(
  planId: string,
  input: Partial<SubscriptionPlanInput>
): Promise<SubscriptionPlan> {
  const body: Record<string, unknown> = {};
  if (input.name !== undefined) body.name = input.name;
  if (input.tagline !== undefined) body.tagline = input.tagline;
  if (input.monthlyPrice !== undefined) body.monthly_price = input.monthlyPrice;
  if (input.annualPrice !== undefined) body.annual_price = input.annualPrice;
  if (input.features !== undefined) body.features = input.features;
  if (input.highlighted !== undefined) body.highlighted = input.highlighted;
  const res = await apiRequest<Record<string, any>>(
    `/cms/subscription-plans/${encodeURIComponent(planId)}/`,
    {
      method: 'PATCH',
      body,
    }
  );
  return mapSubscriptionPlan(res);
}

export async function deleteCmsSubscriptionPlanApi(planId: string): Promise<void> {
  await apiRequest<void>(`/cms/subscription-plans/${encodeURIComponent(planId)}/`, {
    method: 'DELETE',
  });
}

export async function fetchCmsTasks(): Promise<EditorialTask[]> {
  const res = await apiRequest<{ results?: Record<string, any>[] } | Record<string, any>[]>(
    '/cms/tasks/?page_size=100'
  );
  return unwrapResults(res).map(mapTask);
}

export async function toggleTaskApi(taskId: string): Promise<EditorialTask> {
  const res = await apiRequest<Record<string, any>>(`/cms/tasks/${taskId}/toggle/`, {
    method: 'POST',
  });
  return mapTask(res);
}

export async function fetchCmsLogs(): Promise<ActivityLog[]> {
  const res = await apiRequest<{ results?: Record<string, any>[] } | Record<string, any>[]>(
    '/cms/logs/?page_size=100'
  );
  return unwrapResults(res).map(mapActivityLog);
}

export async function updateCmsSettingsApi(settings: SiteSettings): Promise<SiteSettings> {
  const res = await apiRequest<Record<string, any>>('/cms/settings/', {
    method: 'PUT',
    body: {
      magazine_name: settings.magazineName,
      slogan: settings.slogan,
      edition_label: settings.editionLabel,
      region_coverage: settings.regionCoverage,
      logo_url: settings.logoUrl,
      favicon_url: settings.faviconUrl,
      primary_color: settings.primaryColor,
      accent_color: settings.accentColor,
      default_language: settings.defaultLanguage,
      supported_languages: settings.supportedLanguages,
      contact_email: settings.contactEmail,
      legal_publisher: settings.legalPublisher,
      legal_address: settings.legalAddress,
      demo_disclaimer: settings.demoDisclaimer,
      seo_global_title: settings.seoGlobalTitle,
      seo_global_description: settings.seoGlobalDescription,
      cookies_policy_version: settings.cookiesPolicyVersion,
      social_links: settings.socialLinks,
      show_utility_ticker: settings.showUtilityTicker,
      weather_display: settings.weatherDisplay,
      exchange_display: settings.exchangeDisplay,
    },
  });
  return mapSiteSettings(res);
}

export async function fetchCmsAnalytics(): Promise<AnalyticsDashboardResponse> {
  const res = await apiRequest<Record<string, any>>('/cms/analytics/');
  return mapAnalyticsDashboard(res);
}

export async function fetchCmsUsers(): Promise<CmsUserItem[]> {
  const res = await apiRequest<{ results?: Record<string, any>[] } | Record<string, any>[]>(
    '/cms/users/?page_size=100'
  );
  return unwrapResults(res).map(mapCmsUser);
}

export async function createCmsUserApi(input: {
  email: string;
  fullName: string;
  role: UserRoleId;
  password?: string;
  allowGoogleLogin?: boolean;
}): Promise<CmsUserItem> {
  const res = await apiRequest<Record<string, any>>('/cms/users/', {
    method: 'POST',
    body: {
      email: input.email,
      full_name: input.fullName,
      role: input.role,
      password: input.password || '',
      allow_google_login: Boolean(input.allowGoogleLogin),
    },
  });
  return mapCmsUser(res);
}

export async function updateCmsUserApi(
  userId: string,
  patch: { role?: UserRoleId; isActive?: boolean; allowGoogleLogin?: boolean }
): Promise<CmsUserItem> {
  const body: Record<string, unknown> = {};
  if (patch.role !== undefined) body.role = patch.role;
  if (patch.isActive !== undefined) body.is_active = patch.isActive;
  if (patch.allowGoogleLogin !== undefined) body.allow_google_login = patch.allowGoogleLogin;
  const res = await apiRequest<Record<string, any>>(`/cms/users/${userId}/`, {
    method: 'PATCH',
    body,
  });
  return mapCmsUser(res);
}

export async function fetchCmsTips(): Promise<AnonymousTipItem[]> {
  const res = await apiRequest<{ results?: Record<string, any>[] } | Record<string, any>[]>(
    '/cms/tips/?page_size=100'
  );
  return unwrapResults(res).map(mapAnonymousTip);
}

export async function markTipReviewedApi(tipId: string, reviewed: boolean): Promise<AnonymousTipItem> {
  const res = await apiRequest<Record<string, any>>(`/cms/tips/${tipId}/`, {
    method: 'PATCH',
    body: { reviewed },
  });
  return mapAnonymousTip(res);
}

export async function fetchCmsContactMessages(): Promise<ContactMessageItem[]> {
  const res = await apiRequest<{ results?: Record<string, any>[] } | Record<string, any>[]>(
    '/cms/contact-messages/?page_size=100'
  );
  return unwrapResults(res).map(mapContactMessage);
}

export async function markContactMessageReviewedApi(
  messageId: string,
  reviewed: boolean
): Promise<ContactMessageItem> {
  const res = await apiRequest<Record<string, any>>(`/cms/contact-messages/${messageId}/`, {
    method: 'PATCH',
    body: { reviewed },
  });
  return mapContactMessage(res);
}

export async function fetchCmsAdInquiries(): Promise<AdInquiryItem[]> {
  const res = await apiRequest<{ results?: Record<string, any>[] } | Record<string, any>[]>(
    '/cms/ad-inquiries/?page_size=100'
  );
  return unwrapResults(res).map(mapAdInquiry);
}

export async function markAdInquiryReviewedApi(
  inquiryId: string,
  reviewed: boolean
): Promise<AdInquiryItem> {
  const res = await apiRequest<Record<string, any>>(`/cms/ad-inquiries/${inquiryId}/`, {
    method: 'PATCH',
    body: { reviewed },
  });
  return mapAdInquiry(res);
}

export async function fetchCmsJobOpenings(): Promise<JobOpeningItem[]> {
  const res = await apiRequest<{ results?: Record<string, any>[] } | Record<string, any>[]>(
    '/cms/job-openings/?page_size=100'
  );
  return unwrapResults(res).map(mapJobOpening);
}

export async function createCmsJobOpeningApi(input: {
  title: string;
  location: string;
  team: string;
  contractType: string;
  description: string;
}): Promise<JobOpeningItem> {
  const res = await apiRequest<Record<string, any>>('/cms/job-openings/', {
    method: 'POST',
    body: {
      title: input.title,
      location: input.location,
      team: input.team,
      contract_type: input.contractType,
      description: input.description,
      is_active: true,
    },
  });
  return mapJobOpening(res);
}

export async function toggleCmsJobOpeningApi(
  openingId: string,
  isActive: boolean
): Promise<JobOpeningItem> {
  const res = await apiRequest<Record<string, any>>(`/cms/job-openings/${openingId}/`, {
    method: 'PATCH',
    body: { is_active: isActive },
  });
  return mapJobOpening(res);
}

export async function fetchCmsJobApplications(): Promise<JobApplicationItem[]> {
  const res = await apiRequest<{ results?: Record<string, any>[] } | Record<string, any>[]>(
    '/cms/job-applications/?page_size=100'
  );
  return unwrapResults(res).map(mapJobApplication);
}

export async function updateCmsJobApplicationStatusApi(
  applicationId: string,
  status: JobApplicationStatus
): Promise<JobApplicationItem> {
  const res = await apiRequest<Record<string, any>>(`/cms/job-applications/${applicationId}/`, {
    method: 'PATCH',
    body: { status },
  });
  return mapJobApplication(res);
}

export async function updateCmsKeyFigureApi(input: KeyFigure): Promise<KeyFigure> {
  const res = await apiRequest<Record<string, any>>('/cms/key-figure/', {
    method: 'PUT',
    body: {
      value_label: input.valueLabel,
      description: input.description,
      series: input.series,
    },
  });
  return mapKeyFigure(res);
}

export async function createCmsVideoApi(input: {
  title: string;
  category: CategorySlug;
  duration: string;
  thumbnail: string;
  videoUrl?: string;
  summary: string;
  authorName: string;
}): Promise<VideoItem> {
  const res = await apiRequest<Record<string, any>>('/cms/videos/', {
    method: 'POST',
    body: {
      title: input.title,
      category: input.category,
      duration: input.duration,
      thumbnail: input.thumbnail,
      video_url: input.videoUrl || '',
      summary: input.summary,
      author_name: input.authorName,
    },
  });
  return mapVideo(res);
}

export async function deleteCmsVideoApi(videoId: string): Promise<void> {
  await apiRequest<void>(`/cms/videos/${encodeURIComponent(videoId)}/`, { method: 'DELETE' });
}

export async function createCmsPodcastApi(input: {
  title: string;
  series: string;
  episodeNumber: number;
  durationSeconds: number;
  durationLabel: string;
  coverImage: string;
  audioUrl?: string;
  hostName: string;
  summary: string;
}): Promise<PodcastItem> {
  const res = await apiRequest<Record<string, any>>('/cms/podcasts/', {
    method: 'POST',
    body: {
      title: input.title,
      series: input.series,
      episode_number: input.episodeNumber,
      duration_seconds: input.durationSeconds,
      duration_label: input.durationLabel,
      cover_image: input.coverImage,
      audio_url: input.audioUrl || '',
      host_name: input.hostName,
      summary: input.summary,
    },
  });
  return mapPodcast(res);
}

export async function deleteCmsPodcastApi(podcastId: string): Promise<void> {
  await apiRequest<void>(`/cms/podcasts/${encodeURIComponent(podcastId)}/`, { method: 'DELETE' });
}

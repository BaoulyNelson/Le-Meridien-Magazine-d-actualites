/* Types du modèle éditorial, de l'authentification serveur et du back-office de Le Méridien */

export type CategorySlug = string;

export type SupportedLanguage = 'fr' | 'en' | 'es' | 'ht';

export type ArticleBadge = 'Exclusif' | 'Enquête' | 'Analyse' | 'Opinion' | 'Fact-check' | null;

export type ArticleStatus =
  | 'brouillon'
  | 'relecture'
  | 'valide'
  | 'programme'
  | 'publie'
  | 'archive';

export type UserRoleId =
  | 'administrateur'
  | 'redacteur_en_chef'
  | 'editeur'
  | 'journaliste'
  | 'correspondant'
  | 'photographe'
  | 'moderateur'
  | 'responsable_pub'
  | 'lecteur';

export interface RolePermissions {
  canAccessCms: boolean;
  canWrite: boolean;
  canReview: boolean;
  canPublish: boolean;
  canDeleteArticles: boolean;
  canManageFrontPage: boolean;
  canModerateComments: boolean;
  canManageMedia: boolean;
  canManageNewsletters: boolean;
  canManageAds: boolean;
  canManageSubscriptions: boolean;
  canViewAnalytics: boolean;
  canManageUsers: boolean;
  canEditSettings: boolean;
}

export interface SocialAccountSummary {
  provider: string;
  providerLabel: string;
  emailAtProvider: string;
  linkedAt: string;
  lastLoginAt: string | null;
}

export interface GoogleMergeChallenge {
  mergeToken: string;
  email: string;
  providerLabel: string;
  message: string;
}

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  avatarUrl?: string;
  role: UserRoleId;
  isSuperuser: boolean;
  allowGoogleLogin: boolean;
  emailVerified: boolean;
  hasPassword: boolean;
  hasRecentReauth: boolean;
  socialAccounts: SocialAccountSummary[];
  permissions: RolePermissions;
  subscriptionPlanId: string | null;
  interests: CategorySlug[];
  notificationsEnabled: boolean;
  createdAt: string;
}

export interface CmsUserItem {
  id: string;
  email: string;
  fullName: string;
  role: UserRoleId;
  isActive: boolean;
  emailVerified: boolean;
  allowGoogleLogin: boolean;
  createdAt: string;
}

export interface CategoryInfo {
  slug: CategorySlug;
  name: string;
  description: string;
  subtopics: string[];
  accentColor: string;
  displayOrder?: number;
}

export interface Journalist {
  id: string;
  name: string;
  role: string;
  bio: string;
  initials: string;
  avatarBg: string;
  beat: CategorySlug;
  email: string;
  location: string;
  articleCount: number;
}

export interface GalleryBlockImage {
  id: string;
  src: string;
  caption?: string;
  credit?: string;
}

export type ContentBlock =
  | { id: string; type: 'paragraph'; text: string }
  | { id: string; type: 'subheading'; text: string }
  | { id: string; type: 'quote'; text: string; attribution?: string }
  | { id: string; type: 'image'; src: string; caption: string; credit: string }
  | { id: string; type: 'gallery'; title?: string; images: GalleryBlockImage[] }
  | { id: string; type: 'callout'; title: string; text: string }
  | { id: string; type: 'list'; title?: string; items: string[] }
  | { id: string; type: 'table'; caption: string; headers: string[]; rows: string[][] }
  | { id: string; type: 'video'; title: string; duration: string; thumbnail: string }
  | {
      id: string;
      type: 'chart';
      title: string;
      subtitle: string;
      unit: string;
      data: { label: string; value: number; secondary?: number }[];
    }
  | { id: string; type: 'readAlso'; articleSlug: string; label?: string };

export interface ArticleRevision {
  id: string;
  versionNumber?: number;
  savedAt: string;
  authorName: string;
  note: string;
  title: string;
}

export interface InternalNote {
  id: string;
  authorName: string;
  roleLabel: string;
  createdAt: string;
  text: string;
}

export interface Article {
  id: string;
  slug: string;
  kicker: string;
  title: string;
  deck: string;
  category: CategorySlug;
  subtopic: string;
  badge: ArticleBadge;
  status: ArticleStatus;
  allowedTransitions?: ArticleStatus[];
  authorId: string;
  authorName?: string;
  coAuthorId?: string;
  publishedAt: string;
  updatedAt?: string;
  scheduledFor?: string;
  readTimeMinutes: number;
  image: string;
  imageCaption: string;
  imageCredit: string;
  tags: string[];
  isPremium: boolean;
  isFeatured: boolean;
  isSubFeatured: boolean;
  isUrgent: boolean;
  isDontMiss: boolean;
  views: number;
  avgReadCompletion: number;
  dossierId?: string;
  factCheckVerdict?: 'Vrai' | 'Plutôt vrai' | 'Trompeur' | 'Faux' | 'Incomplet';
  factCheckClaim?: string;
  seoTitle?: string;
  seoDescription?: string;
  seoKeyword?: string;
  version?: number;
  isPaywalled?: boolean;
  blocks: ContentBlock[];
  revisions: ArticleRevision[];
  internalNotes: InternalNote[];
  assignedReviewerId?: string;
}

export interface Dossier {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  coverImage: string;
  category: CategorySlug;
  articleIds: string[];
  updatedAt: string;
}

export interface VideoItem {
  id: string;
  title: string;
  category: CategorySlug;
  duration: string;
  publishedAt: string;
  thumbnail: string;
  videoUrl?: string;
  summary: string;
  authorName: string;
  views: number;
}

export interface PodcastItem {
  id: string;
  title: string;
  series: string;
  episodeNumber: number;
  durationSeconds: number;
  durationLabel: string;
  publishedAt: string;
  coverImage: string;
  audioUrl?: string;
  hostName: string;
  summary: string;
}

export interface GalleryPhoto {
  id: string;
  src: string;
  caption: string;
  credit: string;
  location: string;
}

export interface PhotoGallery {
  id: string;
  title: string;
  category: CategorySlug;
  photographer: string;
  publishedAt: string;
  description: string;
  photos: GalleryPhoto[];
}

export interface LiveBlogUpdate {
  id: string;
  timestamp: string;
  title: string;
  content: string;
  authorName: string;
  isKeyEvent?: boolean;
}

export interface LiveBlog {
  id: string;
  slug: string;
  title: string;
  summary: string;
  category: CategorySlug;
  isActive: boolean;
  startedAt: string;
  updates: LiveBlogUpdate[];
}

export interface PollOption {
  id: string;
  label: string;
  votes: number;
}

export interface Poll {
  id: string;
  question: string;
  category: CategorySlug;
  isActive: boolean;
  closesAt: string;
  options: PollOption[];
}

export type CommentStatus = 'approuve' | 'en_attente' | 'rejete' | 'signale';

export interface Comment {
  id: string;
  articleId: string;
  authorName: string;
  authorBadge?: string;
  createdAt: string;
  content: string;
  status: CommentStatus;
  helpfulCount: number;
  notHelpfulCount: number;
  parentId?: string;
  isBlockedUser?: boolean;
}

export interface EventItem {
  id: string;
  title: string;
  date: string;
  time: string;
  city: string;
  venue: string;
  category: CategorySlug;
  description: string;
  isFree: boolean;
}

export interface SubscriptionPlan {
  id: string;
  name: string;
  tagline: string;
  monthlyPrice: number;
  annualPrice: number;
  features: string[];
  highlighted?: boolean;
}

export interface CmsSubscriptionItem {
  id: string;
  userEmail: string;
  userName: string;
  plan: SubscriptionPlan;
  billingCycle: 'monthly' | 'annual';
  isActive: boolean;
  startedAt: string;
  expiresAt?: string;
}

export interface AdvertiserCampaign {
  id: string;
  advertiser: string;
  title: string;
  placement: 'banniere_haut' | 'rectangle_sidebar' | 'native_accueil';
  ctaLabel: string;
  tagline: string;
  startDate: string;
  endDate: string;
  impressions: number;
  clicks: number;
  budgetEur: number;
  active: boolean;
}

export interface NewsletterTopic {
  id: string;
  name: string;
  frequency: string;
  description: string;
  subscriberCount: number;
}

export interface NewsletterCampaign {
  id: string;
  subject: string;
  segment: string;
  template: 'matinale' | 'enquete_hebdo' | 'alerte_speciale';
  status: 'brouillon' | 'programmee' | 'envoyee';
  sentAt?: string;
  recipients: number;
  openRate: number;
  clickRate: number;
}

export interface MediaAsset {
  id: string;
  title: string;
  type: 'image' | 'video' | 'audio' | 'document';
  url: string;
  mimeType?: string;
  originalFilename?: string;
  fileSize?: number;
  caption: string;
  credit: string;
  uploadedAt: string;
  dimensions?: string;
  cropFocus?: 'center' | 'top' | 'bottom';
}

export interface EditorialTask {
  id: string;
  title: string;
  assigneeId: string;
  dueDate: string;
  priority: 'haute' | 'normale' | 'basse';
  done: boolean;
}

export interface ActivityLog {
  id: string;
  actorName: string;
  actorRole: UserRoleId;
  action: string;
  target: string;
  ipAddress?: string | null;
  userAgent?: string;
  timestamp: string;
}

export interface AnonymousTipItem {
  id: string;
  subject: string;
  message: string;
  submittedDate: string;
  reviewed: boolean;
}

export interface ContactMessageItem {
  id: string;
  senderName: string;
  senderEmail: string;
  subject: string;
  message: string;
  reviewed: boolean;
  createdAt: string;
}

export interface AdInquiryItem {
  id: string;
  company: string;
  email: string;
  message: string;
  reviewed: boolean;
  createdAt: string;
}

export interface JobOpeningItem {
  id: string;
  title: string;
  location: string;
  team: string;
  contractType: string;
  description: string;
  isActive: boolean;
  createdAt?: string;
}

export type JobApplicationStatus = 'nouvelle' | 'en_cours' | 'retenue' | 'refusee';

export interface JobApplicationItem {
  id: string;
  openingId: string;
  openingTitle: string;
  applicantName: string;
  email: string;
  message: string;
  portfolioUrl: string;
  status: JobApplicationStatus;
  createdAt: string;
}

export interface KeyFigurePoint {
  annee: string;
  valeur: number;
}

export interface KeyFigure {
  valueLabel: string;
  description: string;
  series: KeyFigurePoint[];
  updatedAt?: string;
}

export interface AnalyticsDashboardResponse {
  kpis: {
    publishedArticles: number;
    draftOrReviewArticles: number;
    totalViews: number;
    avgReadCompletion: number;
    activeSubscribers: number;
    confirmedNewsletterSubscribers: number;
    pendingComments: number;
    registeredUsers: number;
  };
  byCategory: {
    categoryName: string;
    categoryId: CategorySlug;
    articles: number;
    views: number;
  }[];
  topArticles: {
    id: string;
    slug: string;
    title: string;
    categoryId: CategorySlug;
    views: number;
    avgReadCompletion: number;
  }[];
  dailySeries: {
    date: string;
    visitors: number;
    pageViews: number;
    avgReadSeconds: number;
  }[];
}

export interface SiteSettings {
  magazineName: string;
  slogan: string;
  editionLabel: string;
  regionCoverage: string;
  logoUrl: string;
  faviconUrl: string;
  primaryColor: string;
  accentColor: string;
  defaultLanguage: string;
  supportedLanguages: SupportedLanguage[];
  contactEmail: string;
  legalPublisher: string;
  legalAddress: string;
  demoDisclaimer: string;
  seoGlobalTitle: string;
  seoGlobalDescription: string;
  cookiesPolicyVersion: string;
  socialLinks: {
    x: string;
    facebook: string;
    linkedin: string;
    instagram: string;
    youtube: string;
  };
  showUtilityTicker: boolean;
  weatherDisplay: string;
  exchangeDisplay: string;
}

export interface ReadingHistoryEntry {
  articleId: string;
  articleSlug?: string;
  articleTitle?: string;
  readAt: string;
}

export interface FavoriteItem {
  id: string;
  articleId: string;
  articleSlug: string;
  articleTitle: string;
  articleCategory: CategorySlug;
  article: Article;
  createdAt: string;
}

export interface ReaderAccount {
  isLoggedIn: boolean;
  name: string;
  email: string;
  role: UserRoleId;
  emailVerified: boolean;
  subscriptionPlanId: string | null;
  favorites: string[];
  readingHistory: ReadingHistoryEntry[];
  interests: CategorySlug[];
  subscribedNewsletters: string[];
  notificationsEnabled: boolean;
}

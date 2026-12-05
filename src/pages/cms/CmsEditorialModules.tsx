/* Modules CMS 1 à 5 : Tableau de bord, Liste d'articles, Éditeur professionnel (ETag/409), Workflow et Planning */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckSquare,
  Eye,
  Images,
  Monitor,
  Plus,
  RefreshCw,
  Save,
  Send,
  Smartphone,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ApiError } from '../../api/client';
import {
  QuickCreateAuthorModal,
  QuickCreateCategoryModal,
  QuickCreateSubtopicModal,
} from '../../components/cms/QuickForeignKeyModals';
import { EditorialImage } from '../../components/common/EditorialImage';
import { FacebookImageBank } from '../../components/editorial/FacebookImageBank';
import { useEditorial } from '../../context/EditorialContext';
import { fetchCmsArticleById } from '../../hooks/useEditorialApi';
import {
  Article,
  ArticleBadge,
  ArticleStatus,
  CategorySlug,
  ContentBlock,
  GalleryBlockImage,
  MediaAsset,
} from '../../types/editorial';
import {
  computeReadabilityScore,
  formatFrenchDate,
  formatNumberFr,
  formatRelativeTime,
  slugifyFrench,
} from '../../utils/formatters';

/* 1. TABLEAU DE BORD ÉDITORIAL */
export const CmsDashboardModule: React.FC<{
  onOpenEditor: (articleId?: string) => void;
  onNavigateModule: (mod: string) => void;
}> = ({ onOpenEditor, onNavigateModule }) => {
  const { articles, tasks, toggleTask, comments, journalists, cmsAnalytics, permissions } = useEditorial();

  const publishedCount = articles.filter((a) => a.status === 'publie').length;
  const reviewCount = articles.filter((a) => a.status === 'relecture').length;
  const draftCount = articles.filter((a) => a.status === 'brouillon').length;
  const scheduledCount = articles.filter((a) => a.status === 'programme').length;
  const flaggedComments = comments.filter(
    (c) => c.status === 'en_attente' || c.status === 'signale'
  ).length;

  const series = useMemo(
    () =>
      (cmsAnalytics?.dailySeries || []).map((point) => ({
        date: point.date.slice(5),
        visiteurs: point.visitors,
        pagesVues: point.pageViews,
      })),
    [cmsAnalytics]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl font-bold">Tableau de bord éditorial</h1>
          <p className="text-sm text-[#57534E] dark:text-[#9CA3AF]">
            Vue d’ensemble de la rédaction, flux de production et alertes en temps réel.
          </p>
        </div>
        {permissions.canWrite && (
          <button
            type="button"
            onClick={() => onOpenEditor()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#102A43] text-white hover:bg-[#163A5F]"
          >
            <Plus className="w-4 h-4" />
            <span>Nouvel article</span>
          </button>
        )}
      </div>

      {/* KPIs tabulaires */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Articles publiés', value: publishedCount, sub: 'En ligne aujourd’hui' },
          { label: 'En attente de relecture', value: reviewCount, sub: 'Desk & secrétariat' },
          { label: 'Brouillons actifs', value: draftCount, sub: 'En cours de rédaction' },
          { label: 'Commentaires à modérer', value: flaggedComments, sub: `${scheduledCount} programmé(s)` },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="p-4 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36]"
          >
            <p className="text-xs text-[#57534E] dark:text-[#9CA3AF]">{kpi.label}</p>
            <p className="font-editorial text-3xl font-bold mt-1 tabular-nums">{kpi.value}</p>
            <p className="text-[11px] text-[#57534E] dark:text-[#9CA3AF] mt-1">{kpi.sub}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Courbe d'audience serveur */}
        <div className="lg:col-span-7 p-5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36]">
          <h2 className="font-editorial text-xl font-bold mb-1">Audience éditoriale récente</h2>
          <p className="text-xs text-[#57534E] dark:text-[#9CA3AF] mb-4">
            Pages vues enregistrées par journée
          </p>
          {series.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-[#57534E]">
              Aucune statistique journalière disponible pour votre rôle ou période.
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={series}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                  <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} width={45} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="pagesVues"
                    name="Pages vues"
                    stroke="#102A43"
                    fill="#102A43"
                    fillOpacity={0.15}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Tâches de l'équipe & Alertes */}
        <div className="lg:col-span-5 space-y-4">
          <div className="p-5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36]">
            <h2 className="font-editorial text-xl font-bold mb-3 flex items-center gap-2">
              <CheckSquare className="w-4 h-4" />
              <span>Tâches de la rédaction</span>
            </h2>
            <div className="divide-y divide-[#E2DDD3] dark:divide-[#262C36]">
              {tasks.map((t) => {
                const assignee = journalists.find((j) => j.id === t.assigneeId);
                return (
                  <label key={t.id} className="py-2.5 flex items-start gap-2.5 cursor-pointer text-sm">
                    <input
                      type="checkbox"
                      checked={t.done}
                      onChange={() => void toggleTask(t.id)}
                      className="mt-1"
                    />
                    <div className="flex-1 min-w-0">
                      <p className={t.done ? 'line-through text-[#57534E]' : 'font-medium'}>
                        {t.title}
                      </p>
                      <p className="text-xs text-[#57534E]">
                        {assignee?.name || 'Rédaction'} · {t.dueDate}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="p-4 bg-[#EFECE5] dark:bg-[#1B2028] border border-[#D6CEBE] dark:border-[#2C333F] space-y-2 text-xs">
            <div className="flex items-center gap-2 font-semibold text-[#B91C1C] dark:text-red-400">
              <AlertCircle className="w-4 h-4" />
              <span>Alertes de production</span>
            </div>
            <p>
              {reviewCount} article(s) attendent une validation dans le{' '}
              <button
                type="button"
                onClick={() => onNavigateModule('workflow')}
                className="underline font-semibold"
              >
                Workflow éditorial
              </button>
              .
            </p>
            <p>
              {flaggedComments} commentaire(s) à examiner dans la{' '}
              <button
                type="button"
                onClick={() => onNavigateModule('comments')}
                className="underline font-semibold"
              >
                file de modération
              </button>
              .
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

/* 2. LISTE FILTRABLE DES ARTICLES + ACTIONS GROUPÉES */
export const CmsArticlesListModule: React.FC<{
  onOpenEditor: (articleId?: string) => void;
}> = ({ onOpenEditor }) => {
  const {
    articles,
    categories,
    journalists,
    permissions,
    texts,
    language,
    changeArticleStatus,
    deleteArticle,
  } = useEditorial();
  const [statusFilter, setStatusFilter] = useState<string>('tous');
  const [catFilter, setCatFilter] = useState<string>('toutes');
  const [authorFilter, setAuthorFilter] = useState<string>('tous');
  const [q, setQ] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const filtered = useMemo(() => {
    return articles.filter((a) => {
      const mStatus = statusFilter === 'tous' || a.status === statusFilter;
      const mCat = catFilter === 'toutes' || a.category === catFilter;
      const mAuth = authorFilter === 'tous' || a.authorId === authorFilter;
      const mQ = !q.trim() || a.title.toLowerCase().includes(q.toLowerCase());
      return mStatus && mCat && mAuth && mQ;
    });
  }, [articles, statusFilter, catFilter, authorFilter, q]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const selectedArticles = useMemo(
    () => articles.filter((a) => selectedIds.includes(a.id)),
    [articles, selectedIds]
  );

  const canBulkPublish = useMemo(
    () => selectedArticles.some((a) => (a.allowedTransitions || []).includes('publie')),
    [selectedArticles]
  );

  const canBulkArchive = useMemo(
    () => selectedArticles.some((a) => (a.allowedTransitions || []).includes('archive')),
    [selectedArticles]
  );

  const applyBulkStatus = async (status: ArticleStatus) => {
    const eligible = selectedArticles.filter((a) =>
      (a.allowedTransitions || []).includes(status)
    );
    await Promise.all(eligible.map((art) => changeArticleStatus(art.id, status)));
    setSelectedIds([]);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="font-editorial text-3xl font-bold">Articles ({filtered.length})</h1>
        {permissions.canWrite && (
          <button
            type="button"
            onClick={() => onOpenEditor()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#102A43] text-white"
          >
            <Plus className="w-4 h-4" />
            <span>Rédiger un article</span>
          </button>
        )}
      </div>

      {/* Filtres */}
      <div className="flex flex-wrap gap-3 text-xs">
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Filtrer par titre..."
          className="px-3 py-2 bg-white dark:bg-[#151921] border border-[#D6CEBE] dark:border-[#2C333F] min-w-[220px]"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 bg-white dark:bg-[#151921] border border-[#D6CEBE] dark:border-[#2C333F]"
        >
          <option value="tous">Tous les statuts</option>
          {(Object.keys(texts.statuses) as ArticleStatus[]).map((st) => (
            <option key={st} value={st}>
              {texts.statuses[st]}
            </option>
          ))}
        </select>
        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          className="px-3 py-2 bg-white dark:bg-[#151921] border border-[#D6CEBE] dark:border-[#2C333F]"
        >
          <option value="toutes">Toutes les rubriques</option>
          {categories.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          value={authorFilter}
          onChange={(e) => setAuthorFilter(e.target.value)}
          className="px-3 py-2 bg-white dark:bg-[#151921] border border-[#D6CEBE] dark:border-[#2C333F]"
        >
          <option value="tous">Tous les auteurs</option>
          {journalists.map((j) => (
            <option key={j.id} value={j.id}>
              {j.name}
            </option>
          ))}
        </select>
      </div>

      {/* Actions groupées */}
      {selectedIds.length > 0 && (canBulkPublish || canBulkArchive) && (
        <div className="p-3 bg-[#EFECE5] dark:bg-[#1B2028] border border-[#D6CEBE] dark:border-[#2C333F] flex flex-wrap items-center gap-3 text-xs">
          <span className="font-semibold">{selectedIds.length} sélectionné(s) :</span>
          {canBulkPublish && (
            <button
              type="button"
              onClick={() => void applyBulkStatus('publie')}
              className="px-3 py-1 bg-[#102A43] text-white font-semibold"
            >
              Publier ({selectedArticles.filter((a) => (a.allowedTransitions || []).includes('publie')).length})
            </button>
          )}
          {canBulkArchive && (
            <button
              type="button"
              onClick={() => void applyBulkStatus('archive')}
              className="px-3 py-1 border border-[#D6CEBE] dark:border-[#2C333F]"
            >
              Archiver ({selectedArticles.filter((a) => (a.allowedTransitions || []).includes('archive')).length})
            </button>
          )}
        </div>
      )}

      {/* Tableau haute densité */}
      <div className="overflow-x-auto bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36]">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-[#E2DDD3] dark:border-[#262C36] text-[#57534E]">
              <th className="p-3 w-8" />
              <th className="p-3">Titre</th>
              <th className="p-3">Rubrique</th>
              <th className="p-3">Auteur</th>
              <th className="p-3">Statut</th>
              <th className="p-3 text-right">Lectures</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2DDD3] dark:divide-[#262C36]">
            {filtered.map((art) => {
              const author = journalists.find((j) => j.id === art.authorId);
              return (
                <tr key={art.id} className="hover:bg-[#FAF8F4] dark:hover:bg-[#1B2028]">
                  <td className="p-3">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(art.id)}
                      onChange={() => toggleSelect(art.id)}
                    />
                  </td>
                  <td className="p-3 font-medium max-w-md">
                    <button
                      type="button"
                      onClick={() => onOpenEditor(art.id)}
                      className="text-left hover:underline font-editorial text-sm font-semibold"
                    >
                      {art.title}
                    </button>
                    {art.isFeatured && (
                      <span className="ml-2 text-[10px] uppercase tracking-wider text-[#B91C1C] font-bold">
                        À la une
                      </span>
                    )}
                  </td>
                  <td className="p-3 uppercase tracking-wider text-[11px]">{art.category}</td>
                  <td className="p-3">{art.authorName || author?.name || 'Rédaction'}</td>
                  <td className="p-3 font-semibold">{texts.statuses[art.status]}</td>
                  <td className="p-3 text-right tabular-nums">{formatNumberFr(art.views, language)}</td>
                  <td className="p-3 text-right whitespace-nowrap space-x-2">
                    <Link
                      to={`/article/${art.slug}`}
                      className="inline-flex items-center gap-1 hover:underline"
                    >
                      <Eye className="w-3.5 h-3.5" /> Voir
                    </Link>
                    {permissions.canDeleteArticles && (
                      <button
                        type="button"
                        onClick={() => void deleteArticle(art.id)}
                        className="text-[#B91C1C] hover:underline ml-2"
                        aria-label="Supprimer"
                      >
                        <Trash2 className="w-3.5 h-3.5 inline" />
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const ALLOWED_GALLERY_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'image/avif',
]);
const MAX_GALLERY_FILE_BYTES = 25 * 1024 * 1024;
const MAX_GALLERY_IMAGES = 30;

function isSafeGalleryUrl(url: string): boolean {
  const trimmed = url.trim();
  return /^(https?:\/\/|\/)/i.test(trimmed) && !trimmed.startsWith('//');
}

const GalleryBlockEditor: React.FC<{
  title?: string;
  images: GalleryBlockImage[];
  media: MediaAsset[];
  uploadMediaAsset: (input: {
    title: string;
    assetType: MediaAsset['type'] | 'auto';
    caption: string;
    credit: string;
    file?: File;
  }) => Promise<MediaAsset | null>;
  pushToast: (text: string, tone?: 'info' | 'success' | 'warning') => void;
  onChange: (patch: { title?: string; images?: GalleryBlockImage[] }) => void;
}> = ({ title = '', images, media, uploadMediaAsset, pushToast, onChange }) => {
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [showLibrary, setShowLibrary] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const imageMedia = useMemo(() => media.filter((m) => m.type === 'image'), [media]);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    if (images.length >= MAX_GALLERY_IMAGES) {
      pushToast(`Une banque d’images est limitée à ${MAX_GALLERY_IMAGES} photos.`, 'warning');
      return;
    }

    const availableSlots = MAX_GALLERY_IMAGES - images.length;
    const filesToUpload = files.slice(0, availableSlots);
    setUploading(true);
    try {
      const added: GalleryBlockImage[] = [];
      for (let i = 0; i < filesToUpload.length; i += 1) {
        const file = filesToUpload[i];
        const lowerName = file.name.toLowerCase();
        if (
          !ALLOWED_GALLERY_MIMES.has(file.type) ||
          lowerName.endsWith('.svg') ||
          lowerName.endsWith('.svgz')
        ) {
          pushToast(
            `${file.name} ignoré : format image non pris en charge (PNG, JPG, WebP, GIF, AVIF).`,
            'warning'
          );
          continue;
        }
        if (file.size > MAX_GALLERY_FILE_BYTES) {
          pushToast(`${file.name} dépasse la taille maximale de 25 Mo.`, 'warning');
          continue;
        }
        const created = await uploadMediaAsset({
          title: file.name.replace(/\.[^.]+$/, '') || 'Photo galerie',
          assetType: 'image',
          caption: '',
          credit: '',
          file,
        });
        if (created?.url && isSafeGalleryUrl(created.url)) {
          added.push({
            id: `img-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
            src: created.url,
            caption: created.caption || '',
            credit: created.credit || '',
          });
        }
      }
      if (added.length > 0) {
        onChange({ images: [...images, ...added] });
        pushToast(`${added.length} photo(s) ajoutée(s) à la banque d’images.`, 'success');
      }
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleAddUrl = () => {
    const cleaned = urlInput.trim();
    if (!cleaned) return;
    if (!isSafeGalleryUrl(cleaned)) {
      pushToast('URL invalide. Utilisez une URL https://... ou un chemin /media/...', 'warning');
      return;
    }
    if (images.length >= MAX_GALLERY_IMAGES) {
      pushToast(`Maximum ${MAX_GALLERY_IMAGES} photos par banque d’images.`, 'warning');
      return;
    }
    onChange({
      images: [
        ...images,
        {
          id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          src: cleaned,
          caption: '',
          credit: '',
        },
      ],
    });
    setUrlInput('');
  };

  const toggleMediaAsset = (asset: MediaAsset) => {
    const existingIndex = images.findIndex((img) => img.src === asset.url);
    if (existingIndex >= 0) {
      onChange({ images: images.filter((_, idx) => idx !== existingIndex) });
      return;
    }
    if (images.length >= MAX_GALLERY_IMAGES) {
      pushToast(`Maximum ${MAX_GALLERY_IMAGES} photos par banque d’images.`, 'warning');
      return;
    }
    onChange({
      images: [
        ...images,
        {
          id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          src: asset.url,
          caption: asset.caption || '',
          credit: asset.credit || '',
        },
      ],
    });
  };

  const moveImage = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= images.length) return;
    const next = [...images];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    onChange({ images: next });
  };

  const updateImageMeta = (index: number, patch: Partial<GalleryBlockImage>) => {
    onChange({
      images: images.map((img, idx) => (idx === index ? { ...img, ...patch } : img)),
    });
  };

  const removeImage = (index: number) => {
    onChange({ images: images.filter((_, idx) => idx !== index) });
  };

  return (
    <div className="space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-semibold text-[#102A43] dark:text-sky-300">
          <Images className="w-4 h-4" />
          <span>Banque d’images ({images.length}/{MAX_GALLERY_IMAGES})</span>
        </div>
        <button
          type="button"
          onClick={() => setShowLibrary((v) => !v)}
          className="px-2.5 py-1 border border-[#D6CEBE] dark:border-[#2C333F] bg-white dark:bg-[#151921] hover:border-[#102A43]"
        >
          {showLibrary ? 'Fermer la médiathèque' : 'Choisir dans la médiathèque'}
        </button>
      </div>

      <input
        type="text"
        value={title}
        onChange={(e) => onChange({ title: e.target.value })}
        placeholder="Titre optionnel de l’album / reportage photo (ex. En images : la journée à Port-au-Prince)"
        className="w-full p-2 bg-white dark:bg-[#151921] border border-[#D6CEBE] dark:border-[#2C333F]"
      />

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          void handleFiles(e.dataTransfer.files);
        }}
        className={`p-4 border border-dashed text-center transition-colors ${
          dragActive
            ? 'border-[#102A43] bg-[#EFECE5] dark:bg-[#1E2530]'
            : 'border-[#D6CEBE] dark:border-[#2C333F] bg-white dark:bg-[#151921]'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
          onChange={(e) => void handleFiles(e.target.files)}
          className="hidden"
        />
        <p className="text-[#57534E] dark:text-[#9CA3AF] mb-2">
          Glissez-déposez plusieurs photos ici (PNG, JPG, WebP, GIF, AVIF · max 25 Mo/fichier)
        </p>
        <button
          type="button"
          disabled={uploading}
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#102A43] text-white font-semibold disabled:opacity-50"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>{uploading ? 'Importation en cours...' : 'Importer une ou plusieurs photos'}</span>
        </button>
      </div>

      <div className="flex gap-2">
        <input
          type="text"
          value={urlInput}
          onChange={(e) => setUrlInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleAddUrl();
            }
          }}
          placeholder="Ou collez une URL d’image (https://... ou /media/...)"
          className="flex-1 p-2 bg-white dark:bg-[#151921] border border-[#D6CEBE] dark:border-[#2C333F]"
        />
        <button
          type="button"
          onClick={handleAddUrl}
          className="px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-white dark:bg-[#151921] hover:border-[#102A43] font-semibold"
        >
          Ajouter URL
        </button>
      </div>

      {showLibrary && (
        <div className="p-2.5 bg-white dark:bg-[#151921] border border-[#D6CEBE] dark:border-[#2C333F] max-h-56 overflow-y-auto">
          {imageMedia.length === 0 ? (
            <p className="text-[#57534E]">Aucune image dans la médiathèque.</p>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
              {imageMedia.map((asset) => {
                const selected = images.some((img) => img.src === asset.url);
                return (
                  <button
                    key={asset.id}
                    type="button"
                    onClick={() => toggleMediaAsset(asset)}
                    className={`relative border text-left overflow-hidden ${
                      selected
                        ? 'border-[#102A43] ring-2 ring-[#102A43]'
                        : 'border-[#E2DDD3] dark:border-[#262C36]'
                    }`}
                  >
                    <EditorialImage src={asset.url} alt={asset.title} aspectClass="aspect-square" />
                    {selected && (
                      <span className="absolute top-1 right-1 bg-[#102A43] text-white p-0.5">
                        <Check className="w-3 h-3" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {images.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {images.map((img, index) => (
            <div
              key={img.id || `${img.src}-${index}`}
              className="p-2.5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] space-y-2"
            >
              <div className="flex items-start gap-2.5">
                <div className="w-20 h-20 shrink-0 overflow-hidden bg-[#EFECE5] dark:bg-[#1B2028]">
                  <img
                    src={img.src}
                    alt={img.caption || `Photo ${index + 1}`}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-semibold text-[11px] text-[#57534E]">
                      Photo #{index + 1}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() => moveImage(index, -1)}
                        aria-label="Déplacer avant"
                        className="p-1 border border-[#E2DDD3] dark:border-[#262C36] disabled:opacity-30"
                      >
                        <ArrowLeft className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={index === images.length - 1}
                        onClick={() => moveImage(index, 1)}
                        aria-label="Déplacer après"
                        className="p-1 border border-[#E2DDD3] dark:border-[#262C36] disabled:opacity-30"
                      >
                        <ArrowRight className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeImage(index)}
                        aria-label="Retirer la photo"
                        className="p-1 border border-[#E2DDD3] dark:border-[#262C36] text-[#B91C1C]"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                  <input
                    type="text"
                    value={img.caption || ''}
                    onChange={(e) => updateImageMeta(index, { caption: e.target.value })}
                    placeholder="Légende de la photo"
                    className="w-full p-1.5 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
                  />
                  <input
                    type="text"
                    value={img.credit || ''}
                    onChange={(e) => updateImageMeta(index, { credit: e.target.value })}
                    placeholder="Crédit photo"
                    className="w-full p-1.5 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

/* 3. ÉDITEUR D'ARTICLE PROFESSIONNEL (avec versioning ETag / gestion 409) */
export const CmsArticleEditorModule: React.FC<{
  editingId?: string;
  onDone: () => void;
}> = ({ editingId, onDone }) => {
  const {
    articles,
    categories,
    journalists,
    media,
    permissions,
    texts,
    language,
    saveArticle,
    changeArticleStatus,
    uploadMediaAsset,
    pushToast,
  } = useEditorial();

  const existing = articles.find((a) => a.id === editingId);

  const buildEmptyDraft = useCallback((): Article => {
    const defaultImg = media.find((m) => m.type === 'image');
    const firstCat = categories[0];
    return {
      id: '',
      slug: '',
      kicker: 'Enquête · Actualité',
      title: '',
      deck: '',
      category: firstCat?.slug || '',
      subtopic: firstCat?.subtopics?.[0] || '',
      badge: null,
      status: 'brouillon',
      authorId: journalists[0]?.id || '',
      publishedAt: new Date().toISOString(),
      readTimeMinutes: 4,
      image: defaultImg?.url || '',
      imageCaption: defaultImg?.caption || '',
      imageCredit: defaultImg?.credit || '',
      tags: ['Actualité'],
      isPremium: false,
      isFeatured: false,
      isSubFeatured: false,
      isUrgent: false,
      isDontMiss: false,
      views: 0,
      avgReadCompletion: 0,
      seoTitle: '',
      seoDescription: '',
      seoKeyword: '',
      version: 1,
      revisions: [],
      internalNotes: [],
      blocks: [
        {
          id: `b-${Date.now()}`,
          type: 'paragraph',
          text: '',
        },
      ],
    };
  }, [categories, journalists, media]);

  const [draft, setDraft] = useState<Article>(() => existing || buildEmptyDraft());
  const [tagsInput, setTagsInput] = useState((draft.tags || []).join(', '));
  const [previewMode, setPreviewMode] = useState<'none' | 'desktop' | 'mobile'>('none');
  const [saving, setSaving] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(Boolean(editingId));
  const [conflictError, setConflictError] = useState(false);
  const [showMediaPicker, setShowMediaPicker] = useState(false);
  const [showQuickCat, setShowQuickCat] = useState(false);
  const [showQuickSubtopic, setShowQuickSubtopic] = useState(false);
  const [showQuickAuthor, setShowQuickAuthor] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const scheduleInputRef = useRef<HTMLInputElement | null>(null);

  const loadFromServer = useCallback(async (id: string) => {
    setLoadingDetail(true);
    try {
      const fresh = await fetchCmsArticleById(id);
      setDraft(fresh);
      setTagsInput((fresh.tags || []).join(', '));
      setConflictError(false);
    } catch {
      pushToast('Impossible de charger les détails complets de l’article.', 'warning');
    } finally {
      setLoadingDetail(false);
    }
  }, [pushToast]);

  useEffect(() => {
    if (editingId) {
      void loadFromServer(editingId);
    } else {
      setLoadingDetail(false);
    }
  }, [editingId, loadFromServer]);

  useEffect(() => {
    if (!editingId && !draft.authorId && journalists.length > 0) {
      setDraft((prev) => (prev.authorId ? prev : { ...prev, authorId: journalists[0].id }));
    }
  }, [editingId, draft.authorId, journalists]);

  useEffect(() => {
    if (!editingId && !draft.category && categories.length > 0) {
      setDraft((prev) =>
        prev.category
          ? prev
          : {
              ...prev,
              category: categories[0].slug,
              subtopic: prev.subtopic || categories[0].subtopics?.[0] || '',
            }
      );
    }
  }, [editingId, draft.category, categories]);

  const wordCount = useMemo(() => {
    return draft.blocks
      .map((b) => ('text' in b ? b.text : ''))
      .join(' ')
      .trim()
      .split(/\s+/)
      .filter(Boolean).length;
  }, [draft.blocks]);

  const seoEval = useMemo(
    () =>
      computeReadabilityScore(
        draft.title,
        draft.deck,
        draft.seoTitle || draft.title,
        draft.seoDescription || draft.deck,
        draft.seoKeyword || '',
        wordCount
      ),
    [draft, wordCount]
  );

  const addBlock = (type: ContentBlock['type']) => {
    const id = `b-${Date.now()}`;
    let newBlock: ContentBlock;
    if (type === 'subheading') newBlock = { id, type: 'subheading', text: 'Nouvel intertitre' };
    else if (type === 'quote') newBlock = { id, type: 'quote', text: 'Citation en exergue...', attribution: 'Source' };
    else if (type === 'callout') newBlock = { id, type: 'callout', title: 'À retenir', text: 'Précision éditoriale...' };
    else if (type === 'list') newBlock = { id, type: 'list', title: 'Points clés', items: ['Premier point', 'Deuxième point'] };
    else if (type === 'table')
      newBlock = {
        id,
        type: 'table',
        caption: 'Tableau comparatif',
        headers: ['Indicateur', '2025', '2026'],
        rows: [['Volume', '100', '118']],
      };
    else if (type === 'readAlso')
      newBlock = { id, type: 'readAlso', articleSlug: articles[0]?.slug || '', label: articles[0]?.title };
    else if (type === 'gallery')
      newBlock = { id, type: 'gallery', title: '', images: [] };
    else newBlock = { id, type: 'paragraph', text: '' };

    setDraft((prev) => ({ ...prev, blocks: [...prev.blocks, newBlock] }));
  };

  const updateBlock = (id: string, patch: Partial<ContentBlock>) => {
    setDraft((prev) => ({
      ...prev,
      blocks: prev.blocks.map((b) => (b.id === id ? ({ ...b, ...patch } as ContentBlock) : b)),
    }));
  };

  const removeBlock = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      blocks: prev.blocks.filter((b) => b.id !== id),
    }));
  };

  const handleQuickCoverUpload = async (file: File | null) => {
    if (!file) return;
    const allowedMimes = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif'];
    const lowerName = file.name.toLowerCase();
    if (
      !allowedMimes.includes(file.type) ||
      lowerName.endsWith('.svg') ||
      lowerName.endsWith('.svgz')
    ) {
      pushToast('Format image non pris en charge (PNG, JPG, WebP, GIF, AVIF uniquement).', 'warning');
      return;
    }
    setUploadingCover(true);
    try {
      const created = await uploadMediaAsset({
        title: draft.title.trim() || file.name,
        assetType: 'image',
        caption: draft.imageCaption || '',
        credit: draft.imageCredit || '',
        file,
      });
      if (created?.url) {
        setDraft((prev) => ({
          ...prev,
          image: created.url,
          imageCaption: prev.imageCaption || created.caption,
          imageCredit: prev.imageCredit || created.credit,
        }));
      }
    } finally {
      setUploadingCover(false);
      if (coverInputRef.current) {
        coverInputRef.current.value = '';
      }
    }
  };

  const handleSave = async (nextStatus?: ArticleStatus) => {
    if (!draft.title.trim()) {
      pushToast('Veuillez saisir un titre avant d’enregistrer.', 'warning');
      return;
    }
    if (!draft.category) {
      pushToast('Veuillez sélectionner ou créer une rubrique avant d’enregistrer.', 'warning');
      return;
    }
    if (!draft.authorId) {
      pushToast('Veuillez sélectionner ou créer un auteur principal.', 'warning');
      return;
    }
    if (nextStatus === 'programme' && !draft.scheduledFor) {
      pushToast(
        'Veuillez sélectionner une date et une heure dans « Programmer la publication » ci-dessous.',
        'warning'
      );
      scheduleInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      scheduleInputRef.current?.focus();
      return;
    }
    setSaving(true);
    setConflictError(false);
    try {
      const finalSlug = draft.slug || slugifyFrench(draft.title);
      const finalArticle: Article = {
        ...draft,
        slug: finalSlug,
        readTimeMinutes: Math.max(2, Math.round(wordCount / 180)),
        tags: tagsInput
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
      };
      const saved = await saveArticle(finalArticle, {
        isExisting: Boolean(editingId),
        revisionNote: nextStatus
          ? `Sauvegarde (${texts.statuses[nextStatus]})`
          : 'Édition manuelle',
      });
      if (nextStatus && nextStatus !== saved.status) {
        await changeArticleStatus(saved.id, nextStatus, finalArticle.scheduledFor);
      }
      onDone();
    } catch (err) {
      if (err instanceof ApiError && err.statusCode === 409) {
        setConflictError(true);
        pushToast(err.message, 'warning');
      } else if (err instanceof ApiError) {
        pushToast(err.message, 'warning');
      } else {
        pushToast('Erreur lors de l’enregistrement sur le serveur.', 'warning');
      }
    } finally {
      setSaving(false);
    }
  };

  if (loadingDetail) {
    return (
      <div className="p-8 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] text-sm text-[#57534E]">
        Chargement de l’article depuis le serveur...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#E2DDD3] dark:border-[#262C36]">
        <div>
          <h1 className="font-editorial text-3xl font-bold">
            {editingId ? 'Modifier l’article' : 'Nouvel article'}
          </h1>
          <p className="text-xs text-[#57534E] dark:text-[#9CA3AF]">
            Statut actuel : <strong>{texts.statuses[draft.status]}</strong> · Version serveur : v{draft.version || 1} ·{' '}
            <span className="tabular-nums">{wordCount} mots</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPreviewMode(previewMode === 'desktop' ? 'none' : 'desktop')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs border border-[#D6CEBE] dark:border-[#2C333F]"
          >
            <Monitor className="w-3.5 h-3.5" />
            <span>Aperçu bureau</span>
          </button>
          <button
            type="button"
            onClick={() => setPreviewMode(previewMode === 'mobile' ? 'none' : 'mobile')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs border border-[#D6CEBE] dark:border-[#2C333F]"
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>Aperçu mobile</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border border-[#102A43] dark:border-[#FAF8F4] disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5" />
            <span>
              {saving
                ? 'Enregistrement...'
                : editingId
                  ? 'Enregistrer les modifications'
                  : 'Enregistrer brouillon'}
            </span>
          </button>
          {(!editingId || (draft.allowedTransitions || []).includes('relecture')) && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave('relecture')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#1E3A5F] text-white disabled:opacity-60"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Envoyer en relecture</span>
            </button>
          )}
          {editingId && (draft.allowedTransitions || []).includes('valide') && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave('valide')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#14532D] text-white disabled:opacity-60"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Valider</span>
            </button>
          )}
          {((!editingId && permissions.canPublish) ||
            (editingId && (draft.allowedTransitions || []).includes('programme'))) && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave('programme')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#7C2D12] text-white disabled:opacity-60"
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>Programmer</span>
              </button>
            )}
          {((!editingId && permissions.canPublish) ||
            (editingId && (draft.allowedTransitions || []).includes('publie'))) && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave('publie')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#B91C1C] text-white disabled:opacity-60"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Publier maintenant</span>
            </button>
          )}
          {editingId && (draft.allowedTransitions || []).includes('brouillon') && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave('brouillon')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs border border-[#D6CEBE] dark:border-[#2C333F] disabled:opacity-60"
            >
              <span>Renvoyer en brouillon</span>
            </button>
          )}
          {editingId && (draft.allowedTransitions || []).includes('archive') && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave('archive')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs border border-[#D6CEBE] dark:border-[#2C333F] text-[#B91C1C] disabled:opacity-60"
            >
              <span>Archiver</span>
            </button>
          )}
        </div>
      </div>

      {conflictError && editingId && (
        <div className="p-4 bg-red-50 dark:bg-red-950/30 border border-red-300 dark:border-red-800 text-xs flex flex-wrap items-center justify-between gap-3">
          <div className="text-[#B91C1C] dark:text-red-300 font-medium">
            Conflit de version (HTTP 409) : cet article a été modifié par un autre membre de la rédaction depuis votre ouverture.
          </div>
          <button
            type="button"
            onClick={() => void loadFromServer(editingId)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#B91C1C] text-white font-semibold"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Recharger la dernière version</span>
          </button>
        </div>
      )}

      {/* Aperçu Desktop / Mobile */}
      {previewMode !== 'none' && (
        <div className="p-6 bg-[#EFECE5] dark:bg-[#11151C] border border-[#D6CEBE] dark:border-[#2C333F] flex justify-center">
          <div
            className={`bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] p-6 ${
              previewMode === 'mobile' ? 'w-[375px]' : 'w-full max-w-3xl'
            }`}
          >
            <p className="text-xs uppercase tracking-widest text-[#102A43] dark:text-sky-300 font-semibold">
              {draft.kicker}
            </p>
            <h2 className="font-editorial text-2xl md:text-3xl font-bold mt-1">
              {draft.title || 'Titre de l’article'}
            </h2>
            <p className="font-prose text-base text-[#57534E] mt-2">{draft.deck}</p>
            {draft.image && (
              <div className="mt-4">
                <EditorialImage src={draft.image} alt={draft.title} aspectClass="aspect-[16/9]" />
              </div>
            )}
            <div className="mt-4 space-y-3 font-prose text-sm leading-relaxed">
              {draft.blocks.map((b) => {
                if (b.type === 'gallery') {
                  return <FacebookImageBank key={b.id} title={b.title} images={b.images} />;
                }
                if ('text' in b) {
                  return <p key={b.id}>{b.text}</p>;
                }
                return null;
              })}
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Colonne principale : titre, chapô, blocs riches */}
        <div className="lg:col-span-8 space-y-5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="text-xs block">
              <span className="text-[#57534E] block mb-1">Surtitre (Kicker)</span>
              <input
                type="text"
                value={draft.kicker}
                onChange={(e) => setDraft({ ...draft, kicker: e.target.value })}
                className="w-full px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent text-sm"
              />
            </label>
            <label className="text-xs block">
              <span className="text-[#57534E] block mb-1">URL lisible (slug)</span>
              <input
                type="text"
                value={draft.slug || slugifyFrench(draft.title)}
                onChange={(e) => setDraft({ ...draft, slug: e.target.value })}
                className="w-full px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent text-sm"
              />
            </label>
          </div>

          <label className="block">
            <span className="text-xs text-[#57534E] block mb-1">Titre de l’article</span>
            <input
              type="text"
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              placeholder="Saisissez un titre clair et percutant..."
              className="w-full px-3 py-2.5 font-editorial text-2xl font-bold border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
            />
          </label>

          <label className="block">
            <span className="text-xs text-[#57534E] block mb-1">Chapô (accroche éditoriale)</span>
            <textarea
              rows={3}
              value={draft.deck}
              onChange={(e) => setDraft({ ...draft, deck: e.target.value })}
              placeholder="Résumez l’angle et l’enjeu principal en deux phrases..."
              className="w-full px-3 py-2 font-prose text-base border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
            />
          </label>

          {/* Éditeur de blocs riche */}
          <div className="space-y-4 pt-4 border-t border-[#E2DDD3] dark:border-[#262C36]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs uppercase tracking-widest font-semibold text-[#57534E]">
                Corps de l’article (blocs modulaires)
              </span>
              <div className="flex flex-wrap gap-1.5 text-xs">
                {[
                  { type: 'paragraph', label: '+ Texte' },
                  { type: 'subheading', label: '+ Intertitre' },
                  { type: 'quote', label: '+ Citation' },
                  { type: 'callout', label: '+ Encadré' },
                  { type: 'list', label: '+ Liste' },
                  { type: 'table', label: '+ Tableau' },
                  { type: 'gallery', label: '+ Banque d’images' },
                  { type: 'readAlso', label: '+ À lire aussi' },
                ].map((btn) => (
                  <button
                    key={btn.type}
                    type="button"
                    onClick={() => addBlock(btn.type as ContentBlock['type'])}
                    className="px-2.5 py-1 border border-[#D6CEBE] dark:border-[#2C333F] hover:border-[#102A43]"
                  >
                    {btn.label}
                  </button>
                ))}
              </div>
            </div>

            {draft.blocks.map((block, idx) => (
              <div
                key={block.id}
                className="p-3.5 border border-[#E2DDD3] dark:border-[#262C36] bg-[#FAF8F4] dark:bg-[#0D1014] space-y-2"
              >
                <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-[#57534E]">
                  <span>
                    Bloc #{idx + 1} · {block.type}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeBlock(block.id)}
                    className="text-[#B91C1C] hover:underline"
                  >
                    Retirer
                  </button>
                </div>

                {block.type === 'paragraph' && (
                  <textarea
                    rows={4}
                    value={block.text}
                    onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                    placeholder="Rédigez le paragraphe..."
                    className="w-full p-2 text-sm bg-white dark:bg-[#151921] border border-[#D6CEBE] dark:border-[#2C333F]"
                  />
                )}

                {block.type === 'subheading' && (
                  <input
                    type="text"
                    value={block.text}
                    onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                    className="w-full p-2 font-editorial text-lg font-bold bg-white dark:bg-[#151921] border border-[#D6CEBE] dark:border-[#2C333F]"
                  />
                )}

                {block.type === 'quote' && (
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={block.text}
                      onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                      placeholder="Citation..."
                      className="w-full p-2 text-sm italic bg-white dark:bg-[#151921] border border-[#D6CEBE] dark:border-[#2C333F]"
                    />
                    <input
                      type="text"
                      value={block.attribution || ''}
                      onChange={(e) => updateBlock(block.id, { attribution: e.target.value })}
                      placeholder="Auteur de la citation"
                      className="w-full p-2 text-xs bg-white dark:bg-[#151921] border border-[#D6CEBE] dark:border-[#2C333F]"
                    />
                  </div>
                )}

                {block.type === 'callout' && (
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={block.title}
                      onChange={(e) => updateBlock(block.id, { title: e.target.value })}
                      className="w-full p-2 text-xs font-bold bg-white dark:bg-[#151921] border border-[#D6CEBE] dark:border-[#2C333F]"
                    />
                    <textarea
                      rows={2}
                      value={block.text}
                      onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                      className="w-full p-2 text-xs bg-white dark:bg-[#151921] border border-[#D6CEBE] dark:border-[#2C333F]"
                    />
                  </div>
                )}

                {block.type === 'list' && (
                  <textarea
                    rows={3}
                    value={block.items.join('\n')}
                    onChange={(e) => updateBlock(block.id, { items: e.target.value.split('\n') })}
                    placeholder="Un élément par ligne..."
                    className="w-full p-2 text-xs bg-white dark:bg-[#151921] border border-[#D6CEBE] dark:border-[#2C333F]"
                  />
                )}

                {block.type === 'readAlso' && (
                  <select
                    value={block.articleSlug}
                    onChange={(e) => {
                      const chosen = articles.find((a) => a.slug === e.target.value);
                      updateBlock(block.id, { articleSlug: e.target.value, label: chosen?.title });
                    }}
                    className="w-full p-2 text-xs bg-white dark:bg-[#151921] border border-[#D6CEBE] dark:border-[#2C333F]"
                  >
                    {articles.map((a) => (
                      <option key={a.id} value={a.slug}>
                        {a.title}
                      </option>
                    ))}
                  </select>
                )}

                {block.type === 'table' && (
                  <p className="text-xs text-[#57534E]">
                    Tableau : {block.caption} ({block.rows.length} ligne(s))
                  </p>
                )}

                {block.type === 'gallery' && (
                  <GalleryBlockEditor
                    title={block.title}
                    images={block.images}
                    media={media}
                    uploadMediaAsset={uploadMediaAsset}
                    pushToast={pushToast}
                    onChange={(patch) => updateBlock(block.id, patch)}
                  />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Colonne latérale : métadonnées, média, SEO, historique */}
        <div className="lg:col-span-4 space-y-5">
          <div className="p-5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] space-y-3 text-xs">
            <h2 className="font-editorial text-lg font-bold">Classement & Options</h2>

            <div className="block">
              <span className="text-[#57534E] block mb-1">Rubrique *</span>
              <div className="flex items-center gap-1.5">
                <select
                  value={draft.category}
                  onChange={(e) => {
                    const nextSlug = e.target.value as CategorySlug;
                    const nextCat = categories.find((c) => c.slug === nextSlug);
                    const nextSub =
                      nextCat && nextCat.subtopics.length > 0 && !nextCat.subtopics.includes(draft.subtopic)
                        ? nextCat.subtopics[0]
                        : draft.subtopic;
                    setDraft({ ...draft, category: nextSlug, subtopic: nextSub });
                  }}
                  className="flex-1 p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
                >
                  {categories.length === 0 && <option value="">— Aucune rubrique —</option>}
                  {categories.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.name}
                    </option>
                  ))}
                </select>
                {permissions.canPublish && (
                  <button
                    type="button"
                    onClick={() => setShowQuickCat(true)}
                    title="Ajouter une nouvelle rubrique"
                    aria-label="Ajouter une nouvelle rubrique"
                    className="p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-[#FAF8F4] dark:bg-[#0D1014] hover:border-[#102A43] text-[#102A43] dark:text-sky-300 shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            <div className="block">
              <span className="text-[#57534E] block mb-1">Sous-rubrique</span>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  list="cms-article-subtopics"
                  value={draft.subtopic}
                  onChange={(e) => setDraft({ ...draft, subtopic: e.target.value })}
                  placeholder="Ex. Analyse, Institutions..."
                  className="flex-1 p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
                />
                {permissions.canPublish && draft.category && (
                  <button
                    type="button"
                    onClick={() => setShowQuickSubtopic(true)}
                    title="Ajouter une sous-rubrique à cette rubrique"
                    aria-label="Ajouter une sous-rubrique"
                    className="p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-[#FAF8F4] dark:bg-[#0D1014] hover:border-[#102A43] text-[#102A43] dark:text-sky-300 shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                )}
              </div>
              <datalist id="cms-article-subtopics">
                {(categories.find((c) => c.slug === draft.category)?.subtopics || []).map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </div>

            <label className="block">
              <span className="text-[#57534E] block mb-1">Badge éditorial</span>
              <select
                value={draft.badge || ''}
                onChange={(e) =>
                  setDraft({ ...draft, badge: (e.target.value || null) as ArticleBadge })
                }
                className="w-full p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
              >
                <option value="">Aucun</option>
                <option value="Exclusif">Exclusif</option>
                <option value="Enquête">Enquête</option>
                <option value="Analyse">Analyse</option>
                <option value="Opinion">Opinion</option>
                <option value="Fact-check">Fact-check</option>
              </select>
            </label>

            <div className="block">
              <span className="text-[#57534E] block mb-1">Auteur principal *</span>
              <div className="flex items-center gap-1.5">
                <select
                  value={draft.authorId}
                  onChange={(e) => setDraft({ ...draft, authorId: e.target.value })}
                  className="flex-1 p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
                >
                  {journalists.length === 0 && <option value="">— Aucun auteur —</option>}
                  {journalists.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.name}
                    </option>
                  ))}
                </select>
                {permissions.canPublish && (
                  <button
                    type="button"
                    onClick={() => setShowQuickAuthor(true)}
                    title="Ajouter un nouvel auteur / journaliste"
                    aria-label="Ajouter un nouvel auteur"
                    className="p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-[#FAF8F4] dark:bg-[#0D1014] hover:border-[#102A43] text-[#102A43] dark:text-sky-300 shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            <label className="block">
              <span className="text-[#57534E] block mb-1">Mots-clés (séparés par des virgules)</span>
              <input
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                className="w-full p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
              />
            </label>

            <label className="block">
              <span className="text-[#57534E] block mb-1">Programmer la publication</span>
              <input
                ref={scheduleInputRef}
                type="datetime-local"
                value={draft.scheduledFor ? draft.scheduledFor.slice(0, 16) : ''}
                onChange={(e) => setDraft({ ...draft, scheduledFor: e.target.value })}
                className="w-full p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
              />
            </label>

            <div className="space-y-2 pt-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.isPremium}
                  onChange={(e) => setDraft({ ...draft, isPremium: e.target.checked })}
                />
                <span>Article réservé aux abonnés (Premium)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.isFeatured}
                  onChange={(e) => setDraft({ ...draft, isFeatured: e.target.checked })}
                />
                <span>Mettre en Grande Une</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.isUrgent}
                  onChange={(e) => setDraft({ ...draft, isUrgent: e.target.checked })}
                />
                <span>Afficher dans le ticker Urgent</span>
              </label>
            </div>
          </div>

          {/* Image principale & sélecteur médiathèque */}
          <div className="p-5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] space-y-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-editorial text-lg font-bold">Image principale</h2>
              <div className="flex items-center gap-2">
                {permissions.canManageMedia && (
                  <>
                    <input
                      ref={coverInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
                      className="hidden"
                      onChange={(e) => void handleQuickCoverUpload(e.target.files?.[0] || null)}
                    />
                    <button
                      type="button"
                      disabled={uploadingCover}
                      onClick={() => coverInputRef.current?.click()}
                      title="Importer une nouvelle image"
                      className="inline-flex items-center gap-1 px-2 py-1 border border-[#D6CEBE] dark:border-[#2C333F] hover:border-[#102A43] font-semibold disabled:opacity-60"
                    >
                      <Upload className="w-3 h-3" />
                      <span>{uploadingCover ? '...' : '+ Importer'}</span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setShowMediaPicker((v) => !v)}
                  className="underline font-semibold"
                >
                  {showMediaPicker ? 'Fermer' : 'Médiathèque'}
                </button>
              </div>
            </div>
            {draft.image && (
              <EditorialImage src={draft.image} alt={draft.title || 'Aperçu'} aspectClass="aspect-[16/9]" />
            )}
            {showMediaPicker && (
              <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto pt-2">
                {media
                  .filter((m) => m.type === 'image')
                  .map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setDraft({
                          ...draft,
                          image: m.url,
                          imageCaption: m.caption,
                          imageCredit: m.credit,
                        });
                        setShowMediaPicker(false);
                      }}
                      className="border border-[#D6CEBE] hover:border-[#102A43] p-1 text-left"
                    >
                      <EditorialImage src={m.url} alt={m.title} aspectClass="aspect-[4/3]" />
                      <span className="block truncate text-[10px] mt-1">{m.title}</span>
                    </button>
                  ))}
              </div>
            )}
            <input
              type="url"
              value={draft.image}
              onChange={(e) => setDraft({ ...draft, image: e.target.value })}
              placeholder="URL de l’image principale"
              className="w-full p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
            />
            <input
              type="text"
              value={draft.imageCredit}
              onChange={(e) => setDraft({ ...draft, imageCredit: e.target.value })}
              placeholder="Crédit photographique"
              className="w-full p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
            />
          </div>

          {/* Assistant SEO */}
          <div className="p-5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h2 className="font-editorial text-lg font-bold">Assistant SEO</h2>
              <span className="font-bold tabular-nums text-[#102A43] dark:text-sky-300">
                Lisibilité : {seoEval.score}/100
              </span>
            </div>
            <input
              type="text"
              value={draft.seoKeyword || ''}
              onChange={(e) => setDraft({ ...draft, seoKeyword: e.target.value })}
              placeholder="Mot-clé principal"
              className="w-full p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
            />
            <input
              type="text"
              value={draft.seoTitle || ''}
              onChange={(e) => setDraft({ ...draft, seoTitle: e.target.value })}
              placeholder="Titre SEO (balise title)"
              className="w-full p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
            />
            <textarea
              rows={2}
              value={draft.seoDescription || ''}
              onChange={(e) => setDraft({ ...draft, seoDescription: e.target.value })}
              placeholder="Méta-description (120–160 caractères)"
              className="w-full p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
            />
            {seoEval.hints.length > 0 && (
              <ul className="list-disc pl-4 text-[#57534E] space-y-1">
                {seoEval.hints.map((h) => (
                  <li key={h}>{h}</li>
                ))}
              </ul>
            )}
          </div>

          {/* Historique des versions */}
          <div className="p-5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] space-y-2 text-xs">
            <h2 className="font-editorial text-lg font-bold">Historique des versions</h2>
            {draft.revisions.length === 0 ? (
              <p className="text-[#57534E]">Aucune révision antérieure enregistrée.</p>
            ) : (
              <ul className="divide-y divide-[#E2DDD3] dark:divide-[#262C36]">
                {draft.revisions.map((rev) => (
                  <li key={rev.id} className="py-2">
                    <p className="font-semibold">
                      {rev.versionNumber ? `v${rev.versionNumber} · ` : ''}
                      {rev.note}
                    </p>
                    <p className="text-[#57534E]">
                      {rev.authorName} · {formatRelativeTime(rev.savedAt, language)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      <QuickCreateCategoryModal
        open={showQuickCat}
        onClose={() => setShowQuickCat(false)}
        onCreated={(created) =>
          setDraft((prev) => ({
            ...prev,
            category: created.slug,
            subtopic: created.subtopics[0] || prev.subtopic,
          }))
        }
      />
      <QuickCreateSubtopicModal
        open={showQuickSubtopic}
        categorySlug={draft.category}
        categoryName={categories.find((c) => c.slug === draft.category)?.name}
        onClose={() => setShowQuickSubtopic(false)}
        onCreated={(sub) => setDraft((prev) => ({ ...prev, subtopic: sub }))}
      />
      <QuickCreateAuthorModal
        open={showQuickAuthor}
        defaultBeat={draft.category}
        onClose={() => setShowQuickAuthor(false)}
        onCreated={(created) => setDraft((prev) => ({ ...prev, authorId: created.id }))}
      />
    </div>
  );
};

/* 4. WORKFLOW ÉDITORIAL */
export const CmsWorkflowModule: React.FC<{ onOpenEditor: (id: string) => void }> = ({
  onOpenEditor,
}) => {
  const { articles, journalists, texts, changeArticleStatus, addInternalNote } = useEditorial();
  const [noteInput, setNoteInput] = useState<Record<string, string>>({});

  const columns: ArticleStatus[] = [
    'brouillon',
    'relecture',
    'valide',
    'programme',
    'publie',
    'archive',
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-editorial text-3xl font-bold">Workflow éditorial</h1>
        <p className="text-sm text-[#57534E]">
          Suivi des articles de la rédaction initiale jusqu’à la publication.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {columns.map((status) => {
          const items = articles.filter((a) => a.status === status).slice(0, 6);
          return (
            <div
              key={status}
              className="p-4 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] space-y-3"
            >
              <div className="flex items-center justify-between pb-2 border-b border-[#E2DDD3] dark:border-[#262C36]">
                <h2 className="font-editorial font-bold text-lg">{texts.statuses[status]}</h2>
                <span className="text-xs font-semibold tabular-nums text-[#57534E]">
                  {articles.filter((a) => a.status === status).length}
                </span>
              </div>

              <div className="space-y-3">
                {items.map((art) => {
                  const author = journalists.find((j) => j.id === art.authorId);
                  return (
                    <div
                      key={art.id}
                      className="p-3 bg-[#FAF8F4] dark:bg-[#0D1014] border border-[#E2DDD3] dark:border-[#262C36] space-y-2 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenEditor(art.id)}
                        className="font-editorial font-bold text-sm text-left hover:underline"
                      >
                        {art.title}
                      </button>
                      <p className="text-[#57534E]">
                        {art.authorName || author?.name || 'Rédaction'} · {art.category}
                      </p>

                      {art.internalNotes.length > 0 && (
                        <p className="italic text-[#102A43] dark:text-sky-300">
                          Note : « {art.internalNotes[0].text} »
                        </p>
                      )}

                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {(art.allowedTransitions || []).map((target) => {
                          if (target === 'relecture') {
                            return (
                              <button
                                key={target}
                                type="button"
                                onClick={() => void changeArticleStatus(art.id, 'relecture')}
                                className="px-2 py-1 bg-[#102A43] text-white"
                              >
                                Passer en relecture
                              </button>
                            );
                          }
                          if (target === 'valide') {
                            return (
                              <button
                                key={target}
                                type="button"
                                onClick={() => void changeArticleStatus(art.id, 'valide')}
                                className="px-2 py-1 bg-[#14532D] text-white"
                              >
                                Valider
                              </button>
                            );
                          }
                          if (target === 'publie') {
                            return (
                              <button
                                key={target}
                                type="button"
                                onClick={() => void changeArticleStatus(art.id, 'publie')}
                                className="px-2 py-1 bg-[#B91C1C] text-white"
                              >
                                Publier
                              </button>
                            );
                          }
                          if (target === 'programme') {
                            return (
                              <button
                                key={target}
                                type="button"
                                onClick={() =>
                                  void changeArticleStatus(
                                    art.id,
                                    'programme',
                                    new Date(Date.now() + 86400000).toISOString()
                                  )
                                }
                                className="px-2 py-1 border border-[#D6CEBE] dark:border-[#2C333F]"
                              >
                                Programmer J+1
                              </button>
                            );
                          }
                          if (target === 'brouillon') {
                            return (
                              <button
                                key={target}
                                type="button"
                                onClick={() => void changeArticleStatus(art.id, 'brouillon')}
                                className="px-2 py-1 border border-[#D6CEBE] dark:border-[#2C333F]"
                              >
                                Renvoyer en brouillon
                              </button>
                            );
                          }
                          if (target === 'archive') {
                            return (
                              <button
                                key={target}
                                type="button"
                                onClick={() => void changeArticleStatus(art.id, 'archive')}
                                className="px-2 py-1 border border-[#D6CEBE] dark:border-[#2C333F] text-[#B91C1C]"
                              >
                                Archiver
                              </button>
                            );
                          }
                          return null;
                        })}
                      </div>

                      <div className="flex gap-1 pt-1">
                        <input
                          type="text"
                          value={noteInput[art.id] || ''}
                          onChange={(e) => setNoteInput({ ...noteInput, [art.id]: e.target.value })}
                          placeholder="Ajouter note interne..."
                          className="flex-1 px-2 py-1 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!noteInput[art.id]?.trim()) return;
                            void addInternalNote(art.id, noteInput[art.id]);
                            setNoteInput({ ...noteInput, [art.id]: '' });
                          }}
                          className="px-2 py-1 border border-[#D6CEBE]"
                        >
                          OK
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* 5. PLANNING ÉDITORIAL */
function getDefaultTomorrowLocal(): string {
  const d = new Date(Date.now() + 86400_000);
  d.setHours(8, 0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const CmsPlanningModule: React.FC<{ onOpenEditor: (id?: string) => void }> = ({
  onOpenEditor,
}) => {
  const { articles, texts, language, permissions, changeArticleStatus, pushToast } = useEditorial();
  const [showSchedulePanel, setShowSchedulePanel] = useState(false);
  const [selectedArticleId, setSelectedArticleId] = useState('');
  const [scheduledDateTime, setScheduledDateTime] = useState(getDefaultTomorrowLocal);
  const [submitting, setSubmitting] = useState(false);

  const schedulableArticles = useMemo(
    () => articles.filter((a) => (a.allowedTransitions || []).includes('programme')),
    [articles]
  );

  useEffect(() => {
    if (!selectedArticleId && schedulableArticles.length > 0) {
      setSelectedArticleId(schedulableArticles[0].id);
    }
  }, [selectedArticleId, schedulableArticles]);

  const scheduledAndRecent = useMemo(() => {
    const rank: Record<ArticleStatus, number> = {
      programme: 0,
      valide: 1,
      relecture: 2,
      brouillon: 3,
      publie: 4,
      archive: 5,
    };
    return [...articles]
      .filter((a) => a.status !== 'archive')
      .sort((a, b) => rank[a.status] - rank[b.status])
      .slice(0, 24);
  }, [articles]);

  const openScheduleFor = (articleId: string) => {
    setSelectedArticleId(articleId);
    if (!scheduledDateTime) {
      setScheduledDateTime(getDefaultTomorrowLocal());
    }
    setShowSchedulePanel(true);
  };

  const handleConfirmSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedArticleId) {
      pushToast('Sélectionnez un article à planifier.', 'warning');
      return;
    }
    if (!scheduledDateTime) {
      pushToast('Choisissez une date et une heure de publication.', 'warning');
      return;
    }
    setSubmitting(true);
    try {
      const iso = new Date(scheduledDateTime).toISOString();
      await changeArticleStatus(selectedArticleId, 'programme', iso);
      setShowSchedulePanel(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl font-bold flex items-center gap-2">
            <Calendar className="w-6 h-6" />
            <span>Planning éditorial</span>
          </h1>
          <p className="text-sm text-[#57534E]">
            Calendrier des sorties programmées, validations à venir et publications récentes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {permissions.canPublish && (
            <button
              type="button"
              onClick={() => setShowSchedulePanel((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#7C2D12] text-white hover:bg-[#9A3412]"
            >
              <Calendar className="w-4 h-4" />
              <span>{showSchedulePanel ? 'Fermer le planificateur' : 'Planifier une publication'}</span>
            </button>
          )}
          {permissions.canWrite && (
            <button
              type="button"
              onClick={() => onOpenEditor()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#102A43] text-white hover:bg-[#163A5F]"
            >
              <Plus className="w-4 h-4" />
              <span>Nouvel article</span>
            </button>
          )}
        </div>
      </div>

      {permissions.canPublish && showSchedulePanel && (
        <form
          onSubmit={handleConfirmSchedule}
          className="p-5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] space-y-4 text-xs w-full"
        >
          <h2 className="font-editorial text-xl font-bold">Programmer la sortie d’un article</h2>
          {schedulableArticles.length === 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 text-[#57534E]">
              <span>Aucun brouillon ou article en relecture disponible à planifier pour le moment.</span>
              {permissions.canWrite && (
                <button
                  type="button"
                  onClick={() => onOpenEditor()}
                  className="px-3 py-1.5 bg-[#102A43] text-white font-semibold"
                >
                  Rédiger un article
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <label className="md:col-span-6 block">
                <span className="text-[#57534E] dark:text-[#9CA3AF] block mb-1 font-medium">
                  Article à planifier
                </span>
                <select
                  value={selectedArticleId}
                  onChange={(e) => setSelectedArticleId(e.target.value)}
                  className="w-full p-2.5 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
                >
                  {schedulableArticles.map((art) => (
                    <option key={art.id} value={art.id}>
                      [{texts.statuses[art.status]}] {art.title}
                    </option>
                  ))}
                </select>
              </label>
              <label className="md:col-span-4 block">
                <span className="text-[#57534E] dark:text-[#9CA3AF] block mb-1 font-medium">
                  Date et heure de mise en ligne
                </span>
                <input
                  type="datetime-local"
                  required
                  value={scheduledDateTime}
                  onChange={(e) => setScheduledDateTime(e.target.value)}
                  className="w-full p-2.5 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
                />
              </label>
              <div className="md:col-span-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full px-4 py-2.5 bg-[#7C2D12] text-white font-semibold hover:bg-[#9A3412] disabled:opacity-60"
                >
                  {submitting ? 'Planification...' : 'Planifier'}
                </button>
              </div>
            </div>
          )}
        </form>
      )}

      <div className="bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] divide-y divide-[#E2DDD3] dark:divide-[#262C36]">
        {scheduledAndRecent.map((art) => {
          const canSchedule = (art.allowedTransitions || []).includes('programme');
          const canPublishNow = (art.allowedTransitions || []).includes('publie');
          const canUnschedule =
            art.status === 'programme' && (art.allowedTransitions || []).includes('brouillon');
          return (
            <div key={art.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span
                  className={`text-xs uppercase tracking-wider font-semibold ${
                    art.status === 'programme'
                      ? 'text-[#7C2D12] dark:text-amber-300'
                      : 'text-[#102A43] dark:text-sky-300'
                  }`}
                >
                  {texts.statuses[art.status]} · {art.category}
                </span>
                <button
                  type="button"
                  onClick={() => onOpenEditor(art.id)}
                  className="block font-editorial text-lg font-bold text-left hover:underline mt-0.5"
                >
                  {art.title}
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <span className="text-xs text-[#57534E] tabular-nums mr-1">
                  {art.status === 'programme' && art.scheduledFor
                    ? `Prévu le ${formatFrenchDate(art.scheduledFor, true, language)}`
                    : formatFrenchDate(art.scheduledFor || art.publishedAt, true, language)}
                </span>
                {permissions.canPublish && canSchedule && (
                  <button
                    type="button"
                    onClick={() => openScheduleFor(art.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-[#7C2D12] text-white hover:bg-[#9A3412]"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Planifier</span>
                  </button>
                )}
                {art.status === 'programme' && canPublishNow && (
                  <button
                    type="button"
                    onClick={() => void changeArticleStatus(art.id, 'publie')}
                    className="px-2.5 py-1 text-xs font-semibold bg-[#B91C1C] text-white"
                  >
                    Publier
                  </button>
                )}
                {canUnschedule && (
                  <button
                    type="button"
                    onClick={() => void changeArticleStatus(art.id, 'brouillon')}
                    className="px-2.5 py-1 text-xs border border-[#D6CEBE] dark:border-[#2C333F]"
                  >
                    Déprogrammer
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* Modules CMS 6 à 13 : Médiathèque universelle (drag & drop + aperçu visuel), Rubriques CRUD, Auteurs, Commentaires, Newsletters, Une, Direct & Multimédia */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Download,
  Edit3,
  Eye,
  File as FileIcon,
  FileCode,
  FileSpreadsheet,
  FileText,
  Film,
  GripVertical,
  Image as ImageIcon,
  Lock,
  Music,
  Plus,
  Presentation,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  QuickCreateCategoryModal,
  QuickCreateLiveBlogModal,
} from '../../components/cms/QuickForeignKeyModals';
import { EditorialImage } from '../../components/common/EditorialImage';
import { useEditorial } from '../../context/EditorialContext';
import { CategoryInfo, CategorySlug, KeyFigurePoint, MediaAsset } from '../../types/editorial';
import { formatFileSize, formatFrenchDate, formatNumberFr, slugifyFrench } from '../../utils/formatters';

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;
const BLOCKED_EXTENSIONS = new Set([
  'html',
  'htm',
  'xhtml',
  'svg',
  'js',
  'mjs',
  'cjs',
  'ts',
  'tsx',
  'jsx',
  'exe',
  'bat',
  'cmd',
  'sh',
  'php',
  'phtml',
  'py',
  'pl',
  'rb',
  'jar',
  'vbs',
  'msi',
  'dll',
  'com',
  'scr',
]);

const ACCEPTED_FILE_INPUT =
  'image/*,audio/*,video/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.odt,.ods,.odp,.txt,.csv,.md,.json,.rtf,.zip';

function getFileExtension(nameOrUrl?: string): string {
  if (!nameOrUrl) return '';
  const clean = nameOrUrl.split('?')[0].split('#')[0];
  const lastDot = clean.lastIndexOf('.');
  if (lastDot < 0) return '';
  return clean.slice(lastDot + 1).toLowerCase();
}

function getFileLabel(asset: Pick<MediaAsset, 'type' | 'mimeType' | 'originalFilename' | 'url'>): {
  ext: string;
  label: string;
  toneClass: string;
  kind: 'image' | 'video' | 'audio' | 'pdf' | 'csv' | 'json' | 'text' | 'word' | 'excel' | 'ppt' | 'archive' | 'other';
} {
  const ext = getFileExtension(asset.originalFilename) || getFileExtension(asset.url);
  const mime = (asset.mimeType || '').toLowerCase();

  if (asset.type === 'image' || mime.startsWith('image/')) {
    return { ext: ext || 'img', label: 'Image', toneClass: 'bg-sky-50 text-sky-900 dark:bg-sky-950/40 dark:text-sky-200', kind: 'image' };
  }
  if (asset.type === 'video' || mime.startsWith('video/')) {
    return { ext: ext || 'mp4', label: 'Vidéo', toneClass: 'bg-indigo-50 text-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-200', kind: 'video' };
  }
  if (asset.type === 'audio' || mime.startsWith('audio/')) {
    return { ext: ext || 'mp3', label: 'Audio', toneClass: 'bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200', kind: 'audio' };
  }
  if (mime === 'application/pdf' || ext === 'pdf') {
    return { ext: 'pdf', label: 'Document PDF', toneClass: 'bg-red-50 text-red-900 dark:bg-red-950/40 dark:text-red-200', kind: 'pdf' };
  }
  if (mime === 'text/csv' || mime === 'application/csv' || ext === 'csv') {
    return { ext: 'csv', label: 'Tableau CSV', toneClass: 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200', kind: 'csv' };
  }
  if (mime === 'application/json' || ext === 'json') {
    return { ext: 'json', label: 'Données JSON', toneClass: 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-200', kind: 'json' };
  }
  if (['txt', 'md', 'markdown', 'log'].includes(ext) || mime.startsWith('text/')) {
    return { ext: ext || 'txt', label: ext === 'md' ? 'Markdown' : 'Texte brut', toneClass: 'bg-stone-100 text-stone-900 dark:bg-stone-800 dark:text-stone-200', kind: 'text' };
  }
  if (['doc', 'docx', 'odt', 'rtf'].includes(ext) || mime.includes('wordprocessing') || mime.includes('msword') || mime.includes('opendocument.text')) {
    return { ext: ext || 'docx', label: 'Document texte', toneClass: 'bg-blue-50 text-blue-900 dark:bg-blue-950/40 dark:text-blue-200', kind: 'word' };
  }
  if (['xls', 'xlsx', 'ods'].includes(ext) || mime.includes('spreadsheet') || mime.includes('ms-excel')) {
    return { ext: ext || 'xlsx', label: 'Classeur tableur', toneClass: 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200', kind: 'excel' };
  }
  if (['ppt', 'pptx', 'odp'].includes(ext) || mime.includes('presentation') || mime.includes('powerpoint')) {
    return { ext: ext || 'pptx', label: 'Présentation', toneClass: 'bg-orange-50 text-orange-900 dark:bg-orange-950/40 dark:text-orange-200', kind: 'ppt' };
  }
  if (ext === 'zip' || mime.includes('zip')) {
    return { ext: 'zip', label: 'Archive ZIP', toneClass: 'bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-200', kind: 'archive' };
  }
  return { ext: ext || 'doc', label: 'Document', toneClass: 'bg-stone-100 text-stone-900 dark:bg-stone-800 dark:text-stone-200', kind: 'other' };
}

function renderKindIcon(kind: ReturnType<typeof getFileLabel>['kind'], className = 'w-8 h-8') {
  switch (kind) {
    case 'image':
      return <ImageIcon className={className} />;
    case 'video':
      return <Film className={className} />;
    case 'audio':
      return <Music className={className} />;
    case 'csv':
    case 'excel':
      return <FileSpreadsheet className={className} />;
    case 'json':
      return <FileCode className={className} />;
    case 'ppt':
      return <Presentation className={className} />;
    case 'archive':
      return <Archive className={className} />;
    case 'pdf':
    case 'word':
    case 'text':
      return <FileText className={className} />;
    default:
      return <FileIcon className={className} />;
  }
}

function parseCsvRows(raw: string): string[][] {
  const firstLine = raw.split(/\r?\n/)[0] || '';
  const delimiter = (firstLine.match(/;/g)?.length || 0) > (firstLine.match(/,/g)?.length || 0) ? ';' : ',';
  const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0).slice(0, 61);
  return lines.map((line) => {
    const cells: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === delimiter && !inQuotes) {
        cells.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    cells.push(current.trim());
    return cells;
  });
}

/* Modal d'aperçu visuel multi-formats */
const MediaPreviewModal: React.FC<{
  asset: MediaAsset;
  onClose: () => void;
  onCopyUrl: (url: string, id: string) => void;
  copiedId: string | null;
}> = ({ asset, onClose, onCopyUrl, copiedId }) => {
  const { language } = useEditorial();
  const meta = getFileLabel(asset);
  const [textContent, setTextContent] = useState<string | null>(null);
  const [loadingText, setLoadingText] = useState(false);
  const [textError, setTextError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    let active = true;
    if (!['csv', 'json', 'text'].includes(meta.kind) || !asset.url) {
      setTextContent(null);
      setTextError(null);
      setLoadingText(false);
      return;
    }
    setLoadingText(true);
    setTextError(null);
    fetch(asset.url, { credentials: 'include' })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.text();
      })
      .then((txt) => {
        if (active) setTextContent(txt);
      })
      .catch(() => {
        if (active) {
          setTextError('Aperçu texte indisponible en ligne — utilisez le téléchargement direct.');
        }
      })
      .finally(() => {
        if (active) setLoadingText(false);
      });
    return () => {
      active = false;
    };
  }, [asset.url, meta.kind]);

  const parsedCsv = useMemo(() => {
    if (meta.kind !== 'csv' || !textContent) return null;
    return parseCsvRows(textContent);
  }, [meta.kind, textContent]);

  const formattedJson = useMemo(() => {
    if (meta.kind !== 'json' || !textContent) return null;
    try {
      return JSON.stringify(JSON.parse(textContent), null, 2);
    } catch {
      return textContent;
    }
  }, [meta.kind, textContent]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/65"
      role="dialog"
      aria-modal="true"
      aria-label={`Aperçu : ${asset.title}`}
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[90vh] flex flex-col bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="px-6 py-4 border-b border-[#E2DDD3] dark:border-[#262C36] flex flex-wrap items-center justify-between gap-3 bg-[#FAF8F4] dark:bg-[#0D1014]">
          <div className="flex items-center gap-3 min-w-0">
            <div className={`w-10 h-10 flex items-center justify-center rounded-sm shrink-0 ${meta.toneClass}`}>
              {renderKindIcon(meta.kind, 'w-5 h-5')}
            </div>
            <div className="min-w-0">
              <h2 className="font-editorial text-xl font-bold truncate">{asset.title}</h2>
              <p className="text-[11px] text-[#57534E] dark:text-[#9CA3AF] flex flex-wrap items-center gap-2">
                <span className="uppercase font-bold">{meta.ext}</span>
                <span>· {meta.label}</span>
                {asset.fileSize ? <span>· {formatFileSize(asset.fileSize)}</span> : null}
                {asset.originalFilename ? <span className="truncate max-w-[220px]">· {asset.originalFilename}</span> : null}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => onCopyUrl(asset.url, asset.id)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#D6CEBE] dark:border-[#2C333F] hover:bg-white dark:hover:bg-[#1B2028]"
            >
              {copiedId === asset.id ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedId === asset.id ? 'Copié' : 'Copier le lien'}</span>
            </button>
            {asset.url && (
              <a
                href={asset.url}
                download={asset.originalFilename || asset.title}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#102A43] text-white font-semibold"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Télécharger</span>
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer l’aperçu"
              className="p-2 text-[#57534E] hover:text-[#141413] dark:text-[#9CA3AF] dark:hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </header>

        <div className="p-6 overflow-y-auto flex-1 space-y-4">
          {meta.kind === 'image' && asset.url && (
            <div className="bg-[#FAF8F4] dark:bg-[#0D1014] border border-[#E2DDD3] dark:border-[#262C36] p-4 flex justify-center">
              <img
                src={asset.url}
                alt={asset.title}
                className="max-h-[60vh] w-auto object-contain"
              />
            </div>
          )}

          {meta.kind === 'video' && asset.url && (
            <video controls src={asset.url} className="w-full max-h-[60vh] bg-black" />
          )}

          {meta.kind === 'audio' && asset.url && (
            <div className="p-8 bg-[#FAF8F4] dark:bg-[#0D1014] border border-[#E2DDD3] dark:border-[#262C36] space-y-4 text-center">
              <div className="w-16 h-16 mx-auto rounded-full bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 flex items-center justify-center">
                <Music className="w-8 h-8" />
              </div>
              <p className="font-editorial text-lg font-bold">{asset.title}</p>
              <audio controls src={asset.url} className="w-full max-w-xl mx-auto" />
            </div>
          )}

          {meta.kind === 'pdf' && asset.url && (
            <iframe
              src={asset.url}
              title={asset.title}
              className="w-full h-[62vh] bg-white border border-[#E2DDD3] dark:border-[#262C36]"
            />
          )}

          {['csv', 'json', 'text'].includes(meta.kind) && (
            <div className="border border-[#E2DDD3] dark:border-[#262C36] bg-[#FAF8F4] dark:bg-[#0D1014]">
              {loadingText ? (
                <p className="p-6 text-xs text-[#57534E]">Chargement de l’aperçu du document...</p>
              ) : textError ? (
                <p className="p-6 text-xs text-[#B91C1C]">{textError}</p>
              ) : meta.kind === 'csv' && parsedCsv && parsedCsv.length > 0 ? (
                <div className="overflow-x-auto max-h-[60vh]">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="sticky top-0 bg-[#EFECE5] dark:bg-[#1B2028] border-b border-[#D6CEBE] dark:border-[#2C333F]">
                      <tr>
                        {parsedCsv[0].map((cell, ci) => (
                          <th key={ci} className="px-3 py-2 font-semibold whitespace-nowrap">
                            {cell || `Colonne ${ci + 1}`}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2DDD3] dark:divide-[#262C36]">
                      {parsedCsv.slice(1).map((row, ri) => (
                        <tr key={ri} className="hover:bg-white/60 dark:hover:bg-[#151921]">
                          {row.map((cell, ci) => (
                            <td key={ci} className="px-3 py-2 whitespace-nowrap">
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <pre className="p-4 text-xs font-mono whitespace-pre-wrap break-words max-h-[60vh] overflow-y-auto leading-relaxed">
                  {meta.kind === 'json' ? formattedJson : textContent}
                </pre>
              )}
            </div>
          )}

          {['word', 'excel', 'ppt', 'archive', 'other'].includes(meta.kind) && (
            <div className="p-8 bg-[#FAF8F4] dark:bg-[#0D1014] border border-[#E2DDD3] dark:border-[#262C36] flex flex-col sm:flex-row items-center gap-6">
              <div className={`w-20 h-20 rounded-sm flex items-center justify-center shrink-0 ${meta.toneClass}`}>
                {renderKindIcon(meta.kind, 'w-10 h-10')}
              </div>
              <div className="space-y-2 text-xs flex-1">
                <span className="inline-block px-2 py-0.5 uppercase tracking-wider font-bold bg-white dark:bg-[#151921] border border-[#D6CEBE] dark:border-[#2C333F]">
                  {meta.label} (.{meta.ext})
                </span>
                <h3 className="font-editorial text-xl font-bold">{asset.originalFilename || asset.title}</h3>
                <p className="text-[#57534E] dark:text-[#9CA3AF]">
                  Type MIME : <span className="font-mono">{asset.mimeType || 'application/octet-stream'}</span> · Taille :{' '}
                  <strong>{formatFileSize(asset.fileSize)}</strong>
                </p>
                <p className="text-[#57534E] dark:text-[#9CA3AF]">
                  Ce format bureautique ou d’archive est vérifié et stocké de façon sécurisée. Utilisez le bouton Télécharger pour l’ouvrir dans votre suite bureautique.
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[#E2DDD3] dark:border-[#262C36] text-xs text-[#57534E] dark:text-[#9CA3AF]">
            <div>
              <span className="font-semibold text-[#141413] dark:text-[#FAF8F4] block">Légende</span>
              <span>{asset.caption || '—'}</span>
            </div>
            <div>
              <span className="font-semibold text-[#141413] dark:text-[#FAF8F4] block">Crédit / Source</span>
              <span>{asset.credit || '—'}</span>
            </div>
            <div>
              <span className="font-semibold text-[#141413] dark:text-[#FAF8F4] block">Ajouté le</span>
              <span>{asset.uploadedAt ? formatFrenchDate(asset.uploadedAt, true, language) : '—'}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* 6. MÉDIATHÈQUE & DOCUMENTS UNIVERSELLE (Glisser-déposer + aperçu visuel pro) */
export const CmsMediaModule: React.FC = () => {
  const {
    media,
    settings,
    language,
    texts,
    uploadMediaAsset,
    updateMediaAsset,
    deleteMediaAsset,
    pushToast,
  } = useEditorial();
  const [filter, setFilter] = useState<'tous' | MediaAsset['type']>('tous');
  const [q, setQ] = useState('');
  const [title, setTitle] = useState('');
  const [assetType, setAssetType] = useState<MediaAsset['type'] | 'auto'>('auto');
  const [credit, setCredit] = useState(`Rédaction / ${settings.magazineName}`);
  const [externalUrl, setExternalUrl] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [previewAsset, setPreviewAsset] = useState<MediaAsset | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setCredit((prev) =>
      prev.startsWith('Rédaction / ') ? `Rédaction / ${settings.magazineName}` : prev
    );
  }, [settings.magazineName]);

  const stageFile = (file: File | null) => {
    if (!file) {
      setSelectedFile(null);
      return;
    }
    const ext = getFileExtension(file.name);
    if (BLOCKED_EXTENSIONS.has(ext)) {
      pushToast(
        `Le format « .${ext} » est bloqué par mesure de sécurité (scripts et exécutables interdits).`,
        'warning'
      );
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      pushToast('Ce fichier dépasse la limite autorisée de 25 Mo.', 'warning');
      return;
    }
    setSelectedFile(file);
    if (!title.trim()) {
      const base = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
      if (base) setTitle(base);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const dropped = e.dataTransfer.files?.[0] || null;
    stageFile(dropped);
  };

  const handleCopyUrl = async (url: string, id: string) => {
    if (!url) return;
    const absolute = url.startsWith('http') ? url : `${window.location.origin}${url}`;
    try {
      await navigator.clipboard.writeText(absolute);
      setCopiedId(id);
      pushToast('Lien copié dans le presse-papiers.', 'success');
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2500);
    } catch {
      pushToast('Impossible de copier le lien automatiquement.', 'warning');
    }
  };

  const visible = media.filter(
    (m) =>
      (filter === 'tous' || m.type === filter) &&
      (!q.trim() ||
        m.title.toLowerCase().includes(q.toLowerCase()) ||
        (m.originalFilename || '').toLowerCase().includes(q.toLowerCase()))
  );

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      pushToast('Veuillez indiquer un titre pour le document ou média.', 'warning');
      return;
    }
    if (!selectedFile && !externalUrl.trim()) {
      pushToast('Glissez-déposez un fichier ou renseignez une URL externe.', 'warning');
      return;
    }
    setUploading(true);
    try {
      await uploadMediaAsset({
        title: title.trim(),
        assetType,
        caption: title.trim(),
        credit: credit.trim() || settings.magazineName,
        cropFocus: 'center',
        file: selectedFile || undefined,
        externalUrl: selectedFile ? undefined : externalUrl.trim(),
      });
      setTitle('');
      setExternalUrl('');
      setSelectedFile(null);
      setAssetType('auto');
      if (fileRef.current) fileRef.current.value = '';
    } finally {
      setUploading(false);
    }
  };

  const stagedMeta = selectedFile
    ? getFileLabel({
        type: selectedFile.type.startsWith('image/')
          ? 'image'
          : selectedFile.type.startsWith('video/')
            ? 'video'
            : selectedFile.type.startsWith('audio/')
              ? 'audio'
              : 'document',
        mimeType: selectedFile.type,
        originalFilename: selectedFile.name,
        url: '',
      })
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl font-bold">{texts.cms.modules.media}</h1>
          <p className="text-sm text-[#57534E] dark:text-[#9CA3AF] mt-1">
            Glissez-déposez n’importe quel document ou média sécurisé (images, PDF, Word, Excel, PowerPoint, CSV, JSON, texte, Markdown, ZIP, audio, vidéo — jusqu’à 25 Mo).
          </p>
        </div>
        <span className="text-xs text-[#57534E] tabular-nums">
          {formatNumberFr(media.length, language)} fichier(s) enregistré(s)
        </span>
      </div>

      <form
        onSubmit={handleAdd}
        className="p-5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] space-y-4 text-xs"
      >
        <div
          onDragEnter={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsDragging(true);
          }}
          onDragOver={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (!isDragging) setIsDragging(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsDragging(false);
          }}
          onDrop={handleDrop}
          onClick={() => fileRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              fileRef.current?.click();
            }
          }}
          className={`p-8 border-2 border-dashed text-center cursor-pointer transition-colors space-y-2 ${
            isDragging
              ? 'border-[#102A43] bg-[#EFECE5] dark:bg-[#1B2028]'
              : 'border-[#D6CEBE] dark:border-[#2C333F] bg-[#FAF8F4] dark:bg-[#0D1014] hover:border-[#102A43]'
          }`}
        >
          <Upload className="w-7 h-7 mx-auto text-[#102A43] dark:text-sky-300" />
          <p className="font-editorial text-base font-bold">
            Glissez-déposez votre document ici, ou cliquez pour parcourir
          </p>
          <p className="text-[#57534E] dark:text-[#9CA3AF]">
            Images, Vidéos, Audio, PDF, Word, Excel, PowerPoint, OpenDocument, CSV, JSON, Markdown, TXT, RTF, ZIP (max 25 Mo)
          </p>
          <input
            ref={fileRef}
            type="file"
            accept={ACCEPTED_FILE_INPUT}
            onChange={(e) => stageFile(e.target.files?.[0] || null)}
            className="sr-only"
          />
        </div>

        {selectedFile && stagedMeta && (
          <div className="p-3 bg-[#EFECE5] dark:bg-[#1B2028] border border-[#D6CEBE] dark:border-[#2C333F] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className={`w-9 h-9 flex items-center justify-center rounded-sm shrink-0 ${stagedMeta.toneClass}`}>
                {renderKindIcon(stagedMeta.kind, 'w-5 h-5')}
              </div>
              <div className="min-w-0">
                <p className="font-semibold truncate">{selectedFile.name}</p>
                <p className="text-[11px] text-[#57534E] dark:text-[#9CA3AF]">
                  <span className="uppercase font-bold">{stagedMeta.ext}</span> · {stagedMeta.label} · {formatFileSize(selectedFile.size)}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedFile(null);
                if (fileRef.current) fileRef.current.value = '';
              }}
              aria-label="Retirer le fichier sélectionné"
              className="p-1.5 text-[#57534E] hover:text-[#B91C1C]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Titre / intitulé du fichier..."
            className="md:col-span-2 px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
          />
          <select
            value={assetType}
            onChange={(e) => setAssetType(e.target.value as MediaAsset['type'] | 'auto')}
            className="px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
          >
            <option value="auto">Détection automatique</option>
            <option value="document">Document / Bureautique</option>
            <option value="image">Image</option>
            <option value="video">Vidéo</option>
            <option value="audio">Audio</option>
          </select>
          <input
            type="text"
            value={credit}
            onChange={(e) => setCredit(e.target.value)}
            placeholder="Crédit / Source"
            className="px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
          />
        </div>

        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <input
            type="url"
            value={externalUrl}
            onChange={(e) => setExternalUrl(e.target.value)}
            disabled={Boolean(selectedFile)}
            placeholder="...ou URL distante sécurisée (https://...)"
            className="flex-1 px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={uploading}
            className="px-5 py-2.5 bg-[#102A43] text-white font-semibold disabled:opacity-60 shrink-0"
          >
            {uploading ? 'Téléversement en cours...' : 'Enregistrer dans la médiathèque'}
          </button>
        </div>
      </form>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Rechercher par titre ou nom de fichier..."
          className="px-3 py-2 bg-white dark:bg-[#151921] border border-[#D6CEBE] dark:border-[#2C333F] min-w-[230px]"
        />
        {([
          { id: 'tous', label: 'Tous' },
          { id: 'document', label: 'Documents' },
          { id: 'image', label: 'Images' },
          { id: 'audio', label: 'Audio' },
          { id: 'video', label: 'Vidéos' },
        ] as const).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setFilter(t.id)}
            className={`px-3 py-1.5 border ${
              filter === t.id ? 'bg-[#102A43] text-white border-[#102A43]' : 'border-[#D6CEBE] dark:border-[#2C333F]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="p-10 text-center bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] text-xs text-[#57534E]">
          Aucun fichier ne correspond à ce filtre pour le moment.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {visible.map((m) => {
            const meta = getFileLabel(m);
            const isDeleting = confirmDeleteId === m.id;
            return (
              <article
                key={m.id}
                className="bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] flex flex-col justify-between overflow-hidden"
              >
                <div>
                  {m.type === 'image' && m.url ? (
                    <button
                      type="button"
                      onClick={() => setPreviewAsset(m)}
                      className="w-full block text-left group relative overflow-hidden"
                    >
                      <EditorialImage src={m.url} alt={m.title} aspectClass="aspect-[16/10]" />
                      <span className="absolute top-2 right-2 px-2 py-0.5 text-[10px] font-bold uppercase bg-black/70 text-white">
                        {meta.ext}
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setPreviewAsset(m)}
                      className="w-full aspect-[16/10] p-6 bg-[#FAF8F4] dark:bg-[#0D1014] border-b border-[#E2DDD3] dark:border-[#262C36] flex flex-col items-center justify-center gap-2 hover:bg-[#EFECE5] dark:hover:bg-[#1B2028] transition-colors"
                    >
                      <div className={`w-14 h-14 rounded-sm flex items-center justify-center ${meta.toneClass}`}>
                        {renderKindIcon(meta.kind, 'w-7 h-7')}
                      </div>
                      <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider border border-[#D6CEBE] dark:border-[#2C333F] bg-white dark:bg-[#151921]">
                        {meta.label} · .{meta.ext}
                      </span>
                    </button>
                  )}

                  <div className="p-4 space-y-1.5 text-xs">
                    <h2 className="font-editorial font-bold text-base leading-snug line-clamp-2">
                      {m.title}
                    </h2>
                    {m.originalFilename && (
                      <p className="text-[11px] text-[#57534E] dark:text-[#9CA3AF] truncate font-mono">
                        {m.originalFilename}
                      </p>
                    )}
                    <p className="text-[#57534E] dark:text-[#9CA3AF]">
                      {m.fileSize ? `${formatFileSize(m.fileSize)} · ` : ''}
                      Crédit : {m.credit}
                    </p>
                  </div>
                </div>

                <div className="px-4 py-3 border-t border-[#E2DDD3] dark:border-[#262C36] bg-[#FAF8F4] dark:bg-[#0D1014] flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPreviewAsset(m)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#102A43] text-white font-semibold"
                    >
                      <Eye className="w-3 h-3" />
                      <span>Aperçu</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCopyUrl(m.url, m.id)}
                      className="inline-flex items-center gap-1 px-2 py-1 border border-[#D6CEBE] dark:border-[#2C333F] hover:bg-white dark:hover:bg-[#151921]"
                    >
                      {copiedId === m.id ? <Check className="w-3 h-3 text-emerald-700" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedId === m.id ? 'Copié' : 'Lien'}</span>
                    </button>
                    {m.type === 'image' && (
                      <button
                        type="button"
                        onClick={() =>
                          void updateMediaAsset({
                            ...m,
                            cropFocus: m.cropFocus === 'center' ? 'top' : 'center',
                          })
                        }
                        className="underline text-[#57534E] hover:text-[#141413] dark:hover:text-white"
                        title="Basculer le point focal de recadrage"
                      >
                        Focus : {m.cropFocus || 'center'}
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {m.url && (
                      <a
                        href={m.url}
                        download={m.originalFilename || m.title}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`Télécharger ${m.title}`}
                        className="p-1 text-[#57534E] hover:text-[#102A43] dark:hover:text-sky-300"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </a>
                    )}
                    {isDeleting ? (
                      <span className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDeleteId(null);
                            void deleteMediaAsset(m.id);
                          }}
                          className="px-2 py-0.5 bg-[#B91C1C] text-white font-semibold"
                        >
                          Confirmer
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="underline text-[#57534E]"
                        >
                          Annuler
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(m.id)}
                        aria-label={`Supprimer ${m.title}`}
                        className="p-1 text-[#57534E] hover:text-[#B91C1C]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {previewAsset && (
        <MediaPreviewModal
          asset={previewAsset}
          onClose={() => setPreviewAsset(null)}
          onCopyUrl={(url, id) => void handleCopyUrl(url, id)}
          copiedId={copiedId}
        />
      )}
    </div>
  );
};

/* 7. RUBRIQUES (CRUD COMPLET) & MOTS-CLÉS */
export const CmsTaxonomyModule: React.FC = () => {
  const {
    categories,
    articles,
    texts,
    createCategory,
    updateCategory,
    deleteCategory,
    addCategorySubtopic,
  } = useEditorial();
  const [subInputs, setSubInputs] = useState<Record<string, string>>({});

  // Formulaire nouvelle rubrique
  const [newName, setNewName] = useState('');
  const [newSlug, setNewSlug] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newColor, setNewColor] = useState('#102A43');
  const [newOrder, setNewOrder] = useState(categories.length + 1);
  const [newSubtopicsText, setNewSubtopicsText] = useState('');

  // Édition inline d'une rubrique
  const [editingCat, setEditingCat] = useState<CategoryInfo | null>(null);
  const [editSubtopicsText, setEditSubtopicsText] = useState('');
  const [confirmDeleteSlug, setConfirmDeleteSlug] = useState<string | null>(null);

  const allTags = Array.from(new Set(articles.flatMap((a) => a.tags)));

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const subtopics = newSubtopicsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const created = await createCategory({
      slug: newSlug.trim() || slugifyFrench(newName.trim()),
      name: newName.trim(),
      description: newDesc.trim(),
      accentColor: newColor,
      displayOrder: Number(newOrder) || 0,
      subtopics,
    });
    if (created) {
      setNewName('');
      setNewSlug('');
      setNewDesc('');
      setNewSubtopicsText('');
      setNewOrder((prev) => prev + 1);
    }
  };

  const startEdit = (cat: CategoryInfo) => {
    setEditingCat({ ...cat });
    setEditSubtopicsText((cat.subtopics || []).join(', '));
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCat || !editingCat.name.trim()) return;
    const subtopics = editSubtopicsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const updated = await updateCategory(editingCat.slug, {
      name: editingCat.name.trim(),
      description: editingCat.description.trim(),
      accentColor: editingCat.accentColor || '#102A43',
      displayOrder: Number(editingCat.displayOrder) || 0,
      subtopics,
    });
    if (updated) setEditingCat(null);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-editorial text-3xl font-bold">{texts.cms.modules.taxonomy}</h1>
        <p className="text-sm text-[#57534E] dark:text-[#9CA3AF] mt-1">
          Créez, renommez, réordonnez ou supprimez les rubriques éditoriales affichées dans la navigation et la page d’accueil.
        </p>
      </div>

      <form
        onSubmit={handleCreateCategory}
        className="p-5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] space-y-3 text-xs"
      >
        <h2 className="font-editorial text-xl font-bold flex items-center gap-2">
          <Plus className="w-4 h-4" />
          <span>Créer une nouvelle rubrique</span>
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <input
            type="text"
            required
            value={newName}
            onChange={(e) => {
              const val = e.target.value;
              setNewName(val);
              if (!newSlug) setNewSlug('');
            }}
            placeholder="Nom de la rubrique (ex. Tech, Afrique, Idées)"
            className="px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
          />
          <input
            type="text"
            value={newSlug || slugifyFrench(newName)}
            onChange={(e) => setNewSlug(slugifyFrench(e.target.value))}
            placeholder="Slug URL (auto)"
            className="px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent font-mono"
          />
          <div className="flex items-center gap-2">
            <input
              type="color"
              aria-label="Couleur d’accent de la rubrique"
              value={newColor}
              onChange={(e) => setNewColor(e.target.value)}
              className="h-9 w-11 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent cursor-pointer"
            />
            <input
              type="number"
              value={newOrder}
              onChange={(e) => setNewOrder(Number(e.target.value))}
              placeholder="Ordre"
              aria-label="Ordre d’affichage"
              className="w-24 px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent tabular-nums"
            />
          </div>
          <input
            type="text"
            value={newSubtopicsText}
            onChange={(e) => setNewSubtopicsText(e.target.value)}
            placeholder="Sous-rubriques (séparées par virgule)"
            className="px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
          />
        </div>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            placeholder="Ligne éditoriale / description courte de la rubrique..."
            className="flex-1 px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
          />
          <button type="submit" className="px-5 py-2 bg-[#102A43] text-white font-semibold shrink-0">
            Créer la rubrique
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {categories.map((cat) => {
          const isEditing = editingCat?.slug === cat.slug;
          const articleCount = articles.filter((a) => a.category === cat.slug).length;
          return (
            <div
              key={cat.slug}
              className="p-5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] space-y-3 text-xs"
            >
              {isEditing && editingCat ? (
                <form onSubmit={handleSaveEdit} className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] text-[#57534E]">/{cat.slug}</span>
                    <button
                      type="button"
                      onClick={() => setEditingCat(null)}
                      className="text-[#57534E] underline"
                    >
                      Annuler
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      required
                      value={editingCat.name}
                      onChange={(e) => setEditingCat({ ...editingCat, name: e.target.value })}
                      className="sm:col-span-2 px-2.5 py-1.5 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent font-semibold"
                    />
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={editingCat.accentColor || '#102A43'}
                        onChange={(e) =>
                          setEditingCat({ ...editingCat, accentColor: e.target.value })
                        }
                        className="h-8 w-10 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
                      />
                      <input
                        type="number"
                        value={editingCat.displayOrder ?? 0}
                        onChange={(e) =>
                          setEditingCat({ ...editingCat, displayOrder: Number(e.target.value) })
                        }
                        className="w-16 px-2 py-1.5 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent tabular-nums"
                      />
                    </div>
                  </div>
                  <textarea
                    rows={2}
                    value={editingCat.description}
                    onChange={(e) =>
                      setEditingCat({ ...editingCat, description: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
                  />
                  <input
                    type="text"
                    value={editSubtopicsText}
                    onChange={(e) => setEditSubtopicsText(e.target.value)}
                    placeholder="Sous-rubriques (séparées par virgule)"
                    className="w-full px-2.5 py-1.5 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
                  />
                  <button type="submit" className="px-4 py-1.5 bg-[#102A43] text-white font-semibold">
                    Enregistrer la rubrique
                  </button>
                </form>
              ) : (
                <>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-2.5 h-6 shrink-0"
                        style={{ backgroundColor: cat.accentColor || '#102A43' }}
                      />
                      <div className="min-w-0">
                        <h2 className="font-editorial text-xl font-bold truncate">{cat.name}</h2>
                        <span className="font-mono text-[11px] text-[#57534E]">
                          /{cat.slug} · ordre #{cat.displayOrder ?? 0}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="tabular-nums text-[#57534E]">{articleCount} articles</span>
                      <button
                        type="button"
                        onClick={() => startEdit(cat)}
                        aria-label={`Modifier ${cat.name}`}
                        className="p-1 text-[#57534E] hover:text-[#102A43] dark:hover:text-sky-300"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      {confirmDeleteSlug === cat.slug ? (
                        <span className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmDeleteSlug(null);
                              void deleteCategory(cat.slug);
                            }}
                            className="px-2 py-0.5 bg-[#B91C1C] text-white font-semibold"
                          >
                            Supprimer
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteSlug(null)}
                            className="underline text-[#57534E]"
                          >
                            Annuler
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteSlug(cat.slug)}
                          aria-label={`Supprimer ${cat.name}`}
                          className="p-1 text-[#57534E] hover:text-[#B91C1C]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-[#57534E] dark:text-[#9CA3AF]">
                    {cat.description || 'Aucune description renseignée.'}
                  </p>
                  <p className="font-medium">
                    Sous-rubriques : {cat.subtopics.length > 0 ? cat.subtopics.join(' · ') : '—'}
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={subInputs[cat.slug] || ''}
                      onChange={(e) => setSubInputs({ ...subInputs, [cat.slug]: e.target.value })}
                      placeholder="Ajouter sous-rubrique..."
                      className="flex-1 px-2.5 py-1.5 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!subInputs[cat.slug]?.trim()) return;
                        void addCategorySubtopic(cat.slug, subInputs[cat.slug].trim());
                        setSubInputs({ ...subInputs, [cat.slug]: '' });
                      }}
                      className="px-3 py-1.5 bg-[#102A43] text-white"
                    >
                      Ajouter
                    </button>
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>

      <div className="p-5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36]">
        <h2 className="font-editorial text-xl font-bold mb-2">Index des mots-clés ({allTags.length})</h2>
        <p className="text-sm text-[#57534E] leading-relaxed">{allTags.join(' · ')}</p>
      </div>
    </div>
  );
};

/* 8. AUTEURS ET ÉQUIPE */
export const CmsTeamModule: React.FC = () => {
  const { journalists, categories, settings, permissions, addJournalist } = useEditorial();
  const [name, setName] = useState('');
  const [role, setRole] = useState('Journaliste');
  const [beat, setBeat] = useState<CategorySlug>(categories[0]?.slug || '');
  const [location, setLocation] = useState('');
  const [showQuickCat, setShowQuickCat] = useState(false);

  useEffect(() => {
    if (!beat && categories.length > 0) {
      setBeat(categories[0].slug);
    }
  }, [beat, categories]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const parts = name.trim().split(/\s+/);
    const initials = parts.map((p) => p[0]?.toUpperCase()).slice(0, 2).join('');
    const domainSlug = slugifyFrench(settings.magazineName) || 'publication';
    const localSlug = slugifyFrench(parts[0] || 'redaction') || 'redaction';
    void addJournalist({
      id: `j-${Date.now()}`,
      name: name.trim(),
      role,
      bio: `Membre de la rédaction — ${settings.magazineName}.`,
      initials: initials || 'RD',
      avatarBg: settings.primaryColor || '#102A43',
      beat: beat || '',
      email: `${localSlug}@${domainSlug}.org`,
      location: location.trim(),
      articleCount: 0,
    });
    setName('');
    setLocation('');
  };

  return (
    <div className="space-y-6">
      <h1 className="font-editorial text-3xl font-bold">Auteurs et équipe rédactionnelle</h1>
      <form onSubmit={handleAdd} className="p-4 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] flex flex-wrap gap-3 text-xs">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Prénom et nom"
          className="px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent flex-1 min-w-[200px]"
        />
        <input
          type="text"
          value={role}
          onChange={(e) => setRole(e.target.value)}
          placeholder="Fonction"
          className="px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
        />
        <div className="flex items-center gap-1.5">
          <select
            aria-label="Rubrique principale"
            value={beat}
            onChange={(e) => setBeat(e.target.value)}
            className="px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
          >
            <option value="">Toutes / Aucune rubrique</option>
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
              title="Créer une nouvelle rubrique"
              aria-label="Créer une nouvelle rubrique"
              className="p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-[#FAF8F4] dark:bg-[#0D1014] hover:border-[#102A43] text-[#102A43] dark:text-sky-300 shrink-0"
            >
              <Plus className="w-4 h-4" />
            </button>
          )}
        </div>
        <input
          type="text"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder="Ville / Bureau (optionnel)"
          className="px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
        />
        <button type="submit" className="px-4 py-2 bg-[#102A43] text-white font-semibold">
          Ajouter un journaliste
        </button>
      </form>
      <QuickCreateCategoryModal
        open={showQuickCat}
        onClose={() => setShowQuickCat(false)}
        onCreated={(created) => setBeat(created.slug)}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {journalists.map((j) => (
          <div key={j.id} className="p-4 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] flex items-start gap-4">
            <div
              className="w-11 h-11 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0"
              style={{ backgroundColor: j.avatarBg }}
            >
              {j.initials}
            </div>
            <div className="text-xs">
              <h2 className="font-editorial text-lg font-bold">{j.name}</h2>
              <p className="text-[#102A43] dark:text-sky-300 font-medium">{j.role}</p>
              <p className="text-[#57534E] mt-1">{j.bio}</p>
              <p className="text-[#57534E] mt-1">
                {j.location ? `${j.location} · ` : ''}{j.email}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

/* 9. MODÉRATION COMMENTAIRES, COURRIERS LECTEURS & BOÎTE À TUYAUX ANONYMES */
export const CmsCommentsModule: React.FC = () => {
  const {
    comments,
    articles,
    moderateComment,
    cmsTips,
    markTipReviewed,
    cmsContactMessages,
    markContactMessageReviewed,
    permissions,
  } = useEditorial();
  const [filter, setFilter] = useState<'tous' | 'en_attente' | 'signale' | 'approuve' | 'rejete'>('tous');

  const visible = comments.filter((c) => filter === 'tous' || c.status === filter);

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <h1 className="font-editorial text-3xl font-bold">Modération des commentaires</h1>
        <div className="flex flex-wrap gap-2 text-xs">
          {[
            { id: 'tous', label: 'Tous' },
            { id: 'en_attente', label: 'En attente' },
            { id: 'signale', label: 'Signalés' },
            { id: 'approuve', label: 'Approuvés' },
            { id: 'rejete', label: 'Rejetés' },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id as typeof filter)}
              className={`px-3 py-1.5 border ${
                filter === f.id ? 'bg-[#102A43] text-white border-[#102A43]' : 'border-[#D6CEBE] dark:border-[#2C333F]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] divide-y divide-[#E2DDD3] dark:divide-[#262C36]">
          {visible.length === 0 ? (
            <p className="p-4 text-xs text-[#57534E]">Aucun commentaire dans cette file.</p>
          ) : (
            visible.map((c) => {
              const art = articles.find((a) => a.id === c.articleId);
              return (
                <div key={c.id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs">
                  <div className="space-y-1 max-w-2xl">
                    <div className="flex items-center gap-2">
                      <span className="font-bold">{c.authorName}</span>
                      <span className="text-[#57534E]">· {formatFrenchDate(c.createdAt, true)}</span>
                      <span className="uppercase tracking-wider font-semibold text-[#B91C1C]">
                        · {c.status}
                      </span>
                    </div>
                    <p className="text-sm">{c.content}</p>
                    {art && <p className="text-[#57534E]">Sur : {art.title}</p>}
                  </div>

                  <div className="flex flex-wrap gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void moderateComment(c.id, 'approuve')}
                      className="px-3 py-1.5 bg-[#14532D] text-white font-semibold"
                    >
                      Approuver
                    </button>
                    <button
                      type="button"
                      onClick={() => void moderateComment(c.id, 'rejete')}
                      className="px-3 py-1.5 border border-[#D6CEBE] dark:border-[#2C333F]"
                    >
                      Rejeter
                    </button>
                    <button
                      type="button"
                      onClick={() => void moderateComment(c.id, 'rejete', true)}
                      className="px-3 py-1.5 bg-[#B91C1C] text-white"
                    >
                      Bloquer l’utilisateur
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      <section className="space-y-4 pt-6 border-t border-[#E2DDD3] dark:border-[#262C36]">
        <h2 className="font-editorial text-2xl font-bold">Courriers des lecteurs (non anonymes)</h2>
        <div className="bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] divide-y divide-[#E2DDD3] dark:divide-[#262C36] text-xs">
          {cmsContactMessages.length === 0 ? (
            <p className="p-4 text-[#57534E]">Aucun message lecteur reçu.</p>
          ) : (
            cmsContactMessages.map((msg) => (
              <div key={msg.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm">{msg.subject}</span>
                    <span className="text-[#102A43] dark:text-sky-300">
                      {msg.senderName} ({msg.senderEmail})
                    </span>
                  </div>
                  <p className="text-[#57534E] dark:text-[#D1D5DB]">{msg.message}</p>
                  <p className="text-[11px] text-[#57534E]">
                    Reçu le {formatFrenchDate(msg.createdAt, true)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void markContactMessageReviewed(msg.id, !msg.reviewed)}
                  className={`px-3 py-1.5 font-semibold shrink-0 ${
                    msg.reviewed
                      ? 'border border-[#D6CEBE] dark:border-[#2C333F]'
                      : 'bg-[#102A43] text-white'
                  }`}
                >
                  {msg.reviewed ? 'Traité ✓' : 'Marquer comme traité'}
                </button>
              </div>
            ))
          )}
        </div>
      </section>

      {permissions.canPublish && (
        <section className="space-y-4 pt-6 border-t border-[#E2DDD3] dark:border-[#262C36]">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#102A43] dark:text-sky-300" />
            <h2 className="font-editorial text-2xl font-bold">Tuyaux confidentiels reçus</h2>
          </div>
          <p className="text-xs text-[#57534E]">
            Boîte sécurisée : aucune adresse IP ni métadonnée de connexion n’est enregistrée en base.
          </p>
          <div className="bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] divide-y divide-[#E2DDD3] dark:divide-[#262C36] text-xs">
            {cmsTips.length === 0 ? (
              <p className="p-4 text-[#57534E]">Aucun signalement anonyme en attente.</p>
            ) : (
              cmsTips.map((tip) => (
                <div key={tip.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1 max-w-2xl">
                    <p className="font-bold text-sm">{tip.subject}</p>
                    <p className="text-[#57534E] dark:text-[#D1D5DB]">{tip.message}</p>
                    <p className="text-[11px] text-[#57534E]">Reçu le {tip.submittedDate}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void markTipReviewed(tip.id, !tip.reviewed)}
                    className={`px-3 py-1.5 font-semibold shrink-0 ${
                      tip.reviewed ? 'border border-[#D6CEBE] dark:border-[#2C333F]' : 'bg-[#102A43] text-white'
                    }`}
                  >
                    {tip.reviewed ? 'Traité ✓' : 'Marquer comme traité'}
                  </button>
                </div>
              ))
            )}
          </div>
        </section>
      )}
    </div>
  );
};

/* 10. NEWSLETTERS */
export const CmsNewsletterModule: React.FC = () => {
  const { newsletterTopics, newsletterCampaigns, settings, language, createNewsletterCampaign } = useEditorial();
  const [subject, setSubject] = useState('');
  const [segment, setSegment] = useState(newsletterTopics[0]?.name || settings.magazineName);

  useEffect(() => {
    if (!segment && newsletterTopics[0]?.name) {
      setSegment(newsletterTopics[0].name);
    }
  }, [newsletterTopics, segment]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim()) return;
    void createNewsletterCampaign({
      subject: subject.trim(),
      segment,
      template: 'matinale',
      status: 'envoyee',
    });
    setSubject('');
  };

  return (
    <div className="space-y-6">
      <h1 className="font-editorial text-3xl font-bold">Gestion des newsletters</h1>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {newsletterTopics.map((t) => (
          <div key={t.id} className="p-4 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] text-xs">
            <p className="font-editorial text-base font-bold">{t.name}</p>
            <p className="text-2xl font-bold tabular-nums mt-1">{formatNumberFr(t.subscriberCount, language)}</p>
            <p className="text-[#57534E]">{t.frequency}</p>
          </div>
        ))}
      </div>

      <form onSubmit={handleCreate} className="p-5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] space-y-3 text-xs">
        <h2 className="font-editorial text-xl font-bold">Nouvelle campagne (Celery / SMTP)</h2>
        <div className="flex flex-wrap gap-3">
          <input
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Objet du courriel..."
            className="flex-1 min-w-[240px] px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
          />
          <select
            value={segment}
            onChange={(e) => setSegment(e.target.value)}
            className="px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
          >
            {newsletterTopics.map((t) => (
              <option key={t.id} value={t.name}>{t.name}</option>
            ))}
          </select>
          <button type="submit" className="px-4 py-2 bg-[#102A43] text-white font-semibold">
            Envoyer la campagne
          </button>
        </div>
      </form>

      <div className="bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] divide-y divide-[#E2DDD3] dark:divide-[#262C36] text-xs">
        {newsletterCampaigns.map((c) => (
          <div key={c.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <p className="font-editorial text-base font-bold">{c.subject}</p>
              <p className="text-[#57534E]">{c.segment} · Statut : {c.status}</p>
            </div>
            <div className="tabular-nums font-medium">
              {formatNumberFr(c.recipients, language)} destinataires · Ouverture : {c.openRate} % · Clics : {c.clickRate} %
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

/* 11. UNE ET MISE EN AVANT + CHIFFRE DU JOUR */
export const CmsFrontPageModule: React.FC = () => {
  const { publishedArticles, reorderFrontPage, keyFigure, updateKeyFigure } = useEditorial();
  const [featuredId, setFeaturedId] = useState(
    () => publishedArticles.find((a) => a.isFeatured)?.id || publishedArticles[0]?.id || ''
  );
  const [subIds, setSubIds] = useState<string[]>(() =>
    publishedArticles
      .filter((a) => a.isSubFeatured)
      .slice(0, 3)
      .map((a) => a.id)
  );
  const [draggedId, setDraggedId] = useState<string | null>(null);

  const [kfLabel, setKfLabel] = useState(keyFigure.valueLabel);
  const [kfDesc, setKfDesc] = useState(keyFigure.description);
  const [kfSeries, setKfSeries] = useState<KeyFigurePoint[]>(keyFigure.series);

  useEffect(() => {
    setKfLabel(keyFigure.valueLabel);
    setKfDesc(keyFigure.description);
    setKfSeries(keyFigure.series);
  }, [keyFigure]);

  useEffect(() => {
    if (!featuredId && publishedArticles.length > 0) {
      const f = publishedArticles.find((a) => a.isFeatured)?.id || publishedArticles[0].id;
      setFeaturedId(f);
      setSubIds(
        publishedArticles
          .filter((a) => a.id !== f && a.isSubFeatured)
          .slice(0, 3)
          .map((a) => a.id)
      );
    }
  }, [featuredId, publishedArticles]);

  const moveSub = (idx: number, dir: -1 | 1) => {
    const next = [...subIds];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    setSubIds(next);
  };

  const handleSaveKeyFigure = (e: React.FormEvent) => {
    e.preventDefault();
    if (!kfLabel.trim() || !kfDesc.trim()) return;
    void updateKeyFigure({
      valueLabel: kfLabel.trim(),
      description: kfDesc.trim(),
      series: kfSeries.filter((p) => p.annee.trim() !== ''),
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl font-bold">Composition de la Une</h1>
          <p className="text-sm text-[#57534E]">
            Glissez un article ou utilisez les sélecteurs pour définir la Grande Une et les 3 sous-unes.
          </p>
        </div>
        <button
          type="button"
          onClick={() => featuredId && void reorderFrontPage(featuredId, subIds)}
          className="px-5 py-2 text-xs font-semibold bg-[#B91C1C] text-white"
        >
          Appliquer sur la page d’accueil
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 space-y-4">
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => draggedId && setFeaturedId(draggedId)}
            className="p-5 bg-white dark:bg-[#151921] border-2 border-dashed border-[#102A43]"
          >
            <span className="text-xs uppercase tracking-widest font-bold text-[#B91C1C]">
              Grande Une principale (déposer ici)
            </span>
            <p className="font-editorial text-xl font-bold mt-2">
              {publishedArticles.find((a) => a.id === featuredId)?.title || 'Sélectionnez un article'}
            </p>
          </div>

          <div className="p-5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] space-y-3">
            <span className="text-xs uppercase tracking-widest font-bold text-[#57534E]">
              Les 3 sous-unes
            </span>
            {subIds.map((sid, idx) => {
              const art = publishedArticles.find((a) => a.id === sid);
              return (
                <div
                  key={`${sid}-${idx}`}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (!draggedId) return;
                    const next = [...subIds];
                    next[idx] = draggedId;
                    setSubIds(next);
                  }}
                  className="p-3 bg-[#FAF8F4] dark:bg-[#0D1014] border border-[#D6CEBE] flex items-center justify-between gap-2 text-xs"
                >
                  <span className="font-semibold flex-1">
                    {idx + 1}. {art?.title}
                  </span>
                  <div className="flex gap-1">
                    <button type="button" onClick={() => moveSub(idx, -1)} aria-label="Monter" className="p-1 border border-[#D6CEBE]">
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" onClick={() => moveSub(idx, 1)} aria-label="Descendre" className="p-1 border border-[#D6CEBE]">
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-6 p-5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] max-h-[460px] overflow-y-auto space-y-2">
          <p className="text-xs uppercase tracking-widest font-semibold text-[#57534E] mb-2">
            Articles publiés (glisser vers la gauche ou cliquer)
          </p>
          {publishedArticles.slice(0, 15).map((art) => (
            <div
              key={art.id}
              draggable
              onDragStart={() => setDraggedId(art.id)}
              className="p-2.5 border border-[#E2DDD3] dark:border-[#262C36] flex items-center justify-between gap-2 text-xs cursor-grab"
            >
              <div className="flex items-center gap-2 min-w-0">
                <GripVertical className="w-3.5 h-3.5 text-[#57534E] shrink-0" />
                <span className="truncate font-medium">{art.title}</span>
              </div>
              <button
                type="button"
                onClick={() => setFeaturedId(art.id)}
                className="px-2 py-1 border border-[#D6CEBE] shrink-0 hover:bg-[#102A43] hover:text-white"
              >
                Mettre en Une
              </button>
            </div>
          ))}
        </div>
      </div>

      <form
        onSubmit={handleSaveKeyFigure}
        className="p-5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] space-y-4 text-xs w-full"
      >
        <h2 className="font-editorial text-xl font-bold">Chiffre du jour (page d’accueil)</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            required
            value={kfLabel}
            onChange={(e) => setKfLabel(e.target.value)}
            placeholder="Valeur (ex. 198 GW)"
            className="px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent font-bold"
          />
          <input
            type="text"
            required
            value={kfDesc}
            onChange={(e) => setKfDesc(e.target.value)}
            placeholder="Légende explicative"
            className="sm:col-span-2 px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
          />
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-[#57534E]">Série graphique (année / valeur)</span>
            <button
              type="button"
              onClick={() => setKfSeries((s) => [...s, { annee: '2036', valeur: 0 }])}
              className="px-2.5 py-1 border border-[#D6CEBE] dark:border-[#2C333F]"
            >
              + Ajouter un point
            </button>
          </div>
          {kfSeries.map((pt, i) => (
            <div key={i} className="flex items-center gap-2">
              <input
                type="text"
                value={pt.annee}
                onChange={(e) =>
                  setKfSeries((s) =>
                    s.map((row, idx) => (idx === i ? { ...row, annee: e.target.value } : row))
                  )
                }
                placeholder="Libellé"
                className="w-28 px-2.5 py-1.5 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
              />
              <input
                type="number"
                step="any"
                value={pt.valeur}
                onChange={(e) =>
                  setKfSeries((s) =>
                    s.map((row, idx) =>
                      idx === i ? { ...row, valeur: Number(e.target.value) } : row
                    )
                  )
                }
                placeholder="Valeur"
                className="w-28 px-2.5 py-1.5 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent tabular-nums"
              />
              <button
                type="button"
                onClick={() => setKfSeries((s) => s.filter((_, idx) => idx !== i))}
                className="text-[#B91C1C] underline"
              >
                Retirer
              </button>
            </div>
          ))}
        </div>
        <button type="submit" className="px-4 py-2 bg-[#102A43] text-white font-semibold">
          Mettre à jour le chiffre du jour
        </button>
      </form>
    </div>
  );
};

/* 12. DERNIÈRE MINUTE & LIVE BLOG */
export const CmsLiveModule: React.FC = () => {
  const { liveBlogs, permissions, addLiveUpdate } = useEditorial();
  const [blogId, setBlogId] = useState(liveBlogs[0]?.id || '');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [isKey, setIsKey] = useState(false);
  const [showQuickLive, setShowQuickLive] = useState(false);

  useEffect(() => {
    if (!blogId && liveBlogs[0]?.id) {
      setBlogId(liveBlogs[0].id);
    }
  }, [blogId, liveBlogs]);

  const handlePost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!blogId || !title.trim() || !content.trim()) return;
    void addLiveUpdate(blogId, title.trim(), content.trim(), isKey);
    setTitle('');
    setContent('');
    setIsKey(false);
  };

  return (
    <div className="space-y-6">
      <h1 className="font-editorial text-3xl font-bold">Dernière minute & Live blog</h1>
      <form onSubmit={handlePost} className="p-5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] space-y-3 text-xs w-full">
        <div className="flex items-center gap-1.5">
          <select
            value={blogId}
            onChange={(e) => setBlogId(e.target.value)}
            className="flex-1 p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
          >
            {liveBlogs.length === 0 && <option value="">— Aucun fil en direct —</option>}
            {liveBlogs.map((lb) => (
              <option key={lb.id} value={lb.id}>{lb.title}</option>
            ))}
          </select>
          {permissions.canPublish && (
            <button
              type="button"
              onClick={() => setShowQuickLive(true)}
              title="Créer un nouveau fil en direct"
              aria-label="Créer un nouveau fil en direct"
              className="p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-[#FAF8F4] dark:bg-[#0D1014] hover:border-[#102A43] text-[#102A43] dark:text-sky-300 shrink-0"
            >
              <Plus className="w-4 h-4" />
            </button>
          )}
        </div>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Titre du flash en direct..."
          className="w-full p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent text-sm"
        />
        <textarea
          rows={3}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Dépêche horodatée..."
          className="w-full p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent text-sm"
        />
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={isKey} onChange={(e) => setIsKey(e.target.checked)} />
          <span>Marquer comme fait marquant</span>
        </label>
        <button type="submit" className="px-4 py-2 bg-[#B91C1C] text-white font-semibold">
          Publier immédiatement
        </button>
      </form>

      <QuickCreateLiveBlogModal
        open={showQuickLive}
        onClose={() => setShowQuickLive(false)}
        onCreated={(created) => setBlogId(created.id)}
      />
    </div>
  );
};

/* 13. VIDÉOS, PODCASTS, GALERIES, SONDAGES & DOSSIERS */
export const CmsMultimediaModule: React.FC = () => {
  const {
    categories,
    settings,
    authUser,
    permissions,
    videos,
    podcasts,
    galleries,
    dossiers,
    polls,
    createPoll,
    createVideo,
    createPodcast,
  } = useEditorial();
  const [question, setQuestion] = useState('');
  const [opt1, setOpt1] = useState('');
  const [opt2, setOpt2] = useState('');
  const [cat, setCat] = useState<CategorySlug>(categories[0]?.slug || '');
  const [catModalTarget, setCatModalTarget] = useState<'video' | 'poll' | null>(null);

  const [vidTitle, setVidTitle] = useState('');
  const [vidCat, setVidCat] = useState<CategorySlug>(categories[0]?.slug || '');
  const [vidDuration, setVidDuration] = useState('04:30');
  const [vidAuthor, setVidAuthor] = useState(authUser?.fullName || 'Rédaction');
  const [vidThumb, setVidThumb] = useState('');
  const [vidUrl, setVidUrl] = useState('');
  const [vidSummary, setVidSummary] = useState('');

  const [podTitle, setPodTitle] = useState('');
  const [podSeries, setPodSeries] = useState(`La Matinale — ${settings.magazineName}`);
  const [podEp, setPodEp] = useState(1);
  const [podDurationLabel, setPodDurationLabel] = useState('12 min');
  const [podDurationSec, setPodDurationSec] = useState(720);
  const [podHost, setPodHost] = useState(authUser?.fullName || 'Rédaction');
  const [podCover, setPodCover] = useState('');
  const [podAudioUrl, setPodAudioUrl] = useState('');
  const [podSummary, setPodSummary] = useState('');

  useEffect(() => {
    if (categories.length > 0) {
      if (!cat) setCat(categories[0].slug);
      if (!vidCat) setVidCat(categories[0].slug);
    }
  }, [categories, cat, vidCat]);

  const handleCreatePoll = (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim() || !opt1.trim() || !opt2.trim() || !cat) return;
    void createPoll(question.trim(), cat, [opt1.trim(), opt2.trim()]);
    setQuestion('');
    setOpt1('');
    setOpt2('');
  };

  const handleCreateVideo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vidTitle.trim() || !vidThumb.trim() || !vidCat) return;
    void createVideo({
      title: vidTitle.trim(),
      category: vidCat,
      duration: vidDuration.trim() || '04:30',
      thumbnail: vidThumb.trim(),
      videoUrl: vidUrl.trim(),
      summary: vidSummary.trim() || vidTitle.trim(),
      authorName: vidAuthor.trim() || 'Rédaction',
    });
    setVidTitle('');
    setVidThumb('');
    setVidUrl('');
    setVidSummary('');
  };

  const handleCreatePodcast = (e: React.FormEvent) => {
    e.preventDefault();
    if (!podTitle.trim() || !podCover.trim()) return;
    void createPodcast({
      title: podTitle.trim(),
      series: podSeries.trim() || settings.magazineName,
      episodeNumber: Math.max(1, Number(podEp) || 1),
      durationSeconds: Math.max(30, Number(podDurationSec) || 600),
      durationLabel: podDurationLabel.trim() || '10 min',
      coverImage: podCover.trim(),
      audioUrl: podAudioUrl.trim(),
      hostName: podHost.trim() || 'Rédaction',
      summary: podSummary.trim() || podTitle.trim(),
    });
    setPodTitle('');
    setPodCover('');
    setPodAudioUrl('');
    setPodSummary('');
  };

  return (
    <div className="space-y-8">
      <h1 className="font-editorial text-3xl font-bold">Vidéos, Podcasts, Galeries, Sondages & Dossiers</h1>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 text-xs">
        <div className="p-4 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36]">
          <span className="text-[#57534E]">Vidéos</span>
          <p className="font-editorial text-2xl font-bold mt-1 tabular-nums">{videos.length}</p>
        </div>
        <div className="p-4 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36]">
          <span className="text-[#57534E]">Podcasts</span>
          <p className="font-editorial text-2xl font-bold mt-1 tabular-nums">{podcasts.length}</p>
        </div>
        <div className="p-4 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36]">
          <span className="text-[#57534E]">Galeries</span>
          <p className="font-editorial text-2xl font-bold mt-1 tabular-nums">{galleries.length}</p>
        </div>
        <div className="p-4 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36]">
          <span className="text-[#57534E]">Dossiers</span>
          <p className="font-editorial text-2xl font-bold mt-1 tabular-nums">{dossiers.length}</p>
        </div>
        <div className="p-4 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36]">
          <span className="text-[#57534E]">Sondages</span>
          <p className="font-editorial text-2xl font-bold mt-1 tabular-nums">{polls.length}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={handleCreateVideo} className="p-5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] space-y-3 text-xs">
          <h2 className="font-editorial text-xl font-bold">Publier une vidéo</h2>
          <input
            type="text"
            required
            value={vidTitle}
            onChange={(e) => setVidTitle(e.target.value)}
            placeholder="Titre du reportage vidéo"
            className="w-full p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="flex items-center gap-1.5">
              <select
                value={vidCat}
                onChange={(e) => setVidCat(e.target.value as CategorySlug)}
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
                  onClick={() => setCatModalTarget('video')}
                  title="Créer une nouvelle rubrique"
                  aria-label="Créer une nouvelle rubrique"
                  className="p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-[#FAF8F4] dark:bg-[#0D1014] hover:border-[#102A43] text-[#102A43] dark:text-sky-300 shrink-0"
                >
                  <Plus className="w-4 h-4" />
                </button>
              )}
            </div>
            <input
              type="text"
              value={vidDuration}
              onChange={(e) => setVidDuration(e.target.value)}
              placeholder="Durée (ex. 04:30)"
              className="p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
            />
          </div>
          <input
            type="text"
            required
            value={vidThumb}
            onChange={(e) => setVidThumb(e.target.value)}
            placeholder="URL miniature (https://... ou /media/...)"
            className="w-full p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
          />
          <input
            type="text"
            value={vidUrl}
            onChange={(e) => setVidUrl(e.target.value)}
            placeholder="URL fichier vidéo MP4/WebM (optionnel)"
            className="w-full p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
          />
          <input
            type="text"
            value={vidAuthor}
            onChange={(e) => setVidAuthor(e.target.value)}
            placeholder="Réalisateur / Journaliste"
            className="w-full p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
          />
          <textarea
            rows={2}
            value={vidSummary}
            onChange={(e) => setVidSummary(e.target.value)}
            placeholder="Résumé court"
            className="w-full p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
          />
          <button type="submit" className="px-4 py-2 bg-[#102A43] text-white font-semibold">
            Ajouter la vidéo
          </button>
        </form>

        <form onSubmit={handleCreatePodcast} className="p-5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] space-y-3 text-xs">
          <h2 className="font-editorial text-xl font-bold">Publier un épisode de podcast</h2>
          <input
            type="text"
            required
            value={podTitle}
            onChange={(e) => setPodTitle(e.target.value)}
            placeholder="Titre de l’épisode"
            className="w-full p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
          />
          <div className="grid grid-cols-3 gap-2">
            <input
              type="text"
              value={podSeries}
              onChange={(e) => setPodSeries(e.target.value)}
              placeholder="Série"
              className="col-span-2 p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
            />
            <input
              type="number"
              min={1}
              value={podEp}
              onChange={(e) => setPodEp(Number(e.target.value))}
              placeholder="N° ép."
              className="p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={podDurationLabel}
              onChange={(e) => setPodDurationLabel(e.target.value)}
              placeholder="Libellé durée (ex. 12 min)"
              className="p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
            />
            <input
              type="number"
              min={30}
              value={podDurationSec}
              onChange={(e) => setPodDurationSec(Number(e.target.value))}
              placeholder="Durée (sec)"
              className="p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
            />
          </div>
          <input
            type="text"
            required
            value={podCover}
            onChange={(e) => setPodCover(e.target.value)}
            placeholder="URL pochette (https://... ou /media/...)"
            className="w-full p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
          />
          <input
            type="text"
            value={podAudioUrl}
            onChange={(e) => setPodAudioUrl(e.target.value)}
            placeholder="URL audio MP3/OGG (optionnel)"
            className="w-full p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
          />
          <input
            type="text"
            value={podHost}
            onChange={(e) => setPodHost(e.target.value)}
            placeholder="Présentateur / Journaliste"
            className="w-full p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
          />
          <textarea
            rows={2}
            value={podSummary}
            onChange={(e) => setPodSummary(e.target.value)}
            placeholder="Résumé de l’épisode"
            className="w-full p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
          />
          <button type="submit" className="px-4 py-2 bg-[#102A43] text-white font-semibold">
            Ajouter le podcast
          </button>
        </form>
      </div>

      <form onSubmit={handleCreatePoll} className="p-5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] space-y-3 text-xs w-full">
        <h2 className="font-editorial text-xl font-bold flex items-center gap-2">
          <Plus className="w-4 h-4" />
          <span>Publier un nouveau sondage en Une</span>
        </h2>
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Question du sondage..."
          className="w-full p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input
            type="text"
            value={opt1}
            onChange={(e) => setOpt1(e.target.value)}
            placeholder="Réponse A"
            className="p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
          />
          <input
            type="text"
            value={opt2}
            onChange={(e) => setOpt2(e.target.value)}
            placeholder="Réponse B"
            className="p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            <select
              value={cat}
              onChange={(e) => setCat(e.target.value as CategorySlug)}
              className="p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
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
                onClick={() => setCatModalTarget('poll')}
                title="Créer une nouvelle rubrique"
                aria-label="Créer une nouvelle rubrique"
                className="p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-[#FAF8F4] dark:bg-[#0D1014] hover:border-[#102A43] text-[#102A43] dark:text-sky-300 shrink-0"
              >
                <Plus className="w-4 h-4" />
              </button>
            )}
          </div>
          <button type="submit" className="px-4 py-2 bg-[#102A43] text-white font-semibold">
            Activer le sondage
          </button>
        </div>
      </form>

      <QuickCreateCategoryModal
        open={catModalTarget !== null}
        onClose={() => setCatModalTarget(null)}
        onCreated={(created) => {
          if (catModalTarget === 'video') setVidCat(created.slug);
          else if (catModalTarget === 'poll') setCat(created.slug);
        }}
      />
    </div>
  );
};

/* Modules CMS 6 à 13 : Médiathèque (upload multipart), Rubriques, Auteurs, Commentaires + Tuyaux anonymes, Newsletters, Une, Direct & Multimédia */
import React, { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, GripVertical, Lock, Plus, Upload } from 'lucide-react';
import { EditorialImage } from '../../components/common/EditorialImage';
import { useEditorial } from '../../context/EditorialContext';
import { CategorySlug, KeyFigurePoint, MediaAsset } from '../../types/editorial';
import { formatFrenchDate, formatNumberFr } from '../../utils/formatters';

/* 6. MÉDIATHÈQUE (Téléversement multipart ou URL externe) */
export const CmsMediaModule: React.FC = () => {
  const { media, uploadMediaAsset, updateMediaAsset, pushToast } = useEditorial();
  const [filter, setFilter] = useState<'tous' | MediaAsset['type']>('tous');
  const [q, setQ] = useState('');
  const [title, setTitle] = useState('');
  const [assetType, setAssetType] = useState<MediaAsset['type']>('image');
  const [credit, setCredit] = useState('Rédaction / Le Méridien');
  const [externalUrl, setExternalUrl] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const visible = media.filter(
    (m) =>
      (filter === 'tous' || m.type === filter) &&
      (!q.trim() || m.title.toLowerCase().includes(q.toLowerCase()))
  );

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      pushToast('Veuillez indiquer un titre pour le média.', 'warning');
      return;
    }
    if (!selectedFile && !externalUrl.trim()) {
      pushToast('Sélectionnez un fichier ou renseignez une URL média.', 'warning');
      return;
    }
    setUploading(true);
    try {
      await uploadMediaAsset({
        title: title.trim(),
        assetType,
        caption: title.trim(),
        credit,
        cropFocus: 'center',
        file: selectedFile || undefined,
        externalUrl: selectedFile ? undefined : externalUrl.trim(),
      });
      setTitle('');
      setExternalUrl('');
      setSelectedFile(null);
      if (fileRef.current) fileRef.current.value = '';
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="font-editorial text-3xl font-bold">Bibliothèque de médias</h1>

      <form
        onSubmit={handleAdd}
        className="p-4 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] space-y-3 text-xs"
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Titre / légende du média..."
            className="px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
          />
          <select
            value={assetType}
            onChange={(e) => setAssetType(e.target.value as MediaAsset['type'])}
            className="px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
          >
            <option value="image">Image</option>
            <option value="video">Vidéo</option>
            <option value="audio">Audio</option>
            <option value="document">Document PDF</option>
          </select>
          <input
            type="text"
            value={credit}
            onChange={(e) => setCredit(e.target.value)}
            placeholder="Crédit"
            className="px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-center">
          <label className="flex items-center gap-2 px-3 py-2 border border-dashed border-[#D6CEBE] dark:border-[#2C333F] cursor-pointer">
            <Upload className="w-4 h-4 shrink-0" />
            <span className="truncate">
              {selectedFile ? selectedFile.name : 'Téléverser un fichier (PNG, JPG, WEBP, PDF, MP3/MP4)...'}
            </span>
            <input
              ref={fileRef}
              type="file"
              accept="image/*,audio/*,video/*,application/pdf"
              onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
              className="sr-only"
            />
          </label>
          <input
            type="url"
            value={externalUrl}
            onChange={(e) => setExternalUrl(e.target.value)}
            disabled={Boolean(selectedFile)}
            placeholder="...ou URL média externe (https://...)"
            className="px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent disabled:opacity-50"
          />
        </div>

        <button
          type="submit"
          disabled={uploading}
          className="px-4 py-2 bg-[#102A43] text-white font-semibold disabled:opacity-60"
        >
          {uploading ? 'Téléversement...' : 'Enregistrer le média'}
        </button>
      </form>

      <div className="flex flex-wrap gap-3 text-xs">
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Rechercher un fichier..."
          className="px-3 py-2 bg-white dark:bg-[#151921] border border-[#D6CEBE] dark:border-[#2C333F]"
        />
        {(['tous', 'image', 'audio', 'video', 'document'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setFilter(t)}
            className={`px-3 py-1.5 border capitalize ${
              filter === t ? 'bg-[#102A43] text-white border-[#102A43]' : 'border-[#D6CEBE] dark:border-[#2C333F]'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {visible.map((m) => (
          <div key={m.id} className="p-4 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] space-y-2 text-xs">
            {m.type === 'image' && m.url && (
              <EditorialImage src={m.url} alt={m.title} aspectClass="aspect-[4/3]" />
            )}
            <p className="font-editorial font-bold text-base">{m.title}</p>
            <p className="text-[#57534E]">{m.caption}</p>
            <p className="text-[#57534E]">Crédit : {m.credit}</p>
            <div className="flex items-center justify-between pt-2 border-t border-[#E2DDD3] dark:border-[#262C36]">
              <span>Recadrage : {m.cropFocus || 'center'}</span>
              <button
                type="button"
                onClick={() =>
                  void updateMediaAsset({
                    ...m,
                    cropFocus: m.cropFocus === 'center' ? 'top' : 'center',
                  })
                }
                className="underline"
              >
                Basculer focus
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

/* 7. RUBRIQUES & MOTS-CLÉS */
export const CmsTaxonomyModule: React.FC = () => {
  const { categories, articles, addCategorySubtopic } = useEditorial();
  const [subInputs, setSubInputs] = useState<Record<string, string>>({});

  const allTags = Array.from(new Set(articles.flatMap((a) => a.tags)));

  return (
    <div className="space-y-6">
      <h1 className="font-editorial text-3xl font-bold">Rubriques et mots-clés</h1>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {categories.map((cat) => (
          <div key={cat.slug} className="p-5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h2 className="font-editorial text-xl font-bold">{cat.name}</h2>
              <span className="tabular-nums text-[#57534E]">
                {articles.filter((a) => a.category === cat.slug).length} articles
              </span>
            </div>
            <p className="text-[#57534E]">{cat.description}</p>
            <p className="font-medium">Sous-rubriques : {cat.subtopics.join(' · ')}</p>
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
          </div>
        ))}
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
  const { journalists, addJournalist } = useEditorial();
  const [name, setName] = useState('');
  const [role, setRole] = useState('Journaliste');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const parts = name.trim().split(/\s+/);
    const initials = parts.map((p) => p[0]?.toUpperCase()).slice(0, 2).join('');
    void addJournalist({
      id: `j-${Date.now()}`,
      name: name.trim(),
      role,
      bio: 'Membre de la rédaction du Méridien.',
      initials: initials || 'LM',
      avatarBg: '#102A43',
      beat: 'politique',
      email: `${parts[0]?.toLowerCase() || 'redaction'}@lemeridien.fr`,
      location: 'Paris',
      articleCount: 0,
    });
    setName('');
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
        <button type="submit" className="px-4 py-2 bg-[#102A43] text-white font-semibold">
          Ajouter un journaliste
        </button>
      </form>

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
              <p className="text-[#57534E] mt-1">{j.location} · {j.email}</p>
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
  const { newsletterTopics, newsletterCampaigns, createNewsletterCampaign } = useEditorial();
  const [subject, setSubject] = useState('');
  const [segment, setSegment] = useState(newsletterTopics[0]?.name || 'La Matinale du Méridien');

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
            <p className="text-2xl font-bold tabular-nums mt-1">{formatNumberFr(t.subscriberCount)}</p>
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
              {formatNumberFr(c.recipients)} destinataires · Ouverture : {c.openRate} % · Clics : {c.clickRate} %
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
        className="p-5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] space-y-4 text-xs max-w-2xl"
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
  const { liveBlogs, addLiveUpdate } = useEditorial();
  const [blogId, setBlogId] = useState(liveBlogs[0]?.id || '');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [isKey, setIsKey] = useState(false);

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
      <form onSubmit={handlePost} className="p-5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] space-y-3 text-xs max-w-2xl">
        <select
          value={blogId}
          onChange={(e) => setBlogId(e.target.value)}
          className="w-full p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
        >
          {liveBlogs.map((lb) => (
            <option key={lb.id} value={lb.id}>{lb.title}</option>
          ))}
        </select>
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
    </div>
  );
};

/* 13. VIDÉOS, PODCASTS, GALERIES, SONDAGES & DOSSIERS */
export const CmsMultimediaModule: React.FC = () => {
  const {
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
  const [cat, setCat] = useState<CategorySlug>('politique');

  const [vidTitle, setVidTitle] = useState('');
  const [vidCat, setVidCat] = useState<CategorySlug>('politique');
  const [vidDuration, setVidDuration] = useState('04:30');
  const [vidAuthor, setVidAuthor] = useState('Rédaction');
  const [vidThumb, setVidThumb] = useState('');
  const [vidUrl, setVidUrl] = useState('');
  const [vidSummary, setVidSummary] = useState('');

  const [podTitle, setPodTitle] = useState('');
  const [podSeries, setPodSeries] = useState('La Matinale du Méridien');
  const [podEp, setPodEp] = useState(1);
  const [podDurationLabel, setPodDurationLabel] = useState('12 min');
  const [podDurationSec, setPodDurationSec] = useState(720);
  const [podHost, setPodHost] = useState('Camille Desrosiers');
  const [podCover, setPodCover] = useState('');
  const [podAudioUrl, setPodAudioUrl] = useState('');
  const [podSummary, setPodSummary] = useState('');

  const handleCreatePoll = (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim() || !opt1.trim() || !opt2.trim()) return;
    void createPoll(question.trim(), cat, [opt1.trim(), opt2.trim()]);
    setQuestion('');
    setOpt1('');
    setOpt2('');
  };

  const handleCreateVideo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vidTitle.trim() || !vidThumb.trim()) return;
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
      series: podSeries.trim() || 'La Matinale du Méridien',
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
          <div className="grid grid-cols-2 gap-2">
            <select
              value={vidCat}
              onChange={(e) => setVidCat(e.target.value as CategorySlug)}
              className="p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
            >
              <option value="politique">Politique</option>
              <option value="economie">Économie</option>
              <option value="monde">Monde</option>
              <option value="societe">Société</option>
              <option value="culture">Culture</option>
              <option value="sciences">Sciences</option>
              <option value="sport">Sport</option>
              <option value="planete">Planète</option>
            </select>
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

      <form onSubmit={handleCreatePoll} className="p-5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] space-y-3 text-xs max-w-xl">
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
        <select
          value={cat}
          onChange={(e) => setCat(e.target.value as CategorySlug)}
          className="p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
        >
          <option value="politique">Politique</option>
          <option value="economie">Économie</option>
          <option value="societe">Société</option>
          <option value="planete">Planète</option>
        </select>
        <button type="submit" className="ml-2 px-4 py-2 bg-[#102A43] text-white font-semibold">
          Activer le sondage
        </button>
      </form>
    </div>
  );
};

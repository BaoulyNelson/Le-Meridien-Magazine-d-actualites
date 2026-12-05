/* Modales légères de création rapide d'entités liées (clés étrangères) sans quitter l'éditeur en cours */
import React, { useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { useEditorial } from '../../context/EditorialContext';
import { CategoryInfo, CategorySlug, Journalist, LiveBlog } from '../../types/editorial';
import { slugifyFrench } from '../../utils/formatters';

interface BaseModalProps {
  open: boolean;
  onClose: () => void;
}

export const QuickCreateCategoryModal: React.FC<
  BaseModalProps & { onCreated: (category: CategoryInfo) => void }
> = ({ open, onClose, onCreated }) => {
  const { createCategory, settings, pushToast } = useEditorial();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [accentColor, setAccentColor] = useState(settings.primaryColor || '#102A43');
  const [subtopicsRaw, setSubtopicsRaw] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, saving, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (name.trim().length < 2) {
      pushToast('Le nom de la rubrique doit contenir au moins 2 caractères.', 'warning');
      return;
    }
    setSaving(true);
    try {
      const subtopics = subtopicsRaw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const created = await createCategory({
        name: name.trim(),
        description:
          description.trim() || `Actualités, analyses et dossiers sur ${name.trim()}.`,
        accentColor,
        subtopics,
      });
      if (created) {
        setName('');
        setDescription('');
        setSubtopicsRaw('');
        onCreated(created);
        onClose();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-cat-title"
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] shadow-2xl p-6 space-y-4 text-xs"
      >
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E2DDD3] dark:border-[#262C36]">
          <h3 id="quick-cat-title" className="font-editorial text-xl font-bold flex items-center gap-2">
            <Plus className="w-4 h-4 text-[#B91C1C]" />
            <span>Nouvelle rubrique</span>
          </h3>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Fermer"
            className="p-1 text-[#57534E] hover:text-[#141413] dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <label className="block">
          <span className="text-[#57534E] dark:text-[#9CA3AF] block mb-1 font-medium">
            Nom de la rubrique *
          </span>
          <input
            type="text"
            required
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex. Technologie, Afrique, Justice..."
            className="w-full p-2.5 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent text-sm"
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <label className="sm:col-span-2 block">
            <span className="text-[#57534E] dark:text-[#9CA3AF] block mb-1 font-medium">
              Sous-rubriques (optionnel, séparées par virgule)
            </span>
            <input
              type="text"
              value={subtopicsRaw}
              onChange={(e) => setSubtopicsRaw(e.target.value)}
              placeholder="Ex. Analyse, Enquête"
              className="w-full p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
            />
          </label>
          <label className="block">
            <span className="text-[#57534E] dark:text-[#9CA3AF] block mb-1 font-medium">Couleur</span>
            <input
              type="color"
              value={accentColor}
              onChange={(e) => setAccentColor(e.target.value)}
              className="w-full h-[34px] p-0.5 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent cursor-pointer"
            />
          </label>
        </div>

        <label className="block">
          <span className="text-[#57534E] dark:text-[#9CA3AF] block mb-1 font-medium">
            Description (optionnelle)
          </span>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Ligne éditoriale courte de la rubrique..."
            className="w-full p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
          />
        </label>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E2DDD3] dark:border-[#262C36]">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="px-4 py-2 border border-[#D6CEBE] dark:border-[#2C333F]"
          >
            Annuler
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 bg-[#102A43] text-white font-semibold hover:bg-[#163A5F] disabled:opacity-60"
          >
            {saving ? 'Création...' : 'Créer et sélectionner'}
          </button>
        </div>
      </form>
    </div>
  );
};

export const QuickCreateSubtopicModal: React.FC<
  BaseModalProps & {
    categorySlug: CategorySlug;
    categoryName?: string;
    onCreated: (subtopicName: string) => void;
  }
> = ({ open, categorySlug, categoryName, onClose, onCreated }) => {
  const { addCategorySubtopic, pushToast } = useEditorial();
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, saving, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const clean = name.trim();
    if (!clean) {
      pushToast('Saisissez le nom de la sous-rubrique.', 'warning');
      return;
    }
    setSaving(true);
    try {
      await addCategorySubtopic(categorySlug, clean);
      setName('');
      onCreated(clean);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-subtopic-title"
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] shadow-2xl p-6 space-y-4 text-xs"
      >
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E2DDD3] dark:border-[#262C36]">
          <h3 id="quick-subtopic-title" className="font-editorial text-xl font-bold flex items-center gap-2">
            <Plus className="w-4 h-4 text-[#B91C1C]" />
            <span>Nouvelle sous-rubrique</span>
          </h3>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Fermer"
            className="p-1 text-[#57534E]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-[#57534E] dark:text-[#9CA3AF]">
          Rubrique associée : <strong>{categoryName || categorySlug}</strong>
        </p>

        <label className="block">
          <span className="text-[#57534E] dark:text-[#9CA3AF] block mb-1 font-medium">
            Nom de la sous-rubrique *
          </span>
          <input
            type="text"
            required
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex. Institutions, Enquête, Cybersécurité..."
            className="w-full p-2.5 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent text-sm"
          />
        </label>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E2DDD3] dark:border-[#262C36]">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="px-4 py-2 border border-[#D6CEBE] dark:border-[#2C333F]"
          >
            Annuler
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 bg-[#102A43] text-white font-semibold hover:bg-[#163A5F] disabled:opacity-60"
          >
            {saving ? 'Ajout...' : 'Ajouter et sélectionner'}
          </button>
        </div>
      </form>
    </div>
  );
};

export const QuickCreateAuthorModal: React.FC<
  BaseModalProps & { defaultBeat?: CategorySlug; onCreated: (author: Journalist) => void }
> = ({ open, defaultBeat = '', onClose, onCreated }) => {
  const { categories, settings, addJournalist, pushToast } = useEditorial();
  const [name, setName] = useState('');
  const [role, setRole] = useState('Journaliste');
  const [beat, setBeat] = useState<CategorySlug>(defaultBeat || categories[0]?.slug || '');
  const [location, setLocation] = useState('');
  const [email, setEmail] = useState('');
  const [bio, setBio] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setBeat((prev) => prev || defaultBeat || categories[0]?.slug || '');
    }
  }, [open, defaultBeat, categories]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, saving, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (name.trim().length < 2) {
      pushToast('Veuillez saisir le nom complet de l’auteur.', 'warning');
      return;
    }
    setSaving(true);
    try {
      const parts = name.trim().split(/\s+/);
      const initials = parts
        .map((p) => p[0]?.toUpperCase())
        .slice(0, 2)
        .join('');
      const domainSlug = slugifyFrench(settings.magazineName) || 'publication';
      const localSlug = slugifyFrench(parts.join('.')) || 'redaction';
      const created = await addJournalist({
        id: `j-${Date.now()}`,
        name: name.trim(),
        role: role.trim() || 'Journaliste',
        bio: bio.trim() || `Membre de la rédaction — ${settings.magazineName}.`,
        initials: initials || 'RD',
        avatarBg: settings.primaryColor || '#102A43',
        beat: beat || '',
        email: email.trim() || `${localSlug}@${domainSlug}.org`,
        location: location.trim(),
        articleCount: 0,
      });
      if (created) {
        setName('');
        setLocation('');
        setEmail('');
        setBio('');
        onCreated(created);
        onClose();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-author-title"
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] shadow-2xl p-6 space-y-4 text-xs"
      >
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E2DDD3] dark:border-[#262C36]">
          <h3 id="quick-author-title" className="font-editorial text-xl font-bold flex items-center gap-2">
            <Plus className="w-4 h-4 text-[#B91C1C]" />
            <span>Nouvel auteur / journaliste</span>
          </h3>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Fermer"
            className="p-1 text-[#57534E]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block">
            <span className="text-[#57534E] dark:text-[#9CA3AF] block mb-1 font-medium">
              Prénom et nom *
            </span>
            <input
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex. Claire Deschamps"
              className="w-full p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent text-sm"
            />
          </label>
          <label className="block">
            <span className="text-[#57534E] dark:text-[#9CA3AF] block mb-1 font-medium">
              Fonction éditoriale
            </span>
            <input
              type="text"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="Ex. Grand reporter"
              className="w-full p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent text-sm"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block">
            <span className="text-[#57534E] dark:text-[#9CA3AF] block mb-1 font-medium">
              Rubrique principale
            </span>
            <select
              value={beat}
              onChange={(e) => setBeat(e.target.value)}
              className="w-full p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
            >
              <option value="">Aucune rubrique attitrée</option>
              {categories.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-[#57534E] dark:text-[#9CA3AF] block mb-1 font-medium">
              Ville / Bureau (optionnel)
            </span>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Ex. Port-au-Prince, Genève..."
              className="w-full p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
            />
          </label>
        </div>

        <label className="block">
          <span className="text-[#57534E] dark:text-[#9CA3AF] block mb-1 font-medium">
            Courriel (optionnel)
          </span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Généré automatiquement si vide"
            className="w-full p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
          />
        </label>

        <label className="block">
          <span className="text-[#57534E] dark:text-[#9CA3AF] block mb-1 font-medium">
            Biographie courte (optionnelle)
          </span>
          <textarea
            rows={2}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Présentation rapide de l’auteur..."
            className="w-full p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
          />
        </label>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E2DDD3] dark:border-[#262C36]">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="px-4 py-2 border border-[#D6CEBE] dark:border-[#2C333F]"
          >
            Annuler
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 bg-[#102A43] text-white font-semibold hover:bg-[#163A5F] disabled:opacity-60"
          >
            {saving ? 'Création...' : 'Créer et sélectionner'}
          </button>
        </div>
      </form>
    </div>
  );
};

export const QuickCreateLiveBlogModal: React.FC<
  BaseModalProps & { onCreated: (liveBlog: LiveBlog) => void }
> = ({ open, onClose, onCreated }) => {
  const { categories, createLiveBlog, pushToast } = useEditorial();
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [category, setCategory] = useState<CategorySlug>(categories[0]?.slug || '');
  const [showQuickCat, setShowQuickCat] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open && !category && categories.length > 0) {
      setCategory(categories[0].slug);
    }
  }, [open, category, categories]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving && !showQuickCat) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, saving, showQuickCat, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!title.trim() || !category) {
      pushToast('Veuillez saisir un titre et sélectionner une rubrique.', 'warning');
      return;
    }
    setSaving(true);
    try {
      const created = await createLiveBlog({
        title: title.trim(),
        summary: summary.trim() || title.trim(),
        category,
      });
      if (created) {
        setTitle('');
        setSummary('');
        onCreated(created);
        onClose();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-live-title"
        className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4"
        onClick={() => {
          if (!saving) onClose();
        }}
      >
        <form
          onSubmit={handleSubmit}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-md bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] shadow-2xl p-6 space-y-4 text-xs"
        >
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E2DDD3] dark:border-[#262C36]">
            <h3 id="quick-live-title" className="font-editorial text-xl font-bold flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#B91C1C]" />
              <span>Nouveau fil en direct</span>
            </h3>
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              aria-label="Fermer"
              className="p-1 text-[#57534E]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <label className="block">
            <span className="text-[#57534E] dark:text-[#9CA3AF] block mb-1 font-medium">
              Titre du direct *
            </span>
            <input
              type="text"
              required
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex. Sommet climatique — Suivi minute par minute"
              className="w-full p-2.5 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent text-sm"
            />
          </label>

          <div className="block">
            <span className="text-[#57534E] dark:text-[#9CA3AF] block mb-1 font-medium">
              Rubrique *
            </span>
            <div className="flex items-center gap-1.5">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as CategorySlug)}
                className="flex-1 p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
              >
                {categories.length === 0 && <option value="">— Aucune rubrique —</option>}
                {categories.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setShowQuickCat(true)}
                title="Créer une nouvelle rubrique"
                aria-label="Créer une nouvelle rubrique"
                className="p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-[#FAF8F4] dark:bg-[#0D1014] hover:border-[#102A43] text-[#102A43] dark:text-sky-300 shrink-0"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          <label className="block">
            <span className="text-[#57534E] dark:text-[#9CA3AF] block mb-1 font-medium">
              Présentation courte (optionnelle)
            </span>
            <textarea
              rows={2}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Contexte du suivi en direct..."
              className="w-full p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
            />
          </label>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E2DDD3] dark:border-[#262C36]">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="px-4 py-2 border border-[#D6CEBE] dark:border-[#2C333F]"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 bg-[#102A43] text-white font-semibold hover:bg-[#163A5F] disabled:opacity-60"
            >
              {saving ? 'Création...' : 'Créer et sélectionner'}
            </button>
          </div>
        </form>
      </div>

      <QuickCreateCategoryModal
        open={showQuickCat}
        onClose={() => setShowQuickCat(false)}
        onCreated={(created) => setCategory(created.slug)}
      />
    </>
  );
};

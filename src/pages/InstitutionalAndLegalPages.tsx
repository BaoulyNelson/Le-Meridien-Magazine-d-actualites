/* Pages institutionnelles, Contact & tuyau anonyme, Carrières, Légales, Plan du site et 404 */
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { ApiError } from '../api/client';
import { SeoHead } from '../components/common/SeoHead';
import { useEditorial } from '../context/EditorialContext';
import {
  fetchPublicCareersApi,
  submitAnonymousTipApi,
  submitCareerApplicationApi,
  submitContactMessageApi,
} from '../hooks/useEditorialApi';
import { FR_TEXTS } from '../i18n/fr';
import { JobOpeningItem } from '../types/editorial';

export const AboutPage: React.FC = () => {
  const { journalists } = useEditorial();
  return (
    <main className="max-w-[1100px] mx-auto px-4 md:px-6 pt-8 space-y-10">
      <SeoHead title={`À propos et équipe — ${FR_TEXTS.brand.name}`} description="Découvrez la rédaction du Méridien." />
      <header className="pb-6 border-b-2 border-[#141413] dark:border-[#FAF8F4]">
        <h1 className="font-editorial text-4xl font-bold">À propos du Méridien</h1>
        <p className="font-prose text-lg text-[#57534E] dark:text-[#9CA3AF] mt-3 max-w-3xl leading-relaxed">
          Fondé comme un quotidien numérique indépendant, Le Méridien couvre l’actualité politique, économique, scientifique et culturelle avec le souci constant de la vérification des sources et de la clarté pédagogique.
        </p>
      </header>

      <section>
        <h2 className="font-editorial text-2xl font-bold mb-6">L’équipe rédactionnelle</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {journalists.map((j) => (
            <Link
              key={j.id}
              to={`/auteur/${j.id}`}
              className="p-5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] hover:border-[#102A43]"
            >
              <div
                className="w-12 h-12 rounded-full flex items-center justify-center text-sm font-bold text-white mb-3"
                style={{ backgroundColor: j.avatarBg }}
              >
                {j.initials}
              </div>
              <h3 className="font-editorial text-lg font-bold">{j.name}</h3>
              <p className="text-xs text-[#102A43] dark:text-sky-300 font-medium">{j.role}</p>
              <p className="text-xs text-[#57534E] dark:text-[#9CA3AF] mt-2 line-clamp-3">{j.bio}</p>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
};

export const CharterPage: React.FC = () => (
  <main className="max-w-[800px] mx-auto px-4 md:px-6 pt-8 space-y-6 font-prose leading-relaxed">
    <SeoHead title={`Charte éditoriale et éthique — ${FR_TEXTS.brand.name}`} description="Nos engagements déontologiques." />
    <h1 className="font-editorial text-4xl font-bold pb-4 border-b border-[#E2DDD3]">
      Charte éditoriale et déontologie
    </h1>
    <p>
      1. <strong>Séparation stricte de l’information et du commentaire</strong> : les tribunes et éditoriaux portent systématiquement la mention « Opinion » et la signature de leur auteur.
    </p>
    <p>
      2. <strong>Vérification contradictoire</strong> : aucune enquête mettant en cause une organisation ou un acteur public n’est publiée sans sollicitation préalable des intéressés et recueil d’éléments documentaires.
    </p>
    <p>
      3. <strong>Transparence des corrections</strong> : toute erreur factuelle signalée et vérifiée fait l’objet d’un rectificatif daté en tête ou en pied d’article.
    </p>
    <p>
      4. <strong>Indépendance commerciale</strong> : la régie publicitaire n’intervient à aucun moment dans les conférences de rédaction.
    </p>
  </main>
);

export const ContactPage: React.FC = () => {
  const { pushToast } = useEditorial();
  const [senderName, setSenderName] = useState('');
  const [senderEmail, setSenderEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState('');
  const [anonymousTip, setAnonymousTip] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (subject.trim().length < 3 || message.trim().length < 10) {
      pushToast('Veuillez saisir un objet (3 caractères min.) et un message (10 caractères min.).', 'warning');
      return;
    }
    if (!anonymousTip && (senderName.trim().length < 2 || !senderEmail.includes('@'))) {
      pushToast('Veuillez renseigner votre nom complet et un courriel valide pour un courrier non anonyme.', 'warning');
      return;
    }

    setSubmitting(true);
    try {
      if (anonymousTip) {
        const res = await submitAnonymousTipApi(subject.trim(), message.trim(), website);
        pushToast(res.message, 'success');
      } else {
        const res = await submitContactMessageApi({
          senderName: senderName.trim(),
          senderEmail: senderEmail.trim(),
          subject: subject.trim(),
          message: message.trim(),
          website,
        });
        pushToast(res.message, 'success');
        setSenderName('');
        setSenderEmail('');
      }
      setSubject('');
      setMessage('');
      setWebsite('');
    } catch (err) {
      if (err instanceof ApiError) {
        pushToast(err.message, 'warning');
      } else {
        pushToast('Impossible d’envoyer le message pour le moment.', 'warning');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="max-w-[900px] mx-auto px-4 md:px-6 pt-8 space-y-8">
      <SeoHead title={`Contact & Signaler une information — ${FR_TEXTS.brand.name}`} description="Contacter la rédaction ou transmettre un tuyau confidentiel." />
      <header className="pb-4 border-b-2 border-[#141413] dark:border-[#FAF8F4]">
        <h1 className="font-editorial text-4xl font-bold">Contacter la rédaction</h1>
        <p className="font-prose text-lg text-[#57534E] dark:text-[#9CA3AF] mt-2">
          Courrier des lecteurs, demande de rectificatif ou transmission sécurisée d’une information d’intérêt public.
        </p>
      </header>

      <form onSubmit={handleSubmit} className="p-6 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] space-y-4">
        <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
          <input
            type="checkbox"
            checked={anonymousTip}
            onChange={(e) => setAnonymousTip(e.target.checked)}
          />
          <span>Signaler une information confidentielle (envoi anonyme sans conservation d’IP ni métadonnée)</span>
        </label>

        <input
          type="text"
          name="website"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          className="hidden"
        />

        {!anonymousTip && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              type="text"
              required
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
              placeholder="Votre nom complet"
              className="w-full px-3.5 py-2.5 text-sm border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
            />
            <input
              type="email"
              required
              value={senderEmail}
              onChange={(e) => setSenderEmail(e.target.value)}
              placeholder="Votre courriel de réponse"
              className="w-full px-3.5 py-2.5 text-sm border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
            />
          </div>
        )}

        <input
          type="text"
          required
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="Objet de votre message"
          className="w-full px-3.5 py-2.5 text-sm border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
        />
        <textarea
          rows={5}
          required
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Détaillez votre message ou les faits portés à notre connaissance..."
          className="w-full px-3.5 py-2.5 text-sm border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
        />
        <button
          type="submit"
          disabled={submitting}
          className="px-6 py-2.5 text-xs font-semibold bg-[#102A43] text-white disabled:opacity-60"
        >
          {submitting ? 'Transmission...' : anonymousTip ? 'Transmettre anonymement' : 'Envoyer à la rédaction'}
        </button>
      </form>
    </main>
  );
};

export const CareersPage: React.FC = () => {
  const { pushToast } = useEditorial();
  const careersQuery = useQuery({
    queryKey: ['public', 'careers'],
    queryFn: fetchPublicCareersApi,
  });
  const openings = careersQuery.data ?? [];

  const [selectedJob, setSelectedJob] = useState<JobOpeningItem | null>(null);
  const [applicantName, setApplicantName] = useState('');
  const [email, setEmail] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedJob) return;
    if (applicantName.trim().length < 2 || !email.includes('@') || message.trim().length < 10) {
      pushToast('Veuillez renseigner votre nom, un courriel valide et une présentation (10 caractères min.).', 'warning');
      return;
    }
    setSubmitting(true);
    try {
      const res = await submitCareerApplicationApi({
        openingId: selectedJob.id,
        applicantName: applicantName.trim(),
        email: email.trim(),
        portfolioUrl: portfolioUrl.trim(),
        message: message.trim(),
        website,
      });
      pushToast(res.message, 'success');
      setSelectedJob(null);
      setApplicantName('');
      setEmail('');
      setPortfolioUrl('');
      setMessage('');
      setWebsite('');
    } catch (err) {
      pushToast(
        err instanceof ApiError ? err.message : 'Impossible d’enregistrer votre candidature.',
        'warning'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="max-w-[900px] mx-auto px-4 md:px-6 pt-8 space-y-8">
      <SeoHead title={`Carrières — ${FR_TEXTS.brand.name}`} description="Rejoindre les équipes du Méridien." />
      <h1 className="font-editorial text-4xl font-bold pb-4 border-b border-[#E2DDD3]">
        Carrières à la rédaction
      </h1>

      {careersQuery.isLoading ? (
        <p className="text-sm text-[#57534E]">Chargement des postes ouverts...</p>
      ) : openings.length === 0 ? (
        <p className="text-sm text-[#57534E]">Aucun poste ouvert pour le moment.</p>
      ) : (
        <div className="divide-y divide-[#E2DDD3] dark:divide-[#262C36]">
          {openings.map((job) => (
            <div key={job.id} className="py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <span className="text-xs uppercase tracking-wider text-[#57534E]">
                  {job.team} · {job.location} · {job.contractType}
                </span>
                <h2 className="font-editorial text-xl font-bold mt-1">{job.title}</h2>
                {job.description && (
                  <p className="text-sm text-[#57534E] dark:text-[#9CA3AF]">{job.description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelectedJob(job)}
                className="px-4 py-2 text-xs font-semibold border border-[#102A43] dark:border-[#FAF8F4] hover:bg-[#102A43] hover:text-white transition-colors shrink-0"
              >
                Postuler
              </button>
            </div>
          ))}
        </div>
      )}

      {selectedJob && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="career-modal-title"
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
        >
          <div className="max-w-lg w-full bg-white dark:bg-[#151921] border border-[#D6CEBE] dark:border-[#2C333F] p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-xs uppercase tracking-widest text-[#57534E]">
                  {selectedJob.team} · {selectedJob.contractType}
                </span>
                <h2 id="career-modal-title" className="font-editorial text-2xl font-bold mt-1">
                  Postuler : {selectedJob.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedJob(null)}
                aria-label="Fermer le formulaire de candidature"
                className="p-1 text-[#57534E] hover:text-[#141413] dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleApply} className="space-y-3 text-sm">
              <input
                type="text"
                name="website"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                className="hidden"
              />
              <input
                type="text"
                required
                value={applicantName}
                onChange={(e) => setApplicantName(e.target.value)}
                placeholder="Prénom et nom"
                className="w-full px-3.5 py-2.5 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
              />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Courriel de contact"
                className="w-full px-3.5 py-2.5 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
              />
              <input
                type="url"
                value={portfolioUrl}
                onChange={(e) => setPortfolioUrl(e.target.value)}
                placeholder="Lien vers votre portfolio, LinkedIn ou articles (optionnel, https://...)"
                className="w-full px-3.5 py-2.5 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
              />
              <textarea
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Présentez votre parcours et votre motivation..."
                className="w-full px-3.5 py-2.5 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedJob(null)}
                  className="px-4 py-2 text-xs font-medium border border-[#D6CEBE] dark:border-[#2C333F]"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 text-xs font-semibold bg-[#102A43] text-white disabled:opacity-60"
                >
                  {submitting ? 'Envoi...' : 'Envoyer ma candidature'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
};

export const LegalPage: React.FC = () => (
  <main className="max-w-[800px] mx-auto px-4 md:px-6 pt-8 space-y-5 font-prose leading-relaxed">
    <SeoHead title={`Mentions légales — ${FR_TEXTS.brand.name}`} description="Mentions légales et conditions générales." />
    <h1 className="font-editorial text-4xl font-bold pb-4 border-b border-[#E2DDD3]">Mentions légales</h1>
    <p><strong>Éditeur de démonstration :</strong> Le Méridien Éditions SAS (entité fictive de démonstration).</p>
    <p><strong>Directrice de la publication :</strong> Camille Desrosiers.</p>
    <p id="conditions">
      <strong>Conditions générales d’utilisation :</strong> Les contenus publiés sur cette application sont fournis à titre de démonstration éditoriale. Toute ressemblance avec des personnes ou organisations existantes est fortuite.
    </p>
  </main>
);

export const PrivacyPage: React.FC = () => (
  <main className="max-w-[800px] mx-auto px-4 md:px-6 pt-8 space-y-5 font-prose leading-relaxed">
    <SeoHead title={`Confidentialité — ${FR_TEXTS.brand.name}`} description="Politique de protection des données." />
    <h1 className="font-editorial text-4xl font-bold pb-4 border-b border-[#E2DDD3]">Politique de confidentialité</h1>
    <p>
      Vos favoris, votre historique de lecture, vos préférences éditoriales et vos abonnements sont hébergés sur nos serveurs applicatifs sécurisés avec authentification par jetons httpOnly. Vous pouvez à tout moment exporter ou supprimer l’intégralité de vos données personnelles depuis votre espace compte (RGPD).
    </p>
    <p>
      Les signalements confidentiels transmis via le formulaire de tuyau anonyme ne conservent aucune adresse IP, empreinte de navigateur ni identifiant d’utilisateur.
    </p>
  </main>
);

export const CookiesPage: React.FC = () => {
  const { cookieConsent, setCookieConsent } = useEditorial();
  return (
    <main className="max-w-[800px] mx-auto px-4 md:px-6 pt-8 space-y-6">
      <SeoHead title={`Gestion des cookies — ${FR_TEXTS.brand.name}`} description="Paramétrez vos choix de confidentialité." />
      <h1 className="font-editorial text-4xl font-bold pb-4 border-b border-[#E2DDD3]">Gestion des cookies</h1>
      <p className="font-prose text-base leading-relaxed">
        Statut actuel : <strong>{cookieConsent === 'all' ? 'Tous acceptés' : cookieConsent === 'essential' ? 'Essentiels uniquement' : 'En attente de choix'}</strong>.
      </p>
      <div className="flex gap-3">
        <button type="button" onClick={() => setCookieConsent('all')} className="px-4 py-2 text-xs font-semibold bg-[#102A43] text-white">
          {FR_TEXTS.cookies.acceptAll}
        </button>
        <button type="button" onClick={() => setCookieConsent('essential')} className="px-4 py-2 text-xs font-semibold border border-[#D6CEBE]">
          {FR_TEXTS.cookies.essentialOnly}
        </button>
      </div>
    </main>
  );
};

export const SitemapPage: React.FC = () => {
  const { categories, publishedArticles } = useEditorial();
  return (
    <main className="max-w-[1000px] mx-auto px-4 md:px-6 pt-8 space-y-8">
      <SeoHead title={`Plan du site — ${FR_TEXTS.brand.name}`} description="Index complet des rubriques et articles." />
      <h1 className="font-editorial text-4xl font-bold pb-4 border-b border-[#E2DDD3]">Plan du site</h1>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div>
          <h2 className="font-editorial text-xl font-bold mb-3">Rubriques & Formats</h2>
          <ul className="space-y-2 text-sm">
            {categories.map((c) => (
              <li key={c.slug}><Link to={`/rubrique/${c.slug}`} className="hover:underline">{c.name}</Link></li>
            ))}
            <li><Link to="/en-direct" className="hover:underline">En direct</Link></li>
            <li><Link to="/fact-check" className="hover:underline">Fact-check</Link></li>
            <li><Link to="/dossiers" className="hover:underline">Dossiers spéciaux</Link></li>
            <li><Link to="/videos" className="hover:underline">Vidéos</Link></li>
            <li><Link to="/podcasts" className="hover:underline">Podcasts</Link></li>
            <li><Link to="/galeries" className="hover:underline">Galeries photos</Link></li>
            <li><Link to="/agenda" className="hover:underline">Agenda</Link></li>
          </ul>
        </div>
        <div>
          <h2 className="font-editorial text-xl font-bold mb-3">Derniers articles publiés</h2>
          <ul className="space-y-2 text-sm">
            {publishedArticles.slice(0, 15).map((a) => (
              <li key={a.id}><Link to={`/article/${a.slug}`} className="hover:underline">{a.title}</Link></li>
            ))}
          </ul>
        </div>
      </div>
    </main>
  );
};

export const NotFoundPage: React.FC = () => (
  <main className="max-w-[700px] mx-auto px-4 py-20 text-center space-y-4">
    <SeoHead title={`Page introuvable — ${FR_TEXTS.brand.name}`} description="Cette page n'existe pas ou a été déplacée." />
    <span className="text-xs uppercase tracking-[0.25em] text-[#B91C1C] font-semibold">Erreur 404</span>
    <h1 className="font-editorial text-4xl md:text-5xl font-bold">Page introuvable dans nos archives</h1>
    <p className="font-prose text-lg text-[#57534E] dark:text-[#9CA3AF]">
      L’adresse demandée ne correspond à aucun article ou rubrique disponible.
    </p>
    <div className="pt-4 flex justify-center gap-3">
      <Link to="/" className="px-5 py-2.5 text-xs font-semibold bg-[#102A43] text-white">
        Retour à la Une
      </Link>
      <Link to="/recherche" className="px-5 py-2.5 text-xs font-semibold border border-[#D6CEBE]">
        Rechercher un sujet
      </Link>
    </div>
  </main>
);

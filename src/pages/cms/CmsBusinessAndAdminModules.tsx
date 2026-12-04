/* Modules CMS 14 à 19 : Publicités, Abonnements, Statistiques serveur, Utilisateurs/Rôles RBAC, Journal d'activité et Paramètres */
import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ApiError } from '../../api/client';
import { PasswordInput } from '../../components/common/PasswordInput';
import { PasswordStrengthMeter } from '../../components/common/PasswordStrengthMeter';
import { useEditorial } from '../../context/EditorialContext';
import { FR_TEXTS, ROLE_PERMISSIONS } from '../../i18n/fr';
import { AdvertiserCampaign, JobApplicationStatus, UserRoleId } from '../../types/editorial';
import { formatFrenchDate, formatNumberFr } from '../../utils/formatters';
import { evaluatePassword } from '../../utils/passwordStrength';

/* 14. PUBLICITÉS & DEMANDES ANNONCEURS */
export const CmsAdsModule: React.FC = () => {
  const {
    ads,
    cmsAdInquiries,
    toggleAdStatus,
    createAdCampaign,
    markAdInquiryReviewed,
    pushToast,
  } = useEditorial();
  const todayStr = new Date().toISOString().slice(0, 10);
  const plus30Str = new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10);

  const [advertiser, setAdvertiser] = useState('');
  const [title, setTitle] = useState('');
  const [placement, setPlacement] = useState<AdvertiserCampaign['placement']>('banniere_haut');
  const [startDate, setStartDate] = useState(todayStr);
  const [endDate, setEndDate] = useState(plus30Str);
  const [budgetEur, setBudgetEur] = useState(2500);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!advertiser.trim() || !title.trim()) return;
    if (!startDate || !endDate || endDate < startDate) {
      pushToast('La date de fin doit être postérieure ou égale à la date de début.', 'warning');
      return;
    }
    void createAdCampaign({
      id: `ad-${Date.now()}`,
      advertiser: advertiser.trim(),
      title: title.trim(),
      placement,
      ctaLabel: 'En savoir plus',
      tagline: 'Campagne partenaire identifiée.',
      startDate,
      endDate,
      impressions: 0,
      clicks: 0,
      budgetEur: Math.max(0, Number(budgetEur) || 0),
      active: true,
    });
    setAdvertiser('');
    setTitle('');
  };

  return (
    <div className="space-y-8">
      <div className="space-y-6">
        <h1 className="font-editorial text-3xl font-bold">Publicités & Campagnes</h1>

        <form onSubmit={handleAdd} className="p-4 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] grid grid-cols-1 md:grid-cols-6 gap-3 text-xs">
          <input
            type="text"
            required
            value={advertiser}
            onChange={(e) => setAdvertiser(e.target.value)}
            placeholder="Annonceur"
            className="px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
          />
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Titre de la campagne"
            className="md:col-span-2 px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
          />
          <select
            value={placement}
            onChange={(e) => setPlacement(e.target.value as AdvertiserCampaign['placement'])}
            className="px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
          >
            <option value="banniere_haut">Bannière haut</option>
            <option value="rectangle_sidebar">Rectangle colonne</option>
            <option value="native_accueil">Native accueil</option>
          </select>
          <input
            type="date"
            required
            aria-label="Date de début"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
          />
          <input
            type="date"
            required
            aria-label="Date de fin"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
          />
          <div className="md:col-span-6 flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2">
              <span className="text-[#57534E]">Budget (€) :</span>
              <input
                type="number"
                min={0}
                value={budgetEur}
                onChange={(e) => setBudgetEur(Number(e.target.value))}
                className="w-28 px-2.5 py-1.5 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent tabular-nums"
              />
            </label>
            <button type="submit" className="px-4 py-2 bg-[#102A43] text-white font-semibold">
              Créer campagne
            </button>
          </div>
        </form>

        <div className="bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#E2DDD3] dark:border-[#262C36] text-[#57534E]">
                <th className="p-3">Annonceur / Campagne</th>
                <th className="p-3">Emplacement</th>
                <th className="p-3">Période</th>
                <th className="p-3 text-right">Impressions</th>
                <th className="p-3 text-right">Clics</th>
                <th className="p-3 text-right">Budget</th>
                <th className="p-3 text-right">État</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2DDD3] dark:divide-[#262C36]">
              {ads.map((ad) => (
                <tr key={ad.id}>
                  <td className="p-3">
                    <p className="font-bold">{ad.advertiser}</p>
                    <p className="text-[#57534E]">{ad.title}</p>
                  </td>
                  <td className="p-3">{ad.placement}</td>
                  <td className="p-3 tabular-nums text-[#57534E]">
                    {ad.startDate} → {ad.endDate}
                  </td>
                  <td className="p-3 text-right tabular-nums">{formatNumberFr(ad.impressions)}</td>
                  <td className="p-3 text-right tabular-nums">{formatNumberFr(ad.clicks)}</td>
                  <td className="p-3 text-right tabular-nums">{formatNumberFr(ad.budgetEur)} €</td>
                  <td className="p-3 text-right">
                    <button
                      type="button"
                      onClick={() => void toggleAdStatus(ad.id)}
                      className={`px-2.5 py-1 font-semibold ${
                        ad.active ? 'bg-[#14532D] text-white' : 'border border-[#D6CEBE] dark:border-[#2C333F]'
                      }`}
                    >
                      {ad.active ? 'Active' : 'En pause'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <section className="space-y-3 pt-4 border-t border-[#E2DDD3] dark:border-[#262C36]">
        <h2 className="font-editorial text-2xl font-bold">Demandes kit média & annonceurs</h2>
        <div className="bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] divide-y divide-[#E2DDD3] dark:divide-[#262C36] text-xs">
          {cmsAdInquiries.length === 0 ? (
            <p className="p-4 text-[#57534E]">Aucune demande annonceur reçue pour le moment.</p>
          ) : (
            cmsAdInquiries.map((inq) => (
              <div key={inq.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm">{inq.company}</span>
                    <span className="text-[#102A43] dark:text-sky-300">{inq.email}</span>
                    <span className="text-[#57534E]">· {formatFrenchDate(inq.createdAt, true)}</span>
                  </div>
                  {inq.message && <p className="text-[#57534E] dark:text-[#D1D5DB]">{inq.message}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => void markAdInquiryReviewed(inq.id, !inq.reviewed)}
                  className={`px-3 py-1.5 font-semibold shrink-0 ${
                    inq.reviewed
                      ? 'border border-[#D6CEBE] dark:border-[#2C333F]'
                      : 'bg-[#102A43] text-white'
                  }`}
                >
                  {inq.reviewed ? 'Traité ✓' : 'Marquer traité'}
                </button>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
};

/* 15. ABONNEMENTS ET LECTEURS (Données serveur) */
export const CmsSubscriptionsModule: React.FC = () => {
  const { plans, cmsSubscriptions, cmsAnalytics } = useEditorial();

  const activeCount =
    cmsAnalytics?.kpis.activeSubscribers ??
    cmsSubscriptions.filter((s) => s.isActive).length;

  const estimatedMrr = useMemo(
    () =>
      cmsSubscriptions
        .filter((s) => s.isActive)
        .reduce(
          (acc, s) =>
            acc +
            (s.billingCycle === 'annual'
              ? Number(s.plan.annualPrice) / 12
              : Number(s.plan.monthlyPrice)),
          0
        ),
    [cmsSubscriptions]
  );

  return (
    <div className="space-y-6">
      <h1 className="font-editorial text-3xl font-bold">Abonnements et lecteurs</h1>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
        <div className="p-5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36]">
          <p className="text-[#57534E]">Abonnés actifs</p>
          <p className="font-editorial text-3xl font-bold mt-1 tabular-nums">
            {formatNumberFr(activeCount)}
          </p>
        </div>
        <div className="p-5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36]">
          <p className="text-[#57534E]">Revenu mensuel estimé</p>
          <p className="font-editorial text-3xl font-bold mt-1 tabular-nums">
            {formatNumberFr(Math.round(estimatedMrr))} €
          </p>
        </div>
        <div className="p-5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36]">
          <p className="text-[#57534E]">Inscrits newsletters confirmés</p>
          <p className="font-editorial text-3xl font-bold mt-1 tabular-nums">
            {formatNumberFr(cmsAnalytics?.kpis.confirmedNewsletterSubscribers ?? 0)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {plans.map((plan) => (
          <div key={plan.id} className="p-5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] text-xs space-y-2">
            <h2 className="font-editorial text-xl font-bold">{plan.name}</h2>
            <p className="tabular-nums font-semibold">
              {plan.monthlyPrice} € / mois · {plan.annualPrice} € / an
            </p>
            <p className="text-[#57534E]">{plan.tagline}</p>
          </div>
        ))}
      </div>

      <div className="bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-[#E2DDD3] dark:border-[#262C36] text-[#57534E]">
              <th className="p-3">Lecteur</th>
              <th className="p-3">Formule</th>
              <th className="p-3">Facturation</th>
              <th className="p-3">Statut</th>
              <th className="p-3 text-right">Depuis le</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2DDD3] dark:divide-[#262C36]">
            {cmsSubscriptions.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-4 text-[#57534E]">
                  Aucun abonnement enregistré pour le moment.
                </td>
              </tr>
            ) : (
              cmsSubscriptions.map((sub) => (
                <tr key={sub.id}>
                  <td className="p-3">
                    <p className="font-semibold">{sub.userName || sub.userEmail}</p>
                    <p className="text-[#57534E]">{sub.userEmail}</p>
                  </td>
                  <td className="p-3 font-medium">{sub.plan.name}</td>
                  <td className="p-3">{sub.billingCycle === 'annual' ? 'Annuelle' : 'Mensuelle'}</td>
                  <td className="p-3">
                    <span className={sub.isActive ? 'text-emerald-700 dark:text-emerald-400 font-semibold' : 'text-[#57534E]'}>
                      {sub.isActive ? 'Actif' : 'Résilié'}
                    </span>
                  </td>
                  <td className="p-3 text-right tabular-nums">
                    {formatFrenchDate(sub.startedAt, false)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/* 16. STATISTIQUES COMPLÈTES (API /cms/analytics/) */
export const CmsAnalyticsModule: React.FC = () => {
  const { publishedArticles, categories, cmsAnalytics } = useEditorial();

  const categoryPerf = useMemo(() => {
    if (cmsAnalytics?.byCategory && cmsAnalytics.byCategory.length > 0) {
      return cmsAnalytics.byCategory.map((c) => ({
        rubrique: c.categoryName,
        lectures: c.views,
      }));
    }
    return categories.map((c) => ({
      rubrique: c.name,
      lectures: publishedArticles
        .filter((a) => a.category === c.slug)
        .reduce((acc, a) => acc + a.views, 0),
    }));
  }, [categories, cmsAnalytics, publishedArticles]);

  const series = useMemo(
    () =>
      (cmsAnalytics?.dailySeries || []).map((d) => ({
        day: d.date.slice(5),
        visiteurs: d.visitors,
        pagesVues: d.pageViews,
      })),
    [cmsAnalytics]
  );

  const topArticles = useMemo(() => {
    if (cmsAnalytics?.topArticles && cmsAnalytics.topArticles.length > 0) {
      return cmsAnalytics.topArticles;
    }
    return [...publishedArticles]
      .sort((a, b) => b.views - a.views)
      .slice(0, 6)
      .map((a) => ({
        id: a.id,
        slug: a.slug,
        title: a.title,
        categoryId: a.category,
        views: a.views,
        avgReadCompletion: a.avgReadCompletion,
      }));
  }, [cmsAnalytics, publishedArticles]);

  return (
    <div className="space-y-6">
      <h1 className="font-editorial text-3xl font-bold">Statistiques d’audience</h1>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
        <div className="p-4 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36]">
          <p className="text-[#57534E]">Vues cumulées</p>
          <p className="font-editorial text-3xl font-bold mt-1 tabular-nums">
            {formatNumberFr(cmsAnalytics?.kpis.totalViews ?? 0)}
          </p>
        </div>
        <div className="p-4 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36]">
          <p className="text-[#57534E]">Articles publiés</p>
          <p className="font-editorial text-3xl font-bold mt-1 tabular-nums">
            {formatNumberFr(cmsAnalytics?.kpis.publishedArticles ?? publishedArticles.length)}
          </p>
        </div>
        <div className="p-4 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36]">
          <p className="text-[#57534E]">Complétion moyenne</p>
          <p className="font-editorial text-3xl font-bold mt-1 tabular-nums">
            {cmsAnalytics?.kpis.avgReadCompletion ?? 0} %
          </p>
        </div>
        <div className="p-4 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36]">
          <p className="text-[#57534E]">Comptes enregistrés</p>
          <p className="font-editorial text-3xl font-bold mt-1 tabular-nums">
            {formatNumberFr(cmsAnalytics?.kpis.registeredUsers ?? 0)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36]">
          <h2 className="font-editorial text-lg font-bold mb-4">Visiteurs et pages vues</h2>
          {series.length === 0 ? (
            <div className="h-60 flex items-center justify-center text-xs text-[#57534E]">
              Aucune donnée de série journalière enregistrée.
            </div>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={series}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                  <XAxis dataKey="day" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 11 }} width={55} />
                  <Tooltip />
                  <Line type="monotone" dataKey="visiteurs" name="Visiteurs" stroke="#102A43" strokeWidth={2} />
                  <Line type="monotone" dataKey="pagesVues" name="Pages vues" stroke="#B91C1C" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="p-5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36]">
          <h2 className="font-editorial text-lg font-bold mb-4">Lectures cumulées par rubrique</h2>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryPerf}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                <XAxis dataKey="rubrique" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} width={55} />
                <Tooltip />
                <Bar dataKey="lectures" name="Lectures" fill="#102A43" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="p-5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36]">
        <h2 className="font-editorial text-lg font-bold mb-3">Articles les plus lus</h2>
        <div className="divide-y divide-[#E2DDD3] dark:divide-[#262C36] text-xs">
          {topArticles.map((art) => (
            <div key={art.id} className="py-2.5 flex justify-between gap-4">
              <span className="font-medium">{art.title}</span>
              <span className="tabular-nums font-bold shrink-0">{formatNumberFr(art.views)} vues</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

/* 17. UTILISATEURS, RÔLES RBAC & RECRUTEMENT (Gestion réelle côté serveur) */
export const CmsUsersRolesModule: React.FC = () => {
  const {
    cmsUsers,
    cmsJobOpenings,
    cmsJobApplications,
    authUser,
    permissions,
    createCmsUser,
    updateCmsUserRole,
    createJobOpening,
    toggleJobOpening,
    updateJobApplicationStatus,
  } = useEditorial();
  const roles = Object.keys(FR_TEXTS.roles) as UserRoleId[];
  const assignableRoles = useMemo(
    () =>
      authUser?.role === 'administrateur'
        ? roles
        : roles.filter((r) => r !== 'administrateur'),
    [authUser?.role, roles]
  );

  const isAdmin = authUser?.role === 'administrateur';
  const [newFullName, setNewFullName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState<UserRoleId>('journaliste');
  const [newPassword, setNewPassword] = useState('');
  const [newAllowGoogleLogin, setNewAllowGoogleLogin] = useState(false);
  const [creatingUser, setCreatingUser] = useState(false);
  const [createUserError, setCreateUserError] = useState<string | null>(null);
  const [createResetCounter, setCreateResetCounter] = useState(0);

  const [jobTitle, setJobTitle] = useState('');
  const [jobLocation, setJobLocation] = useState('Paris');
  const [jobTeam, setJobTeam] = useState('Rédaction');
  const [jobContract, setJobContract] = useState('CDI');
  const [jobDesc, setJobDesc] = useState('');

  const handleCreateJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!jobTitle.trim() || !jobLocation.trim() || !jobTeam.trim()) return;
    await createJobOpening({
      title: jobTitle.trim(),
      location: jobLocation.trim(),
      team: jobTeam.trim(),
      contractType: jobContract.trim() || 'CDI',
      description: jobDesc.trim(),
    });
    setJobTitle('');
    setJobDesc('');
  };

  const newUserPwdEval = useMemo(
    () => evaluatePassword(newPassword, { email: newEmail, fullName: newFullName }),
    [newPassword, newEmail, newFullName]
  );

  const hasPasswordInput = newPassword.length > 0;
  const canCreateUser =
    permissions.canManageUsers &&
    Boolean(newFullName.trim()) &&
    Boolean(newEmail.trim()) &&
    (hasPasswordInput ? newUserPwdEval.isValid : isAdmin && newAllowGoogleLogin);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canCreateUser) return;
    setCreateUserError(null);
    setCreatingUser(true);
    try {
      await createCmsUser({
        email: newEmail.trim(),
        fullName: newFullName.trim(),
        role: newRole,
        password: hasPasswordInput ? newPassword : '',
        allowGoogleLogin: isAdmin ? newAllowGoogleLogin : false,
      });
      setNewFullName('');
      setNewEmail('');
      setNewRole('journaliste');
      setNewPassword('');
      setNewAllowGoogleLogin(false);
      setCreateResetCounter((c) => c + 1);
    } catch (err) {
      setCreateUserError(
        err instanceof ApiError ? err.message : 'Impossible de créer le compte utilisateur.'
      );
    } finally {
      setCreatingUser(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <h1 className="font-editorial text-3xl font-bold">Utilisateurs, rôles et permissions</h1>
        <p className="text-sm text-[#57534E]">
          Attribuez les rôles éditoriaux et contrôlez l’état des comptes enregistrés. Les droits sont appliqués côté serveur à chaque requête.
        </p>

        {permissions.canManageUsers && (
          <form
            onSubmit={handleCreateUser}
            className="p-5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] space-y-4 text-xs max-w-2xl"
          >
            <h2 className="font-editorial text-xl font-bold">Créer un utilisateur</h2>
            {createUserError && (
              <div className="p-3 bg-red-50 dark:bg-red-950/30 border border-red-300 dark:border-red-800 text-[#B91C1C] dark:text-red-300">
                {createUserError}
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="block">
                <span className="text-[#57534E] dark:text-[#9CA3AF] block mb-1">Nom complet</span>
                <input
                  type="text"
                  required
                  value={newFullName}
                  onChange={(e) => setNewFullName(e.target.value)}
                  placeholder="Ex. Claire Deschamps"
                  className="w-full px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent text-sm"
                />
              </label>
              <label className="block">
                <span className="text-[#57534E] dark:text-[#9CA3AF] block mb-1">Courriel professionnel</span>
                <input
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="prenom.nom@lemeridien.fr"
                  className="w-full px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent text-sm"
                />
              </label>
            </div>
            <label className="block max-w-xs">
              <span className="text-[#57534E] dark:text-[#9CA3AF] block mb-1">Rôle attribué</span>
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as UserRoleId)}
                className="w-full px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent text-sm"
              >
                {assignableRoles.map((r) => (
                  <option key={r} value={r}>
                    {FR_TEXTS.roles[r]}
                  </option>
                ))}
              </select>
            </label>
            {isAdmin && (
              <label className="flex items-start gap-2.5 text-xs cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={newAllowGoogleLogin}
                  onChange={(e) => setNewAllowGoogleLogin(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  Autoriser la connexion via Google (pré-accréditation Google Workspace / rédaction, sans mot de passe obligatoire)
                </span>
              </label>
            )}
            <div>
              <label className="block">
                <span className="text-[#57534E] dark:text-[#9CA3AF] block mb-1">
                  {isAdmin && newAllowGoogleLogin
                    ? 'Mot de passe initial (optionnel si connexion Google autorisée)'
                    : 'Mot de passe initial (8 caractères minimum)'}
                </span>
                <PasswordInput
                  required={!(isAdmin && newAllowGoogleLogin)}
                  minLength={hasPasswordInput ? 8 : undefined}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  resetSignal={createResetCounter}
                  inputClassName="w-full px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent text-sm"
                />
              </label>
              {(hasPasswordInput || !(isAdmin && newAllowGoogleLogin)) && (
                <PasswordStrengthMeter
                  password={newPassword}
                  email={newEmail}
                  fullName={newFullName}
                  evaluation={newUserPwdEval}
                />
              )}
            </div>
            <div className="space-y-2">
              <button
                type="submit"
                disabled={creatingUser || !canCreateUser}
                aria-describedby={!canCreateUser ? 'cms-create-user-help' : undefined}
                className="px-5 py-2.5 bg-[#102A43] text-white font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {creatingUser ? 'Création en cours...' : 'Créer le compte utilisateur'}
              </button>
              {!canCreateUser && (
                <p id="cms-create-user-help" className="text-[11px] text-[#57534E] dark:text-[#9CA3AF]">
                  Renseignez le nom, le courriel et un mot de passe conforme (ou autorisez Google si administrateur).
                </p>
              )}
            </div>
          </form>
        )}

        <div className="overflow-x-auto bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36]">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#E2DDD3] dark:border-[#262C36] text-[#57534E]">
                <th className="p-3">Utilisateur</th>
                <th className="p-3">Vérification</th>
                <th className="p-3">Rôle attribué</th>
                <th className="p-3">Google OIDC</th>
                <th className="p-3 text-right">Statut</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2DDD3] dark:divide-[#262C36]">
              {cmsUsers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-4 text-[#57534E]">
                    Aucun utilisateur chargé ou droits insuffisants.
                  </td>
                </tr>
              ) : (
                cmsUsers.map((u) => {
                  const isSelf = authUser?.id === u.id;
                  return (
                    <tr key={u.id}>
                      <td className="p-3">
                        <p className="font-semibold">{u.fullName || u.email}</p>
                        <p className="text-[#57534E]">{u.email}</p>
                      </td>
                      <td className="p-3">
                        {u.emailVerified ? 'Vérifié' : 'En attente'}
                      </td>
                      <td className="p-3">
                        <select
                          disabled={!permissions.canManageUsers || isSelf}
                          value={u.role}
                          onChange={(e) =>
                            void updateCmsUserRole(u.id, { role: e.target.value as UserRoleId })
                          }
                          className="px-2.5 py-1.5 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent disabled:opacity-60"
                        >
                          {roles.map((r) => (
                            <option key={r} value={r}>
                              {FR_TEXTS.roles[r]}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="p-3">
                        {u.role === 'lecteur' ? (
                          <span className="text-[#57534E]">Autorisé (Lecteur)</span>
                        ) : (
                          <button
                            type="button"
                            disabled={!isAdmin || isSelf}
                            onClick={() =>
                              void updateCmsUserRole(u.id, { allowGoogleLogin: !u.allowGoogleLogin })
                            }
                            title={
                              isAdmin
                                ? 'Activer ou bloquer la connexion Google pour ce compte rédactionnel'
                                : 'Seul un administrateur peut autoriser Google pour la rédaction'
                            }
                            className={`px-2.5 py-1 font-semibold disabled:opacity-50 ${
                              u.allowGoogleLogin
                                ? 'bg-[#102A43] text-white'
                                : 'border border-[#D6CEBE] dark:border-[#2C333F] text-[#57534E]'
                            }`}
                          >
                            {u.allowGoogleLogin ? 'Autorisé' : 'Bloqué'}
                          </button>
                        )}
                      </td>
                      <td className="p-3 text-right">
                        <button
                          type="button"
                          disabled={!permissions.canManageUsers || isSelf}
                          onClick={() => void updateCmsUserRole(u.id, { isActive: !u.isActive })}
                          className={`px-3 py-1 font-semibold disabled:opacity-50 ${
                            u.isActive
                              ? 'bg-[#14532D] text-white'
                              : 'border border-[#B91C1C] text-[#B91C1C]'
                          }`}
                        >
                          {u.isActive ? 'Actif' : 'Suspendu'}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Matrice de référence RBAC (lecture seule) */}
      <div className="space-y-3">
        <h2 className="font-editorial text-xl font-bold">Matrice des droits par rôle</h2>
        <div className="overflow-x-auto bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36]">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#E2DDD3] dark:border-[#262C36] text-[#57534E]">
                <th className="p-3">Rôle</th>
                <th className="p-3">Rédiger</th>
                <th className="p-3">Relire</th>
                <th className="p-3">Publier</th>
                <th className="p-3">Modérer</th>
                <th className="p-3">Publicités</th>
                <th className="p-3">Utilisateurs</th>
                <th className="p-3">Paramètres</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2DDD3] dark:divide-[#262C36]">
              {roles.map((r) => {
                const p = ROLE_PERMISSIONS[r];
                return (
                  <tr key={r}>
                    <td className="p-3 font-semibold">{FR_TEXTS.roles[r]}</td>
                    <td className="p-3">{p.canWrite ? 'Oui' : '—'}</td>
                    <td className="p-3">{p.canReview ? 'Oui' : '—'}</td>
                    <td className="p-3">{p.canPublish ? 'Oui' : '—'}</td>
                    <td className="p-3">{p.canModerateComments ? 'Oui' : '—'}</td>
                    <td className="p-3">{p.canManageAds ? 'Oui' : '—'}</td>
                    <td className="p-3">{p.canManageUsers ? 'Oui' : '—'}</td>
                    <td className="p-3">{p.canEditSettings ? 'Oui' : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {permissions.canManageUsers && (
        <section className="space-y-6 pt-6 border-t border-[#E2DDD3] dark:border-[#262C36]">
          <h2 className="font-editorial text-2xl font-bold">Offres d’emploi & Candidatures</h2>

          <form
            onSubmit={handleCreateJob}
            className="p-5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] space-y-3 text-xs max-w-2xl"
          >
            <h3 className="font-editorial text-lg font-bold">Publier une offre sur /carrieres</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="Intitulé du poste"
                className="px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
              />
              <input
                type="text"
                required
                value={jobTeam}
                onChange={(e) => setJobTeam(e.target.value)}
                placeholder="Équipe / Desk"
                className="px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
              />
              <input
                type="text"
                required
                value={jobLocation}
                onChange={(e) => setJobLocation(e.target.value)}
                placeholder="Localisation"
                className="px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
              />
              <input
                type="text"
                value={jobContract}
                onChange={(e) => setJobContract(e.target.value)}
                placeholder="Contrat (CDI, Pigiste...)"
                className="px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
              />
            </div>
            <textarea
              rows={2}
              value={jobDesc}
              onChange={(e) => setJobDesc(e.target.value)}
              placeholder="Descriptif court de la mission..."
              className="w-full px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
            />
            <button type="submit" className="px-4 py-2 bg-[#102A43] text-white font-semibold">
              Publier l’offre
            </button>
          </form>

          <div className="bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] divide-y divide-[#E2DDD3] dark:divide-[#262C36] text-xs">
            {cmsJobOpenings.map((job) => (
              <div key={job.id} className="p-4 flex items-center justify-between gap-4">
                <div>
                  <p className="font-bold text-sm">{job.title}</p>
                  <p className="text-[#57534E]">
                    {job.team} · {job.location} · {job.contractType}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void toggleJobOpening(job.id, !job.isActive)}
                  className={`px-3 py-1.5 font-semibold shrink-0 ${
                    job.isActive
                      ? 'bg-[#14532D] text-white'
                      : 'border border-[#D6CEBE] dark:border-[#2C333F]'
                  }`}
                >
                  {job.isActive ? 'Ouverte' : 'Clôturée'}
                </button>
              </div>
            ))}
          </div>

          <div className="space-y-3">
            <h3 className="font-editorial text-xl font-bold">
              Candidatures reçues ({cmsJobApplications.length})
            </h3>
            <div className="bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] divide-y divide-[#E2DDD3] dark:divide-[#262C36] text-xs">
              {cmsJobApplications.length === 0 ? (
                <p className="p-4 text-[#57534E]">Aucune candidature enregistrée.</p>
              ) : (
                cmsJobApplications.map((app) => (
                  <div key={app.id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="space-y-1 max-w-2xl">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-sm">{app.applicantName}</span>
                        <span className="text-[#102A43] dark:text-sky-300">{app.email}</span>
                        <span className="text-[#57534E]">· {app.openingTitle}</span>
                      </div>
                      <p className="text-[#57534E] dark:text-[#D1D5DB]">{app.message}</p>
                      {app.portfolioUrl && /^https?:\/\//i.test(app.portfolioUrl) && (
                        <a
                          href={app.portfolioUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-block underline text-[#102A43] dark:text-sky-300"
                        >
                          Consulter le portfolio
                        </a>
                      )}
                    </div>
                    <select
                      aria-label={`Statut de la candidature de ${app.applicantName}`}
                      value={app.status}
                      onChange={(e) =>
                        void updateJobApplicationStatus(
                          app.id,
                          e.target.value as JobApplicationStatus
                        )
                      }
                      className="px-3 py-1.5 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent shrink-0"
                    >
                      <option value="nouvelle">Nouvelle</option>
                      <option value="en_cours">En cours d’examen</option>
                      <option value="retenue">Retenue</option>
                      <option value="refusee">Non retenue</option>
                    </select>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
};

/* 18. JOURNAL D'ACTIVITÉ */
export const CmsLogsModule: React.FC = () => {
  const { activityLogs } = useEditorial();
  return (
    <div className="space-y-6">
      <h1 className="font-editorial text-3xl font-bold">Journal d’activité éditoriale</h1>
      <div className="bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] divide-y divide-[#E2DDD3] dark:divide-[#262C36] text-xs">
        {activityLogs.map((log) => (
          <div key={log.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span className="font-bold">{log.actorName}</span>{' '}
              <span className="text-[#57534E]">({FR_TEXTS.roles[log.actorRole]})</span> —{' '}
              <span>{log.action}</span> : <span className="font-medium">{log.target}</span>
              {log.ipAddress && (
                <span className="ml-2 text-[11px] text-[#57534E] tabular-nums">
                  [IP : {log.ipAddress}]
                </span>
              )}
            </div>
            <span className="text-[#57534E] tabular-nums shrink-0">
              {formatFrenchDate(log.timestamp, true)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

/* 19. PARAMÈTRES DU SITE */
export const CmsSettingsModule: React.FC = () => {
  const { settings, updateSettings } = useEditorial();
  const [form, setForm] = useState(settings);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    void updateSettings(form);
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <h1 className="font-editorial text-3xl font-bold">Paramètres généraux du journal</h1>

      <form onSubmit={handleSave} className="p-6 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] space-y-4 text-xs">
        <label className="block">
          <span className="text-[#57534E] block mb-1">Nom du magazine</span>
          <input
            type="text"
            value={form.magazineName}
            onChange={(e) => setForm({ ...form, magazineName: e.target.value })}
            className="w-full p-2.5 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent text-sm"
          />
        </label>
        <label className="block">
          <span className="text-[#57534E] block mb-1">Slogan éditorial</span>
          <input
            type="text"
            value={form.slogan}
            onChange={(e) => setForm({ ...form, slogan: e.target.value })}
            className="w-full p-2.5 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent text-sm"
          />
        </label>
        <label className="block">
          <span className="text-[#57534E] block mb-1">Méta-description SEO globale</span>
          <textarea
            rows={2}
            value={form.seoGlobalDescription}
            onChange={(e) => setForm({ ...form, seoGlobalDescription: e.target.value })}
            className="w-full p-2.5 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent text-sm"
          />
        </label>
        <div className="grid grid-cols-2 gap-4">
          <label className="block">
            <span className="text-[#57534E] block mb-1">Météo bandeau</span>
            <input
              type="text"
              value={form.weatherDisplay}
              onChange={(e) => setForm({ ...form, weatherDisplay: e.target.value })}
              className="w-full p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
            />
          </label>
          <label className="block">
            <span className="text-[#57534E] block mb-1">Taux de change bandeau</span>
            <input
              type="text"
              value={form.exchangeDisplay}
              onChange={(e) => setForm({ ...form, exchangeDisplay: e.target.value })}
              className="w-full p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-[#E2DDD3] dark:border-[#262C36]">
          <button type="submit" className="px-5 py-2.5 bg-[#102A43] text-white font-semibold">
            Enregistrer les paramètres
          </button>
        </div>
      </form>
    </div>
  );
};

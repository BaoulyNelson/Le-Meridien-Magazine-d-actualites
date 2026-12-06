/* Modules CMS 14 à 19 : Publicités, Abonnements, Statistiques serveur, Utilisateurs/Rôles RBAC, Journal d'activité et Paramètres */
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Edit3, Plus, Star, Trash2, Upload, X } from "lucide-react";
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
} from "recharts";
import { ApiError } from "../../api/client";
import { PasswordInput } from "../../components/common/PasswordInput";
import { PasswordStrengthMeter } from "../../components/common/PasswordStrengthMeter";
import { useEditorial } from "../../context/EditorialContext";
import { ROLE_PERMISSIONS } from "../../i18n/fr";
import { LANGUAGE_OPTIONS } from "../../i18n/translations";
import {
  AdvertiserCampaign,
  JobApplicationStatus,
  SubscriptionPlan,
  SupportedLanguage,
  UserRoleId,
} from "../../types/editorial";
import { formatFrenchDate, formatNumberFr } from "../../utils/formatters";
import { evaluatePassword } from "../../utils/passwordStrength";

/* 14. PUBLICITÉS & DEMANDES ANNONCEURS */
export const CmsAdsModule: React.FC = () => {
  const {
    ads,
    cmsAdInquiries,
    language,
    toggleAdStatus,
    createAdCampaign,
    markAdInquiryReviewed,
    pushToast,
  } = useEditorial();
  const todayStr = new Date().toISOString().slice(0, 10);
  const plus30Str = new Date(Date.now() + 30 * 86400_000)
    .toISOString()
    .slice(0, 10);

  const [advertiser, setAdvertiser] = useState("");
  const [title, setTitle] = useState("");
  const [placement, setPlacement] =
    useState<AdvertiserCampaign["placement"]>("banniere_haut");
  const [startDate, setStartDate] = useState(todayStr);
  const [endDate, setEndDate] = useState(plus30Str);
  const [budgetEur, setBudgetEur] = useState(25000);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!advertiser.trim() || !title.trim()) return;
    if (!startDate || !endDate || endDate < startDate) {
      pushToast(
        "La date de fin doit être postérieure ou égale à la date de début.",
        "warning",
      );
      return;
    }
    void createAdCampaign({
      id: `ad-${Date.now()}`,
      advertiser: advertiser.trim(),
      title: title.trim(),
      placement,
      ctaLabel: "En savoir plus",
      tagline: "Campagne partenaire identifiée.",
      startDate,
      endDate,
      impressions: 0,
      clicks: 0,
      budgetEur: Math.max(0, Number(budgetEur) || 0),
      active: true,
    });
    setAdvertiser("");
    setTitle("");
  };

  return (
    <div className="space-y-8">
      <div className="space-y-6">
        <h1 className="font-editorial text-3xl font-bold">
          Publicités & Campagnes
        </h1>

        <form
          onSubmit={handleAdd}
          className="p-4 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] grid grid-cols-1 md:grid-cols-6 gap-3 text-xs"
        >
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
            onChange={(e) =>
              setPlacement(e.target.value as AdvertiserCampaign["placement"])
            }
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
              <span className="text-[#57534E]">Budget (HTG) :</span>
              <input
                type="number"
                min={0}
                value={budgetEur}
                onChange={(e) => setBudgetEur(Number(e.target.value))}
                className="w-28 px-2.5 py-1.5 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent tabular-nums"
              />
            </label>
            <button
              type="submit"
              className="px-4 py-2 bg-[#102A43] text-white font-semibold"
            >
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
                  <td className="p-3 text-right tabular-nums">
                    {formatNumberFr(ad.impressions, language)}
                  </td>
                  <td className="p-3 text-right tabular-nums">
                    {formatNumberFr(ad.clicks, language)}
                  </td>
                  <td className="p-3 text-right tabular-nums">
                    {formatNumberFr(ad.budgetEur, language)} HTG
                  </td>
                  <td className="p-3 text-right">
                    <button
                      type="button"
                      onClick={() => void toggleAdStatus(ad.id)}
                      className={`px-2.5 py-1 font-semibold ${
                        ad.active
                          ? "bg-[#14532D] text-white"
                          : "border border-[#D6CEBE] dark:border-[#2C333F]"
                      }`}
                    >
                      {ad.active ? "Active" : "En pause"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <section className="space-y-3 pt-4 border-t border-[#E2DDD3] dark:border-[#262C36]">
        <h2 className="font-editorial text-2xl font-bold">
          Demandes kit média & annonceurs
        </h2>
        <div className="bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] divide-y divide-[#E2DDD3] dark:divide-[#262C36] text-xs">
          {cmsAdInquiries.length === 0 ? (
            <p className="p-4 text-[#57534E]">
              Aucune demande annonceur reçue pour le moment.
            </p>
          ) : (
            cmsAdInquiries.map((inq) => (
              <div
                key={inq.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm">{inq.company}</span>
                    <span className="text-[#102A43] dark:text-sky-300">
                      {inq.email}
                    </span>
                    <span className="text-[#57534E]">
                      · {formatFrenchDate(inq.createdAt, true, language)}
                    </span>
                  </div>
                  {inq.message && (
                    <p className="text-[#57534E] dark:text-[#D1D5DB]">
                      {inq.message}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void markAdInquiryReviewed(inq.id, !inq.reviewed)
                  }
                  className={`px-3 py-1.5 font-semibold shrink-0 ${
                    inq.reviewed
                      ? "border border-[#D6CEBE] dark:border-[#2C333F]"
                      : "bg-[#102A43] text-white"
                  }`}
                >
                  {inq.reviewed ? "Traité ✓" : "Marquer traité"}
                </button>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
};

/* 15. ABONNEMENTS ET LECTEURS (Données serveur & forfaits dynamiques) */
export const CmsSubscriptionsModule: React.FC = () => {
  const {
    plans,
    cmsSubscriptions,
    cmsAnalytics,
    permissions,
    language,
    createSubscriptionPlan,
    updateSubscriptionPlan,
    deleteSubscriptionPlan,
    pushToast,
  } = useEditorial();

  const formRef = useRef<HTMLFormElement | null>(null);
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [tagline, setTagline] = useState("");
  const [monthlyPrice, setMonthlyPrice] = useState("500");
  const [annualPrice, setAnnualPrice] = useState("5000");
  const [highlighted, setHighlighted] = useState(false);
  const [features, setFeatures] = useState<string[]>([""]);
  const [submitting, setSubmitting] = useState(false);
  const [busyPlanId, setBusyPlanId] = useState<string | null>(null);
  const [confirmDeletePlanId, setConfirmDeletePlanId] = useState<string | null>(
    null,
  );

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
            (s.billingCycle === "annual"
              ? Number(s.plan.annualPrice) / 12
              : Number(s.plan.monthlyPrice)),
          0,
        ),
    [cmsSubscriptions],
  );

  const subscribersByPlan = useMemo(() => {
    const map: Record<string, { active: number; total: number }> = {};
    for (const sub of cmsSubscriptions) {
      const pid = sub.plan?.id;
      if (!pid) continue;
      if (!map[pid]) map[pid] = { active: 0, total: 0 };
      map[pid].total += 1;
      if (sub.isActive) map[pid].active += 1;
    }
    return map;
  }, [cmsSubscriptions]);

  const resetForm = () => {
    setEditingPlanId(null);
    setName("");
    setTagline("");
    setMonthlyPrice("500");
    setAnnualPrice("5000");
    setHighlighted(false);
    setFeatures([""]);
  };

  const startEditPlan = (plan: SubscriptionPlan) => {
    setEditingPlanId(plan.id);
    setName(plan.name);
    setTagline(plan.tagline || "");
    setMonthlyPrice(String(plan.monthlyPrice));
    setAnnualPrice(String(plan.annualPrice));
    setHighlighted(Boolean(plan.highlighted));
    setFeatures(plan.features.length > 0 ? [...plan.features] : [""]);
    setConfirmDeletePlanId(null);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleFeatureChange = (index: number, value: string) => {
    setFeatures((prev) =>
      prev.map((item, idx) => (idx === index ? value : item)),
    );
  };

  const handleAddFeatureRow = () => {
    setFeatures((prev) => (prev.length >= 15 ? prev : [...prev, ""]));
  };

  const handleRemoveFeatureRow = (index: number) => {
    setFeatures((prev) => {
      if (prev.length <= 1) return [""];
      return prev.filter((_, idx) => idx !== index);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!permissions.canManageSubscriptions || submitting) return;

    const cleanName = name.trim();
    if (!cleanName) {
      pushToast("Veuillez saisir un nom pour la formule.", "warning");
      return;
    }

    const monthlyNum = Number(monthlyPrice);
    const annualNum = Number(annualPrice);
    if (
      !Number.isFinite(monthlyNum) ||
      !Number.isFinite(annualNum) ||
      monthlyNum < 0 ||
      annualNum < 0 ||
      monthlyNum > 999999.99 ||
      annualNum > 999999.99
    ) {
      pushToast(
        "Les tarifs doivent être des montants valides entre 0 et 999 999,99 HTG.",
        "warning",
      );
      return;
    }

    const cleanFeatures = features
      .map((f) => f.trim())
      .filter(Boolean)
      .slice(0, 15);

    const payload = {
      name: cleanName,
      tagline: tagline.trim(),
      monthlyPrice: Math.round(monthlyNum * 100) / 100,
      annualPrice: Math.round(annualNum * 100) / 100,
      features: cleanFeatures,
      highlighted,
    };

    setSubmitting(true);
    try {
      const ok = editingPlanId
        ? await updateSubscriptionPlan(editingPlanId, payload)
        : await createSubscriptionPlan(payload);
      if (ok) {
        resetForm();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleHighlight = async (plan: SubscriptionPlan) => {
    if (!permissions.canManageSubscriptions || busyPlanId) return;
    setBusyPlanId(plan.id);
    try {
      await updateSubscriptionPlan(plan.id, { highlighted: !plan.highlighted });
    } finally {
      setBusyPlanId(null);
    }
  };

  const handleDeletePlan = async (planId: string) => {
    if (!permissions.canManageSubscriptions || busyPlanId) return;
    setBusyPlanId(planId);
    try {
      const ok = await deleteSubscriptionPlan(planId);
      if (ok && editingPlanId === planId) {
        resetForm();
      }
      setConfirmDeletePlanId(null);
    } finally {
      setBusyPlanId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-editorial text-3xl font-bold">
            Abonnements et lecteurs
          </h1>
          <p className="text-xs text-[#57534E] mt-1">
            Configurez librement vos formules tarifaires, leurs avantages et la
            formule mise en avant sur le site public.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
        <div className="p-5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36]">
          <p className="text-[#57534E]">Abonnés actifs</p>
          <p className="font-editorial text-3xl font-bold mt-1 tabular-nums">
            {formatNumberFr(activeCount, language)}
          </p>
        </div>
        <div className="p-5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36]">
          <p className="text-[#57534E]">Revenu mensuel estimé</p>
          <p className="font-editorial text-3xl font-bold mt-1 tabular-nums">
            {formatNumberFr(Math.round(estimatedMrr), language)} HTG
          </p>
        </div>
        <div className="p-5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36]">
          <p className="text-[#57534E]">Inscrits newsletters confirmés</p>
          <p className="font-editorial text-3xl font-bold mt-1 tabular-nums">
            {formatNumberFr(
              cmsAnalytics?.kpis.confirmedNewsletterSubscribers ?? 0,
              language,
            )}
          </p>
        </div>
      </div>

      {permissions.canManageSubscriptions && (
        <form
          ref={formRef}
          onSubmit={handleSubmit}
          className="w-full p-5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] space-y-4 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E2DDD3] dark:border-[#262C36]">
            <h2 className="font-editorial text-xl font-bold">
              {editingPlanId
                ? "Modifier la formule d’abonnement"
                : "Créer une nouvelle formule d’abonnement"}
            </h2>
            {editingPlanId && (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1 px-3 py-1.5 border border-[#D6CEBE] dark:border-[#2C333F] hover:border-[#102A43]"
              >
                <X className="w-3.5 h-3.5" /> Annuler la modification
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            <label className="space-y-1 block">
              <span className="font-semibold text-[#57534E]">
                Nom de la formule *
              </span>
              <input
                type="text"
                required
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex. Numérique Essentiel"
                className="w-full px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
              />
            </label>
            <label className="space-y-1 block lg:col-span-1">
              <span className="font-semibold text-[#57534E]">Accroche</span>
              <input
                type="text"
                maxLength={240}
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                placeholder="Ex. L’essentiel de la rédaction au quotidien"
                className="w-full px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
              />
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-[#57534E]">
                Tarif mensuel (HTG) *
              </span>
              <input
                type="number"
                required
                min={0}
                max={999999.99}
                step="0.01"
                value={monthlyPrice}
                onChange={(e) => setMonthlyPrice(e.target.value)}
                className="w-full px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent tabular-nums"
              />
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-[#57534E]">
                Tarif annuel (HTG) *
              </span>
              <input
                type="number"
                required
                min={0}
                max={999999.99}
                step="0.01"
                value={annualPrice}
                onChange={(e) => setAnnualPrice(e.target.value)}
                className="w-full px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent tabular-nums"
              />
            </label>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-[#57534E]">
                Avantages inclus ({features.length}/15)
              </span>
              <button
                type="button"
                disabled={features.length >= 15}
                onClick={handleAddFeatureRow}
                className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#D6CEBE] dark:border-[#2C333F] hover:border-[#102A43] disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" /> Ajouter un avantage
              </button>
            </div>
            <div className="space-y-2">
              {features.map((feat, idx) => (
                <div
                  key={`plan-feat-${idx}`}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    maxLength={220}
                    value={feat}
                    onChange={(e) => handleFeatureChange(idx, e.target.value)}
                    placeholder={`Avantage ${idx + 1} (ex. Accès illimité aux enquêtes et archives)`}
                    className="flex-1 px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
                  />
                  <button
                    type="button"
                    aria-label="Retirer cette ligne"
                    onClick={() => handleRemoveFeatureRow(idx)}
                    className="p-2 border border-[#D6CEBE] dark:border-[#2C333F] text-[#57534E] hover:text-[#B91C1C] hover:border-[#B91C1C]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E2DDD3] dark:border-[#262C36]">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={highlighted}
                onChange={(e) => setHighlighted(e.target.checked)}
              />
              <span>
                Mettre cette formule en avant (« En vedette ») sur la page
                Abonnement
              </span>
            </label>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 bg-[#102A43] text-white font-semibold hover:bg-[#163A5F] disabled:opacity-60"
            >
              {submitting
                ? "Enregistrement..."
                : editingPlanId
                  ? "Enregistrer les modifications"
                  : "Créer la formule"}
            </button>
          </div>
        </form>
      )}

      {plans.length === 0 ? (
        <div className="p-6 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] text-xs text-[#57534E]">
          Aucune formule d’abonnement n’est configurée pour le moment. Utilisez
          le formulaire ci-dessus pour en créer une.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {plans.map((plan) => {
            const counts = subscribersByPlan[plan.id] || {
              active: 0,
              total: 0,
            };
            const isBusy = busyPlanId === plan.id;
            const isConfirmingDelete = confirmDeletePlanId === plan.id;
            return (
              <div
                key={plan.id}
                className={`p-5 bg-white dark:bg-[#151921] border text-xs flex flex-col justify-between gap-4 ${
                  plan.highlighted
                    ? "border-[#102A43] dark:border-sky-400"
                    : "border-[#E2DDD3] dark:border-[#262C36]"
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-editorial text-xl font-bold">
                      {plan.name}
                    </h2>
                    {plan.highlighted && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#102A43] text-white text-[10px] font-semibold shrink-0">
                        <Star className="w-3 h-3 fill-current" /> En vedette
                      </span>
                    )}
                  </div>
                  <p className="tabular-nums font-semibold text-sm">
                    {formatNumberFr(plan.monthlyPrice, language)} HTG / mois ·{" "}
                    {formatNumberFr(plan.annualPrice, language)} HTG / an
                  </p>
                  {plan.tagline && (
                    <p className="text-[#57534E]">{plan.tagline}</p>
                  )}
                  {plan.features.length > 0 && (
                    <ul className="pt-2 border-t border-[#E2DDD3] dark:border-[#262C36] space-y-1 text-[#57534E] dark:text-[#D1D5DB]">
                      {plan.features.map((feat, idx) => (
                        <li
                          key={`${plan.id}-f-${idx}`}
                          className="flex items-start gap-1.5"
                        >
                          <span className="text-[#102A43] dark:text-sky-300 font-bold">
                            ·
                          </span>
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="text-[11px] text-[#57534E] pt-1">
                    {counts.active} abonné(s) actif(s) · {counts.total} au total
                  </p>
                </div>

                {permissions.canManageSubscriptions && (
                  <div className="pt-3 border-t border-[#E2DDD3] dark:border-[#262C36] space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => startEditPlan(plan)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#D6CEBE] dark:border-[#2C333F] hover:border-[#102A43]"
                      >
                        <Edit3 className="w-3 h-3" /> Modifier
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleToggleHighlight(plan)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 border ${
                          plan.highlighted
                            ? "border-[#102A43] bg-[#102A43] text-white"
                            : "border-[#D6CEBE] dark:border-[#2C333F] hover:border-[#102A43]"
                        }`}
                      >
                        <Star className="w-3 h-3" />{" "}
                        {plan.highlighted
                          ? "Retirer vedette"
                          : "Mettre en avant"}
                      </button>
                      {counts.total === 0 && !isConfirmingDelete && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmDeletePlanId(plan.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#B91C1C]/40 text-[#B91C1C] hover:bg-[#B91C1C] hover:text-white ml-auto"
                        >
                          <Trash2 className="w-3 h-3" /> Supprimer
                        </button>
                      )}
                    </div>

                    {counts.total > 0 && (
                      <p className="text-[11px] text-[#57534E]">
                        Formule liée à des abonnements lecteurs : modifiable,
                        non supprimable.
                      </p>
                    )}

                    {isConfirmingDelete && (
                      <div className="flex items-center justify-between gap-2 p-2 bg-[#FEF2F2] dark:bg-[#2A1215] border border-[#B91C1C]/40">
                        <span className="text-[#B91C1C] font-semibold">
                          Supprimer « {plan.name} » ?
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleDeletePlan(plan.id)}
                            className="px-2.5 py-1 bg-[#B91C1C] text-white font-semibold"
                          >
                            {isBusy ? "Suppression..." : "Confirmer"}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmDeletePlanId(null)}
                            className="px-2.5 py-1 border border-[#D6CEBE] dark:border-[#2C333F]"
                          >
                            Annuler
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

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
                    <p className="font-semibold">
                      {sub.userName || sub.userEmail}
                    </p>
                    <p className="text-[#57534E]">{sub.userEmail}</p>
                  </td>
                  <td className="p-3 font-medium">{sub.plan.name}</td>
                  <td className="p-3">
                    {sub.billingCycle === "annual" ? "Annuelle" : "Mensuelle"}
                  </td>
                  <td className="p-3">
                    <span
                      className={
                        sub.isActive
                          ? "text-emerald-700 dark:text-emerald-400 font-semibold"
                          : "text-[#57534E]"
                      }
                    >
                      {sub.isActive ? "Actif" : "Résilié"}
                    </span>
                  </td>
                  <td className="p-3 text-right tabular-nums">
                    {formatFrenchDate(sub.startedAt, false, language)}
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
  const { publishedArticles, categories, cmsAnalytics, language } =
    useEditorial();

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
    [cmsAnalytics],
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
      <h1 className="font-editorial text-3xl font-bold">
        Statistiques d’audience
      </h1>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
        <div className="p-4 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36]">
          <p className="text-[#57534E]">Vues cumulées</p>
          <p className="font-editorial text-3xl font-bold mt-1 tabular-nums">
            {formatNumberFr(cmsAnalytics?.kpis.totalViews ?? 0, language)}
          </p>
        </div>
        <div className="p-4 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36]">
          <p className="text-[#57534E]">Articles publiés</p>
          <p className="font-editorial text-3xl font-bold mt-1 tabular-nums">
            {formatNumberFr(
              cmsAnalytics?.kpis.publishedArticles ?? publishedArticles.length,
              language,
            )}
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
            {formatNumberFr(cmsAnalytics?.kpis.registeredUsers ?? 0, language)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36]">
          <h2 className="font-editorial text-lg font-bold mb-4">
            Visiteurs et pages vues
          </h2>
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
                  <Line
                    type="monotone"
                    dataKey="visiteurs"
                    name="Visiteurs"
                    stroke="#102A43"
                    strokeWidth={2}
                  />
                  <Line
                    type="monotone"
                    dataKey="pagesVues"
                    name="Pages vues"
                    stroke="#B91C1C"
                    strokeWidth={2}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="p-5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36]">
          <h2 className="font-editorial text-lg font-bold mb-4">
            Lectures cumulées par rubrique
          </h2>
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
        <h2 className="font-editorial text-lg font-bold mb-3">
          Articles les plus lus
        </h2>
        <div className="divide-y divide-[#E2DDD3] dark:divide-[#262C36] text-xs">
          {topArticles.map((art) => (
            <div key={art.id} className="py-2.5 flex justify-between gap-4">
              <span className="font-medium">{art.title}</span>
              <span className="tabular-nums font-bold shrink-0">
                {formatNumberFr(art.views, language)} vues
              </span>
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
    texts,
    createCmsUser,
    updateCmsUserRole,
    createJobOpening,
    toggleJobOpening,
    updateJobApplicationStatus,
  } = useEditorial();
  const roles = Object.keys(texts.roles) as UserRoleId[];
  const assignableRoles = useMemo(
    () =>
      authUser?.role === "administrateur"
        ? roles
        : roles.filter((r) => r !== "administrateur"),
    [authUser?.role, roles],
  );

  const isAdmin = authUser?.role === "administrateur";
  const [newFullName, setNewFullName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newRole, setNewRole] = useState<UserRoleId>("journaliste");
  const [newPassword, setNewPassword] = useState("");
  const [newAllowGoogleLogin, setNewAllowGoogleLogin] = useState(false);
  const [creatingUser, setCreatingUser] = useState(false);
  const [createUserError, setCreateUserError] = useState<string | null>(null);
  const [createResetCounter, setCreateResetCounter] = useState(0);

  const [jobTitle, setJobTitle] = useState("");
  const [jobLocation, setJobLocation] = useState("");
  const [jobTeam, setJobTeam] = useState("Rédaction");
  const [jobContract, setJobContract] = useState("CDI");
  const [jobDesc, setJobDesc] = useState("");

  const handleCreateJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!jobTitle.trim() || !jobLocation.trim() || !jobTeam.trim()) return;
    await createJobOpening({
      title: jobTitle.trim(),
      location: jobLocation.trim(),
      team: jobTeam.trim(),
      contractType: jobContract.trim() || "CDI",
      description: jobDesc.trim(),
    });
    setJobTitle("");
    setJobDesc("");
  };

  const newUserPwdEval = useMemo(
    () =>
      evaluatePassword(newPassword, { email: newEmail, fullName: newFullName }),
    [newPassword, newEmail, newFullName],
  );

  const hasPasswordInput = newPassword.length > 0;
  const canCreateUser =
    permissions.canManageUsers &&
    Boolean(newFullName.trim()) &&
    Boolean(newEmail.trim()) &&
    (hasPasswordInput
      ? newUserPwdEval.isValid
      : isAdmin && newAllowGoogleLogin);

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
        password: hasPasswordInput ? newPassword : "",
        allowGoogleLogin: isAdmin ? newAllowGoogleLogin : false,
      });
      setNewFullName("");
      setNewEmail("");
      setNewRole("journaliste");
      setNewPassword("");
      setNewAllowGoogleLogin(false);
      setCreateResetCounter((c) => c + 1);
    } catch (err) {
      setCreateUserError(
        err instanceof ApiError
          ? err.message
          : "Impossible de créer le compte utilisateur.",
      );
    } finally {
      setCreatingUser(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <h1 className="font-editorial text-3xl font-bold">
          Utilisateurs, rôles et permissions
        </h1>
        <p className="text-sm text-[#57534E]">
          Attribuez les rôles éditoriaux et contrôlez l’état des comptes
          enregistrés. Les droits sont appliqués côté serveur à chaque requête.
        </p>

        {permissions.canManageUsers && (
          <form
            onSubmit={handleCreateUser}
            className="p-5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] space-y-4 text-xs w-full"
          >
            <h2 className="font-editorial text-xl font-bold">
              Créer un utilisateur
            </h2>
            {createUserError && (
              <div className="p-3 bg-red-50 dark:bg-red-950/30 border border-red-300 dark:border-red-800 text-[#B91C1C] dark:text-red-300">
                {createUserError}
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="block">
                <span className="text-[#57534E] dark:text-[#9CA3AF] block mb-1">
                  Nom complet
                </span>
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
                <span className="text-[#57534E] dark:text-[#9CA3AF] block mb-1">
                  Courriel professionnel
                </span>
                <input
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="prenom.nom@exemple.org"
                  className="w-full px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent text-sm"
                />
              </label>
            </div>
            <label className="block">
              <span className="text-[#57534E] dark:text-[#9CA3AF] block mb-1">
                Rôle attribué
              </span>
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as UserRoleId)}
                className="w-full px-3 py-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent text-sm"
              >
                {assignableRoles.map((r) => (
                  <option key={r} value={r}>
                    {texts.roles[r]}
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
                  Autoriser la connexion via Google (pré-accréditation Google
                  Workspace / rédaction, sans mot de passe obligatoire)
                </span>
              </label>
            )}
            <div>
              <label className="block">
                <span className="text-[#57534E] dark:text-[#9CA3AF] block mb-1">
                  {isAdmin && newAllowGoogleLogin
                    ? "Mot de passe initial (optionnel si connexion Google autorisée)"
                    : "Mot de passe initial (8 caractères minimum)"}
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
                aria-describedby={
                  !canCreateUser ? "cms-create-user-help" : undefined
                }
                className="px-5 py-2.5 bg-[#102A43] text-white font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {creatingUser
                  ? "Création en cours..."
                  : "Créer le compte utilisateur"}
              </button>
              {!canCreateUser && (
                <p
                  id="cms-create-user-help"
                  className="text-[11px] text-[#57534E] dark:text-[#9CA3AF]"
                >
                  Renseignez le nom, le courriel et un mot de passe conforme (ou
                  autorisez Google si administrateur).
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
                        {u.emailVerified ? "Vérifié" : "En attente"}
                      </td>
                      <td className="p-3">
                        <select
                          disabled={!permissions.canManageUsers || isSelf}
                          value={u.role}
                          onChange={(e) =>
                            void updateCmsUserRole(u.id, {
                              role: e.target.value as UserRoleId,
                            })
                          }
                          className="px-2.5 py-1.5 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent disabled:opacity-60"
                        >
                          {roles.map((r) => (
                            <option key={r} value={r}>
                              {texts.roles[r]}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="p-3">
                        {u.role === "lecteur" ? (
                          <span className="text-[#57534E]">
                            Autorisé (Lecteur)
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={!isAdmin || isSelf}
                            onClick={() =>
                              void updateCmsUserRole(u.id, {
                                allowGoogleLogin: !u.allowGoogleLogin,
                              })
                            }
                            title={
                              isAdmin
                                ? "Activer ou bloquer la connexion Google pour ce compte rédactionnel"
                                : "Seul un administrateur peut autoriser Google pour la rédaction"
                            }
                            className={`px-2.5 py-1 font-semibold disabled:opacity-50 ${
                              u.allowGoogleLogin
                                ? "bg-[#102A43] text-white"
                                : "border border-[#D6CEBE] dark:border-[#2C333F] text-[#57534E]"
                            }`}
                          >
                            {u.allowGoogleLogin ? "Autorisé" : "Bloqué"}
                          </button>
                        )}
                      </td>
                      <td className="p-3 text-right">
                        <button
                          type="button"
                          disabled={!permissions.canManageUsers || isSelf}
                          onClick={() =>
                            void updateCmsUserRole(u.id, {
                              isActive: !u.isActive,
                            })
                          }
                          className={`px-3 py-1 font-semibold disabled:opacity-50 ${
                            u.isActive
                              ? "bg-[#14532D] text-white"
                              : "border border-[#B91C1C] text-[#B91C1C]"
                          }`}
                        >
                          {u.isActive ? "Actif" : "Suspendu"}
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
        <h2 className="font-editorial text-xl font-bold">
          Matrice des droits par rôle
        </h2>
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
                    <td className="p-3 font-semibold">{texts.roles[r]}</td>
                    <td className="p-3">{p.canWrite ? "Oui" : "—"}</td>
                    <td className="p-3">{p.canReview ? "Oui" : "—"}</td>
                    <td className="p-3">{p.canPublish ? "Oui" : "—"}</td>
                    <td className="p-3">
                      {p.canModerateComments ? "Oui" : "—"}
                    </td>
                    <td className="p-3">{p.canManageAds ? "Oui" : "—"}</td>
                    <td className="p-3">{p.canManageUsers ? "Oui" : "—"}</td>
                    <td className="p-3">{p.canEditSettings ? "Oui" : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {permissions.canManageUsers && (
        <section className="space-y-6 pt-6 border-t border-[#E2DDD3] dark:border-[#262C36]">
          <h2 className="font-editorial text-2xl font-bold">
            Offres d’emploi & Candidatures
          </h2>

          <form
            onSubmit={handleCreateJob}
            className="p-5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] space-y-3 text-xs w-full"
          >
            <h3 className="font-editorial text-lg font-bold">
              Publier une offre sur /carrieres
            </h3>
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
                placeholder="Ville / Télétravail"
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
            <button
              type="submit"
              className="px-4 py-2 bg-[#102A43] text-white font-semibold"
            >
              Publier l’offre
            </button>
          </form>

          <div className="bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] divide-y divide-[#E2DDD3] dark:divide-[#262C36] text-xs">
            {cmsJobOpenings.map((job) => (
              <div
                key={job.id}
                className="p-4 flex items-center justify-between gap-4"
              >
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
                      ? "bg-[#14532D] text-white"
                      : "border border-[#D6CEBE] dark:border-[#2C333F]"
                  }`}
                >
                  {job.isActive ? "Ouverte" : "Clôturée"}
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
                <p className="p-4 text-[#57534E]">
                  Aucune candidature enregistrée.
                </p>
              ) : (
                cmsJobApplications.map((app) => (
                  <div
                    key={app.id}
                    className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="space-y-1 max-w-2xl">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-sm">
                          {app.applicantName}
                        </span>
                        <span className="text-[#102A43] dark:text-sky-300">
                          {app.email}
                        </span>
                        <span className="text-[#57534E]">
                          · {app.openingTitle}
                        </span>
                      </div>
                      <p className="text-[#57534E] dark:text-[#D1D5DB]">
                        {app.message}
                      </p>
                      {app.portfolioUrl &&
                        /^https?:\/\//i.test(app.portfolioUrl) && (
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
                          e.target.value as JobApplicationStatus,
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
  const { activityLogs, texts, language } = useEditorial();
  return (
    <div className="space-y-6">
      <h1 className="font-editorial text-3xl font-bold">
        Journal d’activité éditoriale
      </h1>
      <div className="bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] divide-y divide-[#E2DDD3] dark:divide-[#262C36] text-xs">
        {activityLogs.map((log) => (
          <div
            key={log.id}
            className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
          >
            <div>
              <span className="font-bold">{log.actorName}</span>{" "}
              <span className="text-[#57534E]">
                ({texts.roles[log.actorRole]})
              </span>{" "}
              — <span>{log.action}</span> :{" "}
              <span className="font-medium">{log.target}</span>
              {log.ipAddress && (
                <span className="ml-2 text-[11px] text-[#57534E] tabular-nums">
                  [IP : {log.ipAddress}]
                </span>
              )}
            </div>
            <span className="text-[#57534E] tabular-nums shrink-0">
              {formatFrenchDate(log.timestamp, true, language)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

/* 19. CONFIGURATION COMPLÈTE DE LA PLATEFORME */
export const CmsSettingsModule: React.FC = () => {
  const {
    settings,
    media,
    texts,
    updateSettings,
    uploadMediaAsset,
    pushToast,
  } = useEditorial();
  const [form, setForm] = useState(settings);
  const [saving, setSaving] = useState(false);
  const [showLogoPicker, setShowLogoPicker] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [logoDragging, setLogoDragging] = useState(false);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const handleLogoUpload = async (file: File | null) => {
    if (!file) return;
    const allowedMimes = [
      "image/png",
      "image/jpeg",
      "image/webp",
      "image/gif",
      "image/avif",
    ];
    const lowerName = file.name.toLowerCase();
    if (
      !allowedMimes.includes(file.type) ||
      lowerName.endsWith(".svg") ||
      lowerName.endsWith(".svgz")
    ) {
      pushToast(
        "Format image non pris en charge pour le logo (PNG, JPG, WebP, GIF, AVIF uniquement).",
        "warning",
      );
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      pushToast("Le fichier du logo ne doit pas dépasser 10 Mo.", "warning");
      return;
    }
    setUploadingLogo(true);
    try {
      const created = await uploadMediaAsset({
        title: `Logo ${form.magazineName || "plateforme"}`.trim(),
        assetType: "image",
        caption: "Logo officiel de la plateforme",
        credit: form.magazineName || "Plateforme",
        file,
      });
      if (created?.url) {
        setForm((prev) => ({ ...prev, logoUrl: created.url }));
        pushToast(
          "Logo téléversé. Enregistrez les paramètres pour l’appliquer partout.",
          "success",
        );
      }
    } finally {
      setUploadingLogo(false);
      if (logoInputRef.current) {
        logoInputRef.current.value = "";
      }
    }
  };

  const toggleSupportedLang = (code: SupportedLanguage) => {
    setForm((prev) => {
      const exists = prev.supportedLanguages.includes(code);
      if (exists && prev.supportedLanguages.length <= 1) {
        pushToast(
          "Au moins une langue doit rester active sur la plateforme.",
          "warning",
        );
        return prev;
      }
      const nextSupported = exists
        ? prev.supportedLanguages.filter((l) => l !== code)
        : [...prev.supportedLanguages, code];
      const nextDefault = nextSupported.includes(
        prev.defaultLanguage as SupportedLanguage,
      )
        ? prev.defaultLanguage
        : nextSupported[0];
      return {
        ...prev,
        supportedLanguages: nextSupported,
        defaultLanguage: nextDefault,
      };
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.magazineName.trim()) {
      pushToast("Le nom de la publication est requis.", "warning");
      return;
    }
    setSaving(true);
    try {
      await updateSettings({
        ...form,
        magazineName: form.magazineName.trim(),
        supportedLanguages: form.supportedLanguages.includes(
          form.defaultLanguage as SupportedLanguage,
        )
          ? form.supportedLanguages
          : [
              form.defaultLanguage as SupportedLanguage,
              ...form.supportedLanguages,
            ],
      });
    } finally {
      setSaving(false);
    }
  };

  const imageAssets = media.filter((m) => m.type === "image" && m.url);

  return (
    <div className="space-y-6 w-full">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl font-bold">
            {texts.cms.modules.settings}
          </h1>
          <p className="text-sm text-[#57534E] dark:text-[#9CA3AF] mt-1">
            Personnalisez librement le nom du média, son identité visuelle, les
            langues proposées, le bandeau supérieur, les mentions légales et le
            SEO.
          </p>
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-6 text-xs">
        {/* 1. Identité & Marque */}
        <section className="p-6 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] space-y-4">
          <div className="pb-2 border-b border-[#E2DDD3] dark:border-[#262C36]">
            <h2 className="font-editorial text-xl font-bold">
              1. Identité &amp; Marque éditoriale
            </h2>
            <p className="text-[#57534E] dark:text-[#9CA3AF]">
              Ces informations remplacent le titre, la ligne éditoriale et
              l’identité visuelle partout sur le site public et dans l’en-tête.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-[#57534E] dark:text-[#9CA3AF] block mb-1 font-medium">
                Nom de la publication
              </span>
              <input
                type="text"
                required
                value={form.magazineName}
                onChange={(e) =>
                  setForm({ ...form, magazineName: e.target.value })
                }
                placeholder="Ex. La Tribune Libre, Global Press..."
                className="w-full p-2.5 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent text-sm font-semibold"
              />
            </label>
            <label className="block">
              <span className="text-[#57534E] dark:text-[#9CA3AF] block mb-1 font-medium">
                Libellé d’édition
              </span>
              <input
                type="text"
                value={form.editionLabel}
                onChange={(e) =>
                  setForm({ ...form, editionLabel: e.target.value })
                }
                placeholder="Ex. Édition numérique internationale"
                className="w-full p-2.5 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent text-sm"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-[#57534E] dark:text-[#9CA3AF] block mb-1 font-medium">
                Slogan éditorial
              </span>
              <input
                type="text"
                value={form.slogan}
                onChange={(e) => setForm({ ...form, slogan: e.target.value })}
                className="w-full p-2.5 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent text-sm"
              />
            </label>
            <label className="block">
              <span className="text-[#57534E] dark:text-[#9CA3AF] block mb-1 font-medium">
                Zone / couverture géographique
              </span>
              <input
                type="text"
                value={form.regionCoverage}
                onChange={(e) =>
                  setForm({ ...form, regionCoverage: e.target.value })
                }
                placeholder="Ex. Couverture internationale, Édition régionale..."
                className="w-full p-2.5 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent text-sm"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[#57534E] dark:text-[#9CA3AF] font-medium">
                  Logo de la plateforme (glisser-déposer, URL ou médiathèque)
                </span>
                {imageAssets.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowLogoPicker((v) => !v)}
                    className="underline text-[#102A43] dark:text-sky-300 font-semibold"
                  >
                    {showLogoPicker
                      ? "Fermer la médiathèque"
                      : "Choisir dans la médiathèque"}
                  </button>
                )}
              </div>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setLogoDragging(true);
                }}
                onDragLeave={() => setLogoDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setLogoDragging(false);
                  const dropped = e.dataTransfer.files?.[0] || null;
                  void handleLogoUpload(dropped);
                }}
                className={`border-2 border-dashed p-4 transition-colors ${
                  logoDragging
                    ? "border-[#B91C1C] bg-[#FAF8F4] dark:bg-[#0D1014]"
                    : "border-[#D6CEBE] dark:border-[#2C333F] bg-[#FAF8F4]/60 dark:bg-[#0D1014]/60"
                }`}
              >
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
                  className="hidden"
                  onChange={(e) => {
                    const selected = e.target.files?.[0] || null;
                    void handleLogoUpload(selected);
                  }}
                />
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  {form.logoUrl && /^(https?:\/\/|\/)/i.test(form.logoUrl) ? (
                    <div className="relative shrink-0">
                      <img
                        src={form.logoUrl}
                        alt="Aperçu logo"
                        className="h-14 max-w-[160px] object-contain border border-[#D6CEBE] dark:border-[#2C333F] p-1.5 bg-white dark:bg-[#151921]"
                      />
                    </div>
                  ) : (
                    <div className="h-14 w-14 shrink-0 border border-dashed border-[#D6CEBE] dark:border-[#2C333F] flex items-center justify-center text-[#57534E] dark:text-[#9CA3AF]">
                      <Upload className="w-5 h-5" />
                    </div>
                  )}

                  <div className="flex-1 space-y-1.5">
                    <p className="text-[11px] text-[#57534E] dark:text-[#9CA3AF]">
                      Glissez-déposez un logo (PNG, JPG, WebP, GIF, AVIF — max
                      10 Mo) ou importez un fichier.
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={uploadingLogo}
                        onClick={() => logoInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#102A43] text-white font-semibold hover:bg-[#163A5F] disabled:opacity-60"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>
                          {uploadingLogo
                            ? "Téléversement..."
                            : "Importer un logo"}
                        </span>
                      </button>
                      {form.logoUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({ ...prev, logoUrl: "" }))
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#D6CEBE] dark:border-[#2C333F] text-[#B91C1C] font-semibold"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Retirer</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <input
                type="text"
                value={form.logoUrl}
                onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
                placeholder="Ou coller une URL : https://... ou /media/..."
                className="w-full p-2.5 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent text-sm"
              />

              {showLogoPicker && imageAssets.length > 0 && (
                <div className="grid grid-cols-4 gap-2 max-h-36 overflow-y-auto p-2 border border-[#E2DDD3] dark:border-[#262C36] bg-[#FAF8F4] dark:bg-[#0D1014]">
                  {imageAssets.map((img) => (
                    <button
                      key={img.id}
                      type="button"
                      onClick={() => {
                        setForm({ ...form, logoUrl: img.url });
                        setShowLogoPicker(false);
                      }}
                      className="border border-[#D6CEBE] hover:border-[#102A43] p-1 text-left"
                    >
                      <img
                        src={img.url}
                        alt={img.title}
                        className="w-full h-12 object-cover"
                      />
                      <span className="block truncate text-[10px] mt-0.5">
                        {img.title}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2.5">
              <label className="block">
                <span className="text-[#57534E] dark:text-[#9CA3AF] block mb-1 font-medium">
                  Favicon de repli (URL)
                </span>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={form.faviconUrl}
                    onChange={(e) =>
                      setForm({ ...form, faviconUrl: e.target.value })
                    }
                    placeholder="https://... ou /media/..."
                    className="flex-1 p-2.5 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent text-sm"
                  />
                  {form.faviconUrl &&
                    /^(https?:\/\/|\/)/i.test(form.faviconUrl) && (
                      <img
                        src={form.faviconUrl}
                        alt="Aperçu favicon"
                        className="h-10 w-10 object-contain border border-[#D6CEBE] dark:border-[#2C333F] p-1 bg-white dark:bg-[#151921]"
                      />
                    )}
                </div>
              </label>
              <p className="text-[11px] text-[#57534E] dark:text-[#9CA3AF]">
                Le logo importé s’affiche automatiquement dans l’onglet du
                navigateur ; ce champ ou l’icône par défaut sert de repli si
                aucun logo n’est défini.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-[#57534E] dark:text-[#9CA3AF] block mb-1 font-medium">
                Couleur principale (hex)
              </span>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={
                    /^#[0-9a-fA-F]{6}$/.test(form.primaryColor)
                      ? form.primaryColor
                      : "#102A43"
                  }
                  onChange={(e) =>
                    setForm({ ...form, primaryColor: e.target.value })
                  }
                  className="h-10 w-12 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent cursor-pointer"
                />
                <input
                  type="text"
                  value={form.primaryColor}
                  onChange={(e) =>
                    setForm({ ...form, primaryColor: e.target.value })
                  }
                  className="flex-1 p-2.5 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent font-mono"
                />
              </div>
            </label>
            <label className="block">
              <span className="text-[#57534E] dark:text-[#9CA3AF] block mb-1 font-medium">
                Couleur d’accentuation (hex)
              </span>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={
                    /^#[0-9a-fA-F]{6}$/.test(form.accentColor)
                      ? form.accentColor
                      : "#B91C1C"
                  }
                  onChange={(e) =>
                    setForm({ ...form, accentColor: e.target.value })
                  }
                  className="h-10 w-12 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent cursor-pointer"
                />
                <input
                  type="text"
                  value={form.accentColor}
                  onChange={(e) =>
                    setForm({ ...form, accentColor: e.target.value })
                  }
                  className="flex-1 p-2.5 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent font-mono"
                />
              </div>
            </label>
          </div>
        </section>

        {/* 2. Langues & Bandeau supérieur */}
        <section className="p-6 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] space-y-4">
          <div className="pb-2 border-b border-[#E2DDD3] dark:border-[#262C36]">
            <h2 className="font-editorial text-xl font-bold">
              2. Langues &amp; Bandeau supérieur
            </h2>
            <p className="text-[#57534E] dark:text-[#9CA3AF]">
              Contrôlez les langues proposées aux lecteurs et décidez si le
              bandeau d’informations pratiques (météo / indicateurs) doit
              apparaître en haut du site.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-[#57534E] dark:text-[#9CA3AF] block mb-1 font-medium">
                Langue par défaut
              </span>
              <select
                value={form.defaultLanguage}
                onChange={(e) => {
                  const nextLang = e.target.value as SupportedLanguage;
                  setForm((prev) => ({
                    ...prev,
                    defaultLanguage: nextLang,
                    supportedLanguages: prev.supportedLanguages.includes(
                      nextLang,
                    )
                      ? prev.supportedLanguages
                      : [...prev.supportedLanguages, nextLang],
                  }));
                }}
                className="w-full p-2.5 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent text-sm"
              >
                {LANGUAGE_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.label} ({opt.short})
                  </option>
                ))}
              </select>
            </label>

            <div>
              <span className="text-[#57534E] dark:text-[#9CA3AF] block mb-2 font-medium">
                Langues activées dans le sélecteur
              </span>
              <div className="flex flex-wrap gap-3">
                {LANGUAGE_OPTIONS.map((opt) => {
                  const active = form.supportedLanguages.includes(opt.code);
                  return (
                    <label
                      key={opt.code}
                      className={`inline-flex items-center gap-2 px-3 py-2 border cursor-pointer ${
                        active
                          ? "border-[#102A43] bg-[#EFECE5] dark:bg-[#1B2028]"
                          : "border-[#D6CEBE] dark:border-[#2C333F]"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={active}
                        onChange={() => toggleSupportedLang(opt.code)}
                      />
                      <span className="font-semibold">{opt.label}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>

          <label className="flex items-start gap-2.5 cursor-pointer pt-2">
            <input
              type="checkbox"
              checked={form.showUtilityTicker}
              onChange={(e) =>
                setForm({ ...form, showUtilityTicker: e.target.checked })
              }
              className="mt-0.5"
            />
            <span>
              <strong>
                Afficher le bandeau météo / indicateurs en haut du site
              </strong>{" "}
              (désactivé par défaut afin que la plateforme reste neutre
              vis-à-vis de tout pays).
            </span>
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-[#57534E] dark:text-[#9CA3AF] block mb-1">
                Indicateur météo libre (affiché si activé)
              </span>
              <input
                type="text"
                value={form.weatherDisplay}
                onChange={(e) =>
                  setForm({ ...form, weatherDisplay: e.target.value })
                }
                placeholder="Ex. 22 °C · Dakar / Montréal / Bruxelles"
                className="w-full p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
              />
            </label>
            <label className="block">
              <span className="text-[#57534E] dark:text-[#9CA3AF] block mb-1">
                Indicateur financier ou de change libre (affiché si activé)
              </span>
              <input
                type="text"
                value={form.exchangeDisplay}
                onChange={(e) =>
                  setForm({ ...form, exchangeDisplay: e.target.value })
                }
                placeholder="Ex. 1 USD = 132 HTG · Port-au-Prince 29 °C"
                className="w-full p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
              />
            </label>
          </div>
        </section>

        {/* 3. Contact & Mentions légales */}
        <section className="p-6 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] space-y-4">
          <div className="pb-2 border-b border-[#E2DDD3] dark:border-[#262C36]">
            <h2 className="font-editorial text-xl font-bold">
              3. Contact &amp; Mentions légales
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-[#57534E] dark:text-[#9CA3AF] block mb-1 font-medium">
                Courriel de contact général
              </span>
              <input
                type="email"
                value={form.contactEmail}
                onChange={(e) =>
                  setForm({ ...form, contactEmail: e.target.value })
                }
                placeholder="redaction@exemple.org"
                className="w-full p-2.5 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent text-sm"
              />
            </label>
            <label className="block">
              <span className="text-[#57534E] dark:text-[#9CA3AF] block mb-1 font-medium">
                Société éditrice / Directeur de publication
              </span>
              <input
                type="text"
                value={form.legalPublisher}
                onChange={(e) =>
                  setForm({ ...form, legalPublisher: e.target.value })
                }
                className="w-full p-2.5 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent text-sm"
              />
            </label>
          </div>
          <label className="block">
            <span className="text-[#57534E] dark:text-[#9CA3AF] block mb-1 font-medium">
              Adresse légale de l’éditeur
            </span>
            <input
              type="text"
              value={form.legalAddress}
              onChange={(e) =>
                setForm({ ...form, legalAddress: e.target.value })
              }
              className="w-full p-2.5 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent text-sm"
            />
          </label>
          <label className="block">
            <span className="text-[#57534E] dark:text-[#9CA3AF] block mb-1 font-medium">
              Note de bas de page / mention éditoriale
            </span>
            <input
              type="text"
              value={form.demoDisclaimer}
              onChange={(e) =>
                setForm({ ...form, demoDisclaimer: e.target.value })
              }
              className="w-full p-2.5 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent text-sm"
            />
          </label>
        </section>

        {/* 4. SEO, Cookies & Réseaux sociaux */}
        <section className="p-6 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] space-y-4">
          <div className="pb-2 border-b border-[#E2DDD3] dark:border-[#262C36]">
            <h2 className="font-editorial text-xl font-bold">
              4. SEO, Cookies &amp; Réseaux sociaux
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <label className="md:col-span-2 block">
              <span className="text-[#57534E] dark:text-[#9CA3AF] block mb-1 font-medium">
                Titre SEO global
              </span>
              <input
                type="text"
                value={form.seoGlobalTitle}
                onChange={(e) =>
                  setForm({ ...form, seoGlobalTitle: e.target.value })
                }
                className="w-full p-2.5 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent text-sm"
              />
            </label>
            <label className="block">
              <span className="text-[#57534E] dark:text-[#9CA3AF] block mb-1 font-medium">
                Version politique cookies
              </span>
              <input
                type="text"
                value={form.cookiesPolicyVersion}
                onChange={(e) =>
                  setForm({ ...form, cookiesPolicyVersion: e.target.value })
                }
                className="w-full p-2.5 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent text-sm"
              />
            </label>
          </div>

          <label className="block">
            <span className="text-[#57534E] dark:text-[#9CA3AF] block mb-1 font-medium">
              Méta-description SEO globale
            </span>
            <textarea
              rows={2}
              value={form.seoGlobalDescription}
              onChange={(e) =>
                setForm({ ...form, seoGlobalDescription: e.target.value })
              }
              className="w-full p-2.5 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent text-sm"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {(
              ["x", "facebook", "linkedin", "instagram", "youtube"] as const
            ).map((net) => (
              <label key={net} className="block">
                <span className="text-[#57534E] dark:text-[#9CA3AF] block mb-1 uppercase font-semibold">
                  {net}
                </span>
                <input
                  type="url"
                  value={form.socialLinks[net] || ""}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      socialLinks: {
                        ...form.socialLinks,
                        [net]: e.target.value,
                      },
                    })
                  }
                  placeholder={`https://${net}.com/...`}
                  className="w-full p-2 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
                />
              </label>
            ))}
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-3 bg-[#102A43] text-white font-semibold hover:bg-[#163A5F] disabled:opacity-60"
          >
            {saving ? "Enregistrement..." : "Enregistrer la configuration"}
          </button>
        </div>
      </form>
    </div>
  );
};

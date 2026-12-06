/* Page d'accueil éditoriale complète de Le Méridien */
import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Headphones,
  Play,
  Volume2,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EditorialImage } from '../components/common/EditorialImage';
import { SeoHead } from '../components/common/SeoHead';
import { AdSlot, ArticleCard, HeroStory } from '../components/editorial/ArticleCard';
import { useEditorial } from '../context/EditorialContext';
import { translateCategoryName, translateSubtopicName } from '../i18n/translations';
import { formatNumberFr, formatRelativeTime } from '../utils/formatters';

export const HomePage: React.FC = () => {
  const {
    isLoading,
    publishedArticles,
    categories,
    videos,
    podcasts,
    galleries,
    dossiers,
    polls,
    votedPolls,
    votePoll,
    events,
    ads,
    keyFigure,
    settings,
    texts,
    language,
    setActivePodcast,
    subscribeEmailNewsletter,
    pushToast,
  } = useEditorial();

  const [videoOffset, setVideoOffset] = useState(0);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterDone, setNewsletterDone] = useState(false);

  const heroArticle = useMemo(
    () => publishedArticles.find((a) => a.isFeatured) || publishedArticles[0],
    [publishedArticles]
  );

  const subFeatured = useMemo(() => {
    const picked = publishedArticles.filter(
      (a) => a.id !== heroArticle?.id && a.isSubFeatured
    );
    if (picked.length >= 3) return picked.slice(0, 3);
    const extras = publishedArticles.filter(
      (a) => a.id !== heroArticle?.id && !picked.some((p) => p.id === a.id)
    );
    return [...picked, ...extras].slice(0, 3);
  }, [publishedArticles, heroArticle]);

  const latestFeed = useMemo(
    () => publishedArticles.filter((a) => a.id !== heroArticle?.id).slice(0, 6),
    [publishedArticles, heroArticle]
  );

  const mostRead = useMemo(
    () => [...publishedArticles].sort((a, b) => b.views - a.views).slice(0, 5),
    [publishedArticles]
  );

  const dontMiss = useMemo(
    () => publishedArticles.filter((a) => a.isDontMiss).slice(0, 4),
    [publishedArticles]
  );

  const opinions = useMemo(
    () => publishedArticles.filter((a) => a.badge === 'Opinion').slice(0, 3),
    [publishedArticles]
  );

  const briefs = useMemo(() => publishedArticles.slice(12, 18), [publishedArticles]);

  const activePoll = useMemo(() => polls.find((p) => p.isActive) || polls[0], [polls]);
  const totalPollVotes = useMemo(
    () => activePoll?.options.reduce((acc, o) => acc + o.votes, 0) || 0,
    [activePoll]
  );

  const bannerAd = ads.find((a) => a.placement === 'banniere_haut' && a.active);
  const sidebarAd = ads.find((a) => a.placement === 'rectangle_sidebar' && a.active);
  const nativeAd = ads.find((a) => a.placement === 'native_accueil' && a.active);

  const visibleVideos = videos.slice(videoOffset, videoOffset + 3);

  const handleNewsletterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.includes('@') || !newsletterEmail.includes('.')) {
      pushToast(texts.home.newsletterInvalid, 'warning');
      return;
    }
    void subscribeEmailNewsletter(newsletterEmail.trim());
    setNewsletterDone(true);
    setNewsletterEmail('');
  };

  return (
    <main className="w-full max-w-[1280px] mx-auto px-4 md:px-6 pt-6 md:pt-8 space-y-14">
      <SeoHead
        title={`${settings.magazineName} — ${settings.slogan}`}
        description={settings.seoGlobalDescription}
      />

      {isLoading && publishedArticles.length === 0 && (
        <section className="py-12 text-center text-sm text-[#57534E] dark:text-[#9CA3AF]">
          {texts.home.loadingEdition}
        </section>
      )}

      {/* 1. GRANDE UNE + 3 SOUS-UNES */}
      {heroArticle && (
        <section aria-label={texts.home.featuredAria} className="grid grid-cols-1 lg:grid-cols-12 gap-8 pb-10 border-b border-[#E2DDD3] dark:border-[#262C36]">
          <div className="lg:col-span-8 min-w-0">
            <HeroStory article={heroArticle} />
          </div>
          <div className="lg:col-span-4 min-w-0 lg:border-l lg:border-[#E2DDD3] lg:dark:border-[#262C36] lg:pl-8 flex flex-col justify-between">
            <div>
              <h2 className="text-xs uppercase tracking-[0.18em] font-semibold text-[#57534E] dark:text-[#9CA3AF] pb-3 border-b border-[#E2DDD3] dark:border-[#262C36]">
                {texts.home.alsoFollow}
              </h2>
              <div className="divide-y divide-[#E2DDD3] dark:divide-[#262C36]">
                {subFeatured.map((art) => (
                  <div key={art.id} className="py-4">
                    <ArticleCard article={art} variant="horizontal" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Emplacement publicitaire bannière clairement étiqueté */}
      <AdSlot campaign={bannerAd} variant="banner" />

      {/* 2 & 3. DERNIÈRES ACTUALITÉS + LES PLUS LUS + À NE PAS MANQUER */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 pb-10 border-b border-[#E2DDD3] dark:border-[#262C36]">
        {/* Colonne flux chronologique */}
        <div className="lg:col-span-7 min-w-0">
          <div className="flex items-center justify-between pb-3 border-b-2 border-[#141413] dark:border-[#FAF8F4] mb-4">
            <h2 className="font-editorial text-2xl font-bold">{texts.home.latestTitle}</h2>
            <Link to="/recherche" className="text-xs font-medium uppercase tracking-wider hover:underline shrink-0">
              {texts.home.seeAll}
            </Link>
          </div>
          <div className="divide-y divide-[#E2DDD3] dark:divide-[#262C36]">
            {latestFeed.map((art) => (
              <ArticleCard key={art.id} article={art} variant="horizontal" />
            ))}
          </div>
        </div>

        {/* Colonne Les plus lus + À ne pas manquer + Publicité */}
        <div className="lg:col-span-5 min-w-0 space-y-10">
          <div>
            <h2 className="font-editorial text-2xl font-bold pb-3 border-b-2 border-[#141413] dark:border-[#FAF8F4] mb-4">
              {texts.home.mostReadTitle}
            </h2>
            <ol className="divide-y divide-[#E2DDD3] dark:divide-[#262C36]">
              {mostRead.map((art, index) => (
                <li key={art.id} className="py-3.5 flex items-start gap-4 group">
                  <span className="font-editorial text-3xl font-bold text-[#D6CEBE] dark:text-[#374151] tabular-nums leading-none w-7 shrink-0">
                    {index + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs uppercase tracking-wider text-[#57534E] dark:text-[#9CA3AF]">
                      {translateCategoryName(art.category, categories.find((c) => c.slug === art.category)?.name || art.category, language)} ·{' '}
                      <span className="tabular-nums">
                        {formatNumberFr(art.views, language)} {texts.home.viewsSuffix}
                      </span>
                    </div>
                    <Link to={`/article/${art.slug}`} className="block mt-1">
                      <h3 className="font-editorial text-base font-semibold leading-snug group-hover:text-[#B91C1C] dark:group-hover:text-red-400">
                        {art.title}
                      </h3>
                    </Link>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <div>
            <h2 className="font-editorial text-xl font-bold pb-2 border-b border-[#E2DDD3] dark:border-[#262C36] mb-4">
              {texts.home.dontMissTitle}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
              {dontMiss.map((art) => (
                <ArticleCard key={art.id} article={art} variant="compact" />
              ))}
            </div>
          </div>

          {/* Sondage interactif en Une */}
          {activePoll && (
            <div className="p-6 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36]">
              <div className="flex items-center justify-between text-xs text-[#57534E] dark:text-[#9CA3AF]">
                <span className="uppercase tracking-widest font-semibold text-[#B91C1C] dark:text-red-400">
                  {texts.home.pollTitle}
                </span>
                <span className="tabular-nums">
                  {formatNumberFr(totalPollVotes, language)} {texts.home.votesSuffix}
                </span>
              </div>
              <h3 className="font-editorial text-xl font-bold mt-2 mb-4">{activePoll.question}</h3>
              <div className="space-y-2.5">
                {activePoll.options.map((opt) => {
                  const userChoice = votedPolls[activePoll.id];
                  const hasVoted = Boolean(userChoice);
                  const showResults = hasVoted || !activePoll.isActive;
                  const pct =
                    totalPollVotes > 0 ? Math.round((opt.votes / totalPollVotes) * 100) : 0;

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={hasVoted || !activePoll.isActive}
                      onClick={() => votePoll(activePoll.id, opt.id)}
                      className={`w-full text-left relative border p-3 transition-colors overflow-hidden ${
                        userChoice === opt.id
                          ? 'border-[#102A43] dark:border-sky-400 font-semibold'
                          : 'border-[#E2DDD3] dark:border-[#262C36] hover:border-[#102A43]'
                      }`}
                    >
                      {showResults && (
                        <div
                          className="absolute inset-y-0 left-0 bg-[#EFECE5] dark:bg-[#1E2530] transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      )}
                      <div className="relative flex items-center justify-between gap-3 text-sm">
                        <span>{opt.label}</span>
                        {showResults && <span className="tabular-nums font-semibold shrink-0">{pct} %</span>}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <AdSlot campaign={sidebarAd} variant="sidebar" />
        </div>
      </section>

      {/* 4. BLOCS PAR RUBRIQUE (6 rubriques avec mise en page variée) */}
      <section className="space-y-12 pb-10 border-b border-[#E2DDD3] dark:border-[#262C36]">
        {categories.slice(0, 6).map((cat, idx) => {
          const catArticles = publishedArticles.filter((a) => a.category === cat.slug).slice(0, 4);
          if (catArticles.length === 0) return null;

          return (
            <div key={cat.slug} className="pt-2">
              <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2 border-b-2 border-[#141413] dark:border-[#FAF8F4] mb-6">
                <div className="flex items-baseline gap-4 min-w-0">
                  <h2 className="font-editorial text-2xl font-bold">
                    {translateCategoryName(cat.slug, cat.name, language)}
                  </h2>
                  <span className="hidden md:inline text-xs text-[#57534E] dark:text-[#9CA3AF]">
                    {cat.subtopics.map((sub) => translateSubtopicName(sub, language)).join(' · ')}
                  </span>
                </div>
                <Link
                  to={`/rubrique/${cat.slug}`}
                  className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wider hover:text-[#B91C1C] shrink-0"
                >
                  <span>
                    {texts.home.allInCategoryPrefix}{' '}
                    {translateCategoryName(cat.slug, cat.name, language)}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {idx % 2 === 0 ? (
                /* Mise en page asymétrique 1 vedette + 3 cartes */
                <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                  <div className="md:col-span-5 min-w-0">
                    <ArticleCard article={catArticles[0]} />
                  </div>
                  <div className="md:col-span-7 min-w-0 grid grid-cols-1 sm:grid-cols-2 gap-6">
                    {catArticles.slice(1, 4).map((art) => (
                      <ArticleCard key={art.id} article={art} showImage={false} />
                    ))}
                  </div>
                </div>
              ) : (
                /* Grille 4 colonnes équilibrée */
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  {catArticles.map((art) => (
                    <ArticleCard key={art.id} article={art} />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </section>

      {/* 5. VIDÉOS, PODCASTS & GALERIES PHOTOS */}
      <section className="space-y-12 pb-10 border-b border-[#E2DDD3] dark:border-[#262C36]">
        {/* Carrousel Vidéos */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b-2 border-[#141413] dark:border-[#FAF8F4] mb-6">
            <h2 className="font-editorial text-2xl font-bold">{texts.home.videosTitle}</h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={videoOffset === 0}
                onClick={() => setVideoOffset((o) => Math.max(0, o - 1))}
                aria-label={texts.home.prevVideos}
                className="p-1.5 border border-[#D6CEBE] dark:border-[#2C333F] disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={videoOffset + 3 >= videos.length}
                onClick={() => setVideoOffset((o) => Math.min(videos.length - 3, o + 1))}
                aria-label={texts.home.nextVideos}
                className="p-1.5 border border-[#D6CEBE] dark:border-[#2C333F] disabled:opacity-40"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <Link to="/videos" className="ml-2 text-xs font-semibold uppercase tracking-wider hover:underline">
                {texts.home.seeAll}
              </Link>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {visibleVideos.map((v) => (
              <Link key={v.id} to="/videos" className="group block">
                <div className="relative overflow-hidden">
                  <EditorialImage src={v.thumbnail} alt={v.title} aspectClass="aspect-video" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent flex items-end justify-between p-3 text-white">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span className="tabular-nums">{v.duration}</span>
                    </span>
                    <span className="text-[11px] uppercase tracking-wider">
                      {translateCategoryName(v.category, categories.find((c) => c.slug === v.category)?.name || v.category, language)}
                    </span>
                  </div>
                </div>
                <h3 className="font-editorial text-lg font-semibold mt-2.5 group-hover:text-[#B91C1C]">
                  {v.title}
                </h3>
                <p className="text-xs text-[#57534E] dark:text-[#9CA3AF] mt-1">{v.authorName}</p>
              </Link>
            ))}
          </div>
        </div>

        {/* Podcasts + Galeries */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-6 min-w-0">
            <div className="flex items-center justify-between pb-3 border-b border-[#E2DDD3] dark:border-[#262C36] mb-4">
              <h2 className="font-editorial text-2xl font-bold flex items-center gap-2">
                <Headphones className="w-5 h-5 text-[#102A43] dark:text-sky-300" />
                <span>{texts.home.podcastsTitle}</span>
              </h2>
              <Link to="/podcasts" className="text-xs font-semibold uppercase tracking-wider hover:underline">
                {texts.home.seeAll}
              </Link>
            </div>
            <div className="divide-y divide-[#E2DDD3] dark:divide-[#262C36]">
              {podcasts.map((pod) => (
                <div key={pod.id} className="py-3.5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-xs text-[#57534E] dark:text-[#9CA3AF]">
                      {pod.series} · {texts.home.episodePrefix} {pod.episodeNumber} · {pod.durationLabel}
                    </div>
                    <h3 className="font-editorial text-base font-semibold mt-0.5 truncate">
                      {pod.title}
                    </h3>
                    <p className="text-xs text-[#57534E] dark:text-[#9CA3AF] mt-0.5">
                      {pod.hostName}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActivePodcast(pod)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-[#102A43] dark:border-[#FAF8F4] hover:bg-[#102A43] hover:text-white dark:hover:bg-[#FAF8F4] dark:hover:text-[#141413] transition-colors shrink-0"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>{texts.article.listenArticle}</span>
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 min-w-0">
            <div className="flex items-center justify-between pb-3 border-b border-[#E2DDD3] dark:border-[#262C36] mb-4">
              <h2 className="font-editorial text-2xl font-bold">{texts.home.galleriesTitle}</h2>
              <Link to="/galeries" className="text-xs font-semibold uppercase tracking-wider hover:underline">
                {texts.home.seeAll}
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {galleries.slice(0, 4).map((gal) => (
                <Link key={gal.id} to="/galeries" className="group block">
                  {gal.photos[0]?.src && (
                    <EditorialImage
                      src={gal.photos[0].src}
                      alt={gal.title}
                      aspectClass="aspect-[4/3]"
                    />
                  )}
                  <div className="mt-2 text-xs text-[#57534E] dark:text-[#9CA3AF]">
                    {gal.photographer} · {gal.photos.length} {texts.home.photosSuffix}
                  </div>
                  <h3 className="font-editorial text-base font-semibold leading-snug mt-0.5 group-hover:text-[#B91C1C]">
                    {gal.title}
                  </h3>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 6 & 7. DOSSIERS SPÉCIAUX + OPINIONS & ÉDITORIAUX */}
      <section className="space-y-12 pb-10 border-b border-[#E2DDD3] dark:border-[#262C36]">
        <div>
          <div className="flex items-center justify-between pb-3 border-b-2 border-[#141413] dark:border-[#FAF8F4] mb-6">
            <h2 className="font-editorial text-2xl font-bold">{texts.home.dossiersTitle}</h2>
            <Link to="/dossiers" className="text-xs font-semibold uppercase tracking-wider hover:underline">
              {texts.home.seeAll}
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {dossiers.map((dos) => (
              <Link
                key={dos.id}
                to="/dossiers"
                className="group border border-[#E2DDD3] dark:border-[#262C36] bg-white dark:bg-[#151921] flex flex-col"
              >
                <EditorialImage src={dos.coverImage} alt={dos.title} aspectClass="aspect-[16/9]" />
                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <span className="text-xs uppercase tracking-widest text-[#102A43] dark:text-sky-300 font-semibold">
                      {texts.home.specialReportBadge} · {dos.articleIds.length} {texts.home.partsSuffix}
                    </span>
                    <h3 className="font-editorial text-xl font-bold mt-1.5 group-hover:text-[#B91C1C]">
                      {dos.title}
                    </h3>
                    <p className="text-sm text-[#57534E] dark:text-[#9CA3AF] mt-2 line-clamp-3">
                      {dos.description}
                    </p>
                  </div>
                  <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wider">
                    {texts.home.exploreDossier} <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between pb-3 border-b border-[#E2DDD3] dark:border-[#262C36] mb-6">
            <h2 className="font-editorial text-2xl font-bold">{texts.home.opinionsTitle}</h2>
            <Link to="/recherche?badge=Opinion" className="text-xs font-semibold uppercase tracking-wider hover:underline">
              {texts.home.seeAll}
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {opinions.map((op) => (
              <ArticleCard key={op.id} article={op} variant="opinion" />
            ))}
          </div>
        </div>
      </section>

      {/* 8. BLOC NEWSLETTER */}
      <section className="pb-10 border-b border-[#E2DDD3] dark:border-[#262C36]">
        <div className="p-7 bg-[#102A43] text-white flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-xl">
            <span className="text-xs uppercase tracking-[0.2em] text-sky-200">
              {texts.utility.newsletter}
            </span>
            <h2 className="font-editorial text-3xl font-bold mt-2">{texts.home.newsletterTitle}</h2>
            <p className="text-sm text-white/80 mt-2 leading-relaxed">
              {texts.home.newsletterSubtitle}
            </p>
          </div>

          {newsletterDone ? (
            <div className="p-4 bg-white/10 border border-white/20 text-sm shrink-0">
              {texts.home.newsletterSuccess}
            </div>
          ) : (
            <form
              onSubmit={handleNewsletterSubmit}
              className="flex flex-col sm:flex-row gap-2 w-full lg:w-auto lg:min-w-[420px]"
            >
              <label htmlFor="home-newsletter" className="sr-only">
                {texts.home.emailLabel}
              </label>
              <input
                id="home-newsletter"
                type="email"
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder={texts.home.newsletterPlaceholder}
                className="flex-1 px-4 py-2.5 text-sm bg-white text-[#141413] focus:outline-none"
              />
              <button
                type="submit"
                className="px-5 py-2.5 text-sm font-semibold bg-[#B91C1C] text-white hover:bg-[#991B1B] whitespace-nowrap"
              >
                {texts.home.newsletterCta}
              </button>
            </form>
          )}
        </div>
      </section>

      {/* 10 & 11. AGENDA, BRÈVES, CHIFFRE DU JOUR (INFOGRAPHIE) & PUBLICITÉ NATIVE */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Agenda */}
        <div className="lg:col-span-4 min-w-0">
          <div className="flex items-center justify-between pb-2 border-b border-[#E2DDD3] dark:border-[#262C36] mb-4">
            <h2 className="font-editorial text-xl font-bold flex items-center gap-2">
              <Calendar className="w-4 h-4" />
              <span>{texts.home.agendaTitle}</span>
            </h2>
            <Link to="/agenda" className="text-xs font-semibold uppercase tracking-wider hover:underline">
              {texts.home.seeAll}
            </Link>
          </div>
          <div className="divide-y divide-[#E2DDD3] dark:divide-[#262C36]">
            {events.slice(0, 4).map((ev) => (
              <div key={ev.id} className="py-3">
                <div className="text-xs text-[#B91C1C] dark:text-red-400 font-semibold tabular-nums">
                  {ev.date} · {ev.time} · {ev.city}
                </div>
                <p className="font-editorial font-semibold text-sm mt-0.5">{ev.title}</p>
                <p className="text-xs text-[#57534E] dark:text-[#9CA3AF] mt-0.5">{ev.venue}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Brèves */}
        <div className="lg:col-span-4 min-w-0">
          <h2 className="font-editorial text-xl font-bold pb-2 border-b border-[#E2DDD3] dark:border-[#262C36] mb-4">
            {texts.home.briefsTitle}
          </h2>
          <div className="divide-y divide-[#E2DDD3] dark:divide-[#262C36]">
            {briefs.map((b) => (
              <Link key={b.id} to={`/article/${b.slug}`} className="block py-2.5 group">
                <span className="text-[11px] uppercase tracking-wider text-[#57534E] dark:text-[#9CA3AF] tabular-nums">
                  {translateCategoryName(b.category, categories.find((c) => c.slug === b.category)?.name || b.category, language)} · {formatRelativeTime(b.publishedAt, language)}
                </span>
                <p className="text-sm font-medium mt-0.5 group-hover:text-[#B91C1C]">{b.title}</p>
              </Link>
            ))}
          </div>
        </div>

        {/* Chiffre du jour + Publicité native */}
        <div className="lg:col-span-4 min-w-0 space-y-6">
          <div className="p-5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36]">
            <span className="text-xs uppercase tracking-widest text-[#57534E] dark:text-[#9CA3AF]">
              {texts.home.keyFigureTitle}
            </span>
            {keyFigure.valueLabel ? (
              <>
                <p className="font-editorial text-4xl font-bold text-[#102A43] dark:text-sky-300 mt-1 tabular-nums">
                  {keyFigure.valueLabel}
                </p>
                <p className="text-xs text-[#57534E] dark:text-[#9CA3AF] mt-1 mb-4">
                  {keyFigure.description}
                </p>
                {keyFigure.series.length > 0 ? (
                  <div className="h-36 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={keyFigure.series}>
                        <XAxis dataKey="annee" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} width={36} />
                        <Tooltip />
                        <Bar dataKey="valeur" fill="#102A43" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <p className="text-xs text-[#57534E] dark:text-[#9CA3AF]">
                    {texts.home.chartEmpty}
                  </p>
                )}
              </>
            ) : (
              <p className="text-xs text-[#57534E] dark:text-[#9CA3AF] mt-2">
                {texts.home.keyFigurePending}
              </p>
            )}
          </div>

          <AdSlot campaign={nativeAd} variant="native" />
        </div>
      </section>
    </main>
  );
};

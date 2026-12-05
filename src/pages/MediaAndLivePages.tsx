/* Pages Médias, En direct, Fact-check, Dossiers et Agenda */
import React, { useState } from 'react';
import { Calendar, Headphones, MapPin, Play, ShieldCheck, X } from 'lucide-react';
import { EditorialImage } from '../components/common/EditorialImage';
import { SeoHead } from '../components/common/SeoHead';
import { ArticleCard } from '../components/editorial/ArticleCard';
import { useEditorial } from '../context/EditorialContext';
import { translateCategoryName } from '../i18n/translations';
import { PhotoGallery, VideoItem } from '../types/editorial';
import { formatFrenchDate, formatNumberFr, formatRelativeTime } from '../utils/formatters';

export const LiveBlogPage: React.FC = () => {
  const { liveBlogs, settings, texts, language } = useEditorial();
  const [selectedId, setSelectedId] = useState(liveBlogs[0]?.id);
  const current = liveBlogs.find((lb) => lb.id === selectedId) || liveBlogs[0];

  return (
    <main className="max-w-[1100px] mx-auto px-4 md:px-6 pt-8 space-y-8">
      <SeoHead
        title={`${texts.nav.live} — ${settings.magazineName}`}
        description={texts.media.liveDescription}
      />
      <header className="pb-6 border-b-2 border-[#B91C1C]">
        <span className="text-xs uppercase tracking-[0.2em] font-bold text-[#B91C1C] dark:text-red-400">
          {texts.ticker.liveBadge} · {texts.media.continuousStream}
        </span>
        <h1 className="font-editorial text-3xl md:text-5xl font-bold mt-1">
          {texts.media.liveHeading}
        </h1>
        <div className="mt-4 flex flex-wrap gap-2">
          {liveBlogs.map((lb) => (
            <button
              key={lb.id}
              type="button"
              onClick={() => setSelectedId(lb.id)}
              className={`px-3.5 py-2 text-xs font-semibold border transition-colors ${
                lb.id === current?.id
                  ? 'bg-[#102A43] text-white border-[#102A43]'
                  : 'border-[#D6CEBE] dark:border-[#2C333F]'
              }`}
            >
              {lb.title}
            </button>
          ))}
        </div>
      </header>

      {current && (
        <section className="space-y-6">
          <div className="p-6 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36]">
            <h2 className="font-editorial text-2xl font-bold">{current.title}</h2>
            <p className="font-prose text-base text-[#57534E] dark:text-[#9CA3AF] mt-2">
              {current.summary}
            </p>
          </div>

          <div className="space-y-4">
            {current.updates.map((upd) => (
              <article
                key={upd.id}
                className="p-5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#57534E] dark:text-[#9CA3AF] mb-2">
                  <span className="font-semibold text-[#B91C1C] dark:text-red-400 tabular-nums">
                    {formatFrenchDate(upd.timestamp, true, language)} ({formatRelativeTime(upd.timestamp, language)})
                  </span>
                  <span>{texts.media.byPrefix} {upd.authorName}</span>
                </div>
                {upd.isKeyEvent && (
                  <p className="text-[11px] uppercase tracking-widest font-bold text-[#102A43] dark:text-sky-300 mb-1">
                    {texts.media.keyEvent}
                  </p>
                )}
                <h3 className="font-editorial text-xl font-bold">{upd.title}</h3>
                <p className="font-prose text-base mt-2 leading-relaxed">{upd.content}</p>
              </article>
            ))}
          </div>
        </section>
      )}
    </main>
  );
};

export const FactCheckPage: React.FC = () => {
  const { publishedArticles, settings, texts } = useEditorial();
  const [verdict, setVerdict] = useState<string>('Tous');
  const factChecks = publishedArticles.filter(
    (a) =>
      a.badge === 'Fact-check' &&
      (verdict === 'Tous' || a.factCheckVerdict === verdict)
  );

  const verdictOptions = ['Tous', 'Faux', 'Trompeur', 'Incomplet', 'Vrai'] as const;

  return (
    <main className="max-w-[1280px] mx-auto px-4 md:px-6 pt-8 space-y-8">
      <SeoHead
        title={`${texts.nav.factCheck} — ${settings.magazineName}`}
        description={texts.media.factCheckSubtitle}
      />
      <header className="pb-6 border-b-2 border-[#141413] dark:border-[#FAF8F4]">
        <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-[#102A43] dark:text-sky-300 font-semibold">
          <ShieldCheck className="w-4 h-4" />
          <span>{texts.media.factCheckUnit}</span>
        </div>
        <h1 className="font-editorial text-4xl font-bold mt-1">{texts.media.factCheckHeading}</h1>
        <p className="font-prose text-lg text-[#57534E] dark:text-[#9CA3AF] mt-2 max-w-2xl">
          {texts.media.factCheckSubtitle}
        </p>
        <div className="mt-4 flex flex-wrap gap-2 text-xs">
          {verdictOptions.map((v) => {
            const label =
              v === 'Tous'
                ? texts.media.verdictAll
                : texts.media.verdicts[v];
            return (
              <button
                key={v}
                type="button"
                onClick={() => setVerdict(v)}
                className={`px-3 py-1.5 border ${
                  verdict === v ? 'bg-[#102A43] text-white border-[#102A43]' : 'border-[#D6CEBE] dark:border-[#2C333F]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {factChecks.map((art) => (
          <div key={art.id} className="space-y-2">
            {art.factCheckVerdict && (
              <p className="text-xs font-bold uppercase tracking-wider text-[#B91C1C] dark:text-red-400">
                {texts.article.verdictLabel} :{' '}
                {texts.media.verdicts[art.factCheckVerdict as keyof typeof texts.media.verdicts] ||
                  art.factCheckVerdict}
              </p>
            )}
            <ArticleCard article={art} />
          </div>
        ))}
      </div>
    </main>
  );
};

export const DossiersPage: React.FC = () => {
  const { dossiers, publishedArticles, categories, settings, texts, language } = useEditorial();
  return (
    <main className="max-w-[1280px] mx-auto px-4 md:px-6 pt-8 space-y-10">
      <SeoHead
        title={`${texts.home.dossiersTitle} — ${settings.magazineName}`}
        description={`${texts.home.dossiersTitle} — ${settings.magazineName}.`}
      />
      <header className="pb-6 border-b-2 border-[#141413] dark:border-[#FAF8F4]">
        <span className="text-xs uppercase tracking-widest text-[#57534E]">{texts.media.longReads}</span>
        <h1 className="font-editorial text-4xl font-bold mt-1">{texts.home.dossiersTitle}</h1>
      </header>

      <div className="space-y-12">
        {dossiers.map((dos) => {
          const linked = publishedArticles.filter((a) => dos.articleIds.includes(a.id));
          const categoryLabel = translateCategoryName(
            dos.category,
            categories.find((c) => c.slug === dos.category)?.name || dos.category,
            language
          );
          return (
            <section
              key={dos.id}
              className="p-6 md:p-8 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] space-y-6"
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                <div className="lg:col-span-5">
                  <EditorialImage src={dos.coverImage} alt={dos.title} aspectClass="aspect-[16/9]" />
                </div>
                <div className="lg:col-span-7">
                  <span className="text-xs uppercase tracking-widest font-semibold text-[#102A43] dark:text-sky-300">
                    {texts.media.dossierPrefix} · {categoryLabel}
                  </span>
                  <h2 className="font-editorial text-3xl font-bold mt-1">{dos.title}</h2>
                  <p className="text-sm font-medium text-[#57534E] dark:text-[#9CA3AF] mt-1">
                    {dos.subtitle}
                  </p>
                  <p className="font-prose text-base mt-3 leading-relaxed">{dos.description}</p>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-[#E2DDD3] dark:border-[#262C36]">
                {linked.map((art) => (
                  <ArticleCard key={art.id} article={art} />
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </main>
  );
};

export const VideosPage: React.FC = () => {
  const { videos, settings, texts, language } = useEditorial();
  const [activeVideo, setActiveVideo] = useState<VideoItem | null>(null);

  return (
    <main className="max-w-[1280px] mx-auto px-4 md:px-6 pt-8 space-y-8">
      <SeoHead title={`${texts.home.videosTitle} — ${settings.magazineName}`} description={`${texts.home.videosTitle} — ${settings.magazineName}.`} />
      <header className="pb-4 border-b-2 border-[#141413] dark:border-[#FAF8F4]">
        <h1 className="font-editorial text-4xl font-bold">{texts.home.videosTitle}</h1>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {videos.map((v) => (
          <div key={v.id} className="group">
            <button
              type="button"
              onClick={() => setActiveVideo(v)}
              className="w-full text-left block"
            >
              <div className="relative overflow-hidden">
                <EditorialImage src={v.thumbnail} alt={v.title} aspectClass="aspect-video" />
                <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                  <span className="w-12 h-12 rounded-full bg-white/95 text-[#141413] flex items-center justify-center">
                    <Play className="w-5 h-5 fill-current ml-0.5" />
                  </span>
                </div>
                <span className="absolute bottom-2 right-2 px-2 py-0.5 bg-black/80 text-white text-xs tabular-nums">
                  {v.duration}
                </span>
              </div>
              <h2 className="font-editorial text-xl font-bold mt-3 group-hover:text-[#B91C1C]">
                {v.title}
              </h2>
            </button>
            <p className="text-sm text-[#57534E] dark:text-[#9CA3AF] mt-1">{v.summary}</p>
            <p className="text-xs text-[#57534E] mt-2 tabular-nums">
              {v.authorName} · {formatNumberFr(v.views, language)} {texts.media.viewsSuffix}
            </p>
          </div>
        ))}
      </div>

      {activeVideo && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="max-w-3xl w-full bg-[#141413] text-white border border-white/20 p-6">
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs uppercase tracking-widest text-sky-300">
                {texts.media.videoPlayerLabel} · {activeVideo.duration}
              </span>
              <button type="button" onClick={() => setActiveVideo(null)} aria-label={texts.utility.close}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="relative aspect-video bg-black overflow-hidden">
              {activeVideo.videoUrl ? (
                <video
                  controls
                  playsInline
                  poster={activeVideo.thumbnail}
                  src={activeVideo.videoUrl}
                  className="w-full h-full object-contain bg-black"
                >
                  {texts.media.videoUnsupported}
                </video>
              ) : (
                <>
                  <img
                    src={activeVideo.thumbnail}
                    alt={activeVideo.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover opacity-50"
                  />
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6 bg-black/50">
                    <p className="font-editorial text-xl font-bold max-w-lg">{activeVideo.title}</p>
                    <p className="text-xs text-white/85 mt-2">
                      {texts.media.videoUnavailable} · {texts.media.byPrefix} {activeVideo.authorName}
                    </p>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
};

export const PodcastsPage: React.FC = () => {
  const { podcasts, setActivePodcast, settings, texts } = useEditorial();
  return (
    <main className="max-w-[1100px] mx-auto px-4 md:px-6 pt-8 space-y-8">
      <SeoHead title={`${texts.home.podcastsTitle} — ${settings.magazineName}`} description={`${texts.home.podcastsTitle} — ${settings.magazineName}.`} />
      <header className="pb-4 border-b-2 border-[#141413] dark:border-[#FAF8F4]">
        <h1 className="font-editorial text-4xl font-bold flex items-center gap-3">
          <Headphones className="w-8 h-8 text-[#102A43] dark:text-sky-300" />
          <span>{texts.home.podcastsTitle}</span>
        </h1>
      </header>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {podcasts.map((pod) => (
          <article
            key={pod.id}
            className="p-5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] flex gap-4"
          >
            <div className="w-24 h-24 shrink-0">
              <EditorialImage src={pod.coverImage} alt={pod.title} aspectClass="aspect-square" />
            </div>
            <div className="flex-1 min-w-0">
              <span className="text-xs uppercase tracking-wider text-[#57534E] dark:text-[#9CA3AF]">
                {pod.series} · {texts.media.episodeShort} {pod.episodeNumber} · {pod.durationLabel}
              </span>
              <h2 className="font-editorial text-lg font-bold mt-1">{pod.title}</h2>
              <p className="text-xs text-[#57534E] dark:text-[#9CA3AF] mt-1">{pod.summary}</p>
              <button
                type="button"
                onClick={() => setActivePodcast(pod)}
                className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#102A43] text-white"
              >
                <Play className="w-3.5 h-3.5" />
                <span>{texts.media.listenEpisode}</span>
              </button>
            </div>
          </article>
        ))}
      </div>
    </main>
  );
};

export const GalleriesPage: React.FC = () => {
  const { galleries, settings, texts } = useEditorial();
  const [selected, setSelected] = useState<PhotoGallery | null>(null);

  return (
    <main className="max-w-[1280px] mx-auto px-4 md:px-6 pt-8 space-y-8">
      <SeoHead title={`${texts.home.galleriesTitle} — ${settings.magazineName}`} description={`${texts.home.galleriesTitle} — ${settings.magazineName}.`} />
      <header className="pb-4 border-b-2 border-[#141413] dark:border-[#FAF8F4]">
        <h1 className="font-editorial text-4xl font-bold">{texts.home.galleriesTitle}</h1>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {galleries.map((gal) => (
          <article key={gal.id} className="border border-[#E2DDD3] dark:border-[#262C36] bg-white dark:bg-[#151921]">
            <button type="button" onClick={() => setSelected(gal)} className="w-full text-left block">
              {gal.photos[0]?.src && (
                <EditorialImage src={gal.photos[0].src} alt={gal.title} aspectClass="aspect-[16/9]" />
              )}
              <div className="p-5">
                <span className="text-xs uppercase tracking-widest text-[#57534E]">
                  {gal.photographer} · {gal.photos.length} {texts.media.photosLongSuffix}
                </span>
                <h2 className="font-editorial text-2xl font-bold mt-1">{gal.title}</h2>
                <p className="text-sm text-[#57534E] dark:text-[#9CA3AF] mt-2">{gal.description}</p>
              </div>
            </button>
          </article>
        ))}
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 bg-black/90 text-white overflow-y-auto p-6">
          <div className="max-w-4xl mx-auto">
            <div className="flex items-center justify-between mb-6">
              <div>
                <p className="text-xs uppercase tracking-widest text-white/70">
                  {texts.media.photoReportage} · {selected.photographer}
                </p>
                <h2 className="font-editorial text-2xl font-bold">{selected.title}</h2>
              </div>
              <button type="button" onClick={() => setSelected(null)} aria-label={texts.media.closeGallery}>
                <X className="w-6 h-6" />
              </button>
            </div>
            <div className="space-y-8">
              {selected.photos.map((p) => (
                <figure key={p.id}>
                  <EditorialImage src={p.src} alt={p.caption} aspectClass="aspect-[16/9]" />
                  <figcaption className="mt-2 text-sm text-white/80 flex justify-between">
                    <span>{p.caption}</span>
                    <span className="text-xs text-white/60">
                      {p.location} · {p.credit}
                    </span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </div>
      )}
    </main>
  );
};

export const AgendaPage: React.FC = () => {
  const { events, settings, texts } = useEditorial();
  const [cityFilter, setCityFilter] = useState('Toutes');
  const cities = ['Toutes', ...Array.from(new Set(events.map((e) => e.city)))];
  const visible = events.filter((e) => cityFilter === 'Toutes' || e.city === cityFilter);

  return (
    <main className="max-w-[1100px] mx-auto px-4 md:px-6 pt-8 space-y-8">
      <SeoHead title={`${texts.home.agendaTitle} — ${settings.magazineName}`} description={`${texts.home.agendaTitle} — ${settings.magazineName}.`} />
      <header className="pb-4 border-b-2 border-[#141413] dark:border-[#FAF8F4]">
        <h1 className="font-editorial text-4xl font-bold">{texts.home.agendaTitle}</h1>
        <div className="mt-4 flex flex-wrap gap-2 text-xs">
          {cities.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCityFilter(c)}
              className={`px-3 py-1.5 border ${
                cityFilter === c ? 'bg-[#102A43] text-white border-[#102A43]' : 'border-[#D6CEBE] dark:border-[#2C333F]'
              }`}
            >
              {c === 'Toutes' ? texts.media.allCities : c}
            </button>
          ))}
        </div>
      </header>

      <div className="divide-y divide-[#E2DDD3] dark:divide-[#262C36]">
        {visible.map((ev) => (
          <article key={ev.id} className="py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-3 text-xs text-[#B91C1C] dark:text-red-400 font-semibold tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" /> {ev.date} · {ev.time}
                </span>
                <span className="inline-flex items-center gap-1 text-[#57534E] dark:text-[#9CA3AF]">
                  <MapPin className="w-3.5 h-3.5" /> {ev.city} — {ev.venue}
                </span>
              </div>
              <h2 className="font-editorial text-xl font-bold mt-1">{ev.title}</h2>
              <p className="text-sm text-[#57534E] dark:text-[#9CA3AF] mt-1">{ev.description}</p>
            </div>
            <div className="shrink-0 text-xs font-semibold">
              {ev.isFree ? texts.media.freeEntry : texts.media.paidEntry}
            </div>
          </article>
        ))}
      </div>
    </main>
  );
};

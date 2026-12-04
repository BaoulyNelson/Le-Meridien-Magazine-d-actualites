/* Page Rubrique avec en-tête, sous-rubriques, filtres et chargement progressif */
import React, { useEffect, useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { SeoHead } from '../components/common/SeoHead';
import { ArticleCard, HeroStory } from '../components/editorial/ArticleCard';
import { useEditorial } from '../context/EditorialContext';
import { FR_TEXTS } from '../i18n/fr';
import { ArticleBadge } from '../types/editorial';

export const CategoryPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { categories, publishedArticles } = useEditorial();

  const category = categories.find((c) => c.slug === slug) || categories[0];
  const activeSubtopic = searchParams.get('sujet') || 'Tous';

  const [sortBy, setSortBy] = useState<'recent' | 'popular'>('recent');
  const [period, setPeriod] = useState<'all' | 'week' | 'month'>('all');
  const [badgeFilter, setBadgeFilter] = useState<'all' | NonNullable<ArticleBadge>>('all');
  const [visibleCount, setVisibleCount] = useState(6);

  useEffect(() => {
    setVisibleCount(6);
  }, [slug, sortBy, period, badgeFilter, activeSubtopic]);

  const filteredArticles = useMemo(() => {
    const now = Date.now();
    return publishedArticles
      .filter((a) => a.category === category.slug)
      .filter((a) => activeSubtopic === 'Tous' || a.subtopic === activeSubtopic)
      .filter((a) => badgeFilter === 'all' || a.badge === badgeFilter)
      .filter((a) => {
        if (period === 'all') return true;
        const diffDays = (now - new Date(a.publishedAt).getTime()) / 86400000;
        return period === 'week' ? diffDays <= 7 : diffDays <= 30;
      })
      .sort((a, b) =>
        sortBy === 'popular'
          ? b.views - a.views
          : new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
      );
  }, [publishedArticles, category.slug, activeSubtopic, badgeFilter, period, sortBy]);

  const leadArticle = filteredArticles[0];
  const restArticles = filteredArticles.slice(1, 1 + visibleCount);

  return (
    <main className="max-w-[1280px] mx-auto px-4 md:px-6 pt-8 space-y-8">
      <SeoHead
        title={`${category.name} — ${FR_TEXTS.brand.name}`}
        description={category.description}
      />

      {/* En-tête de rubrique */}
      <header className="pb-6 border-b-2 border-[#141413] dark:border-[#FAF8F4]">
        <span className="text-xs uppercase tracking-[0.2em] text-[#57534E] dark:text-[#9CA3AF]">
          {FR_TEXTS.nav.sections}
        </span>
        <h1 className="font-editorial text-4xl md:text-5xl font-bold mt-1">{category.name}</h1>
        <p className="font-prose text-lg text-[#57534E] dark:text-[#9CA3AF] mt-2 max-w-3xl">
          {category.description}
        </p>

        {/* Sous-rubriques interactives */}
        <div className="mt-5 flex flex-wrap gap-2">
          {['Tous', ...category.subtopics].map((sub) => (
            <button
              key={sub}
              type="button"
              onClick={() => {
                if (sub === 'Tous') {
                  searchParams.delete('sujet');
                } else {
                  searchParams.set('sujet', sub);
                }
                setSearchParams(searchParams);
              }}
              className={`px-3 py-1.5 text-xs font-medium border transition-colors ${
                activeSubtopic === sub
                  ? 'bg-[#102A43] text-white border-[#102A43] dark:bg-[#FAF8F4] dark:text-[#141413]'
                  : 'border-[#D6CEBE] dark:border-[#2C333F] hover:border-[#102A43]'
              }`}
            >
              {sub}
            </button>
          ))}
        </div>
      </header>

      {/* Barre de filtres */}
      <div className="flex flex-wrap items-center gap-4 pb-4 border-b border-[#E2DDD3] dark:border-[#262C36] text-xs">
        <label className="flex items-center gap-2">
          <span className="text-[#57534E] dark:text-[#9CA3AF]">{FR_TEXTS.category.sortLabel} :</span>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'recent' | 'popular')}
            className="bg-white dark:bg-[#151921] border border-[#D6CEBE] dark:border-[#2C333F] px-2.5 py-1.5"
          >
            <option value="recent">{FR_TEXTS.category.sortRecent}</option>
            <option value="popular">{FR_TEXTS.category.sortPopular}</option>
          </select>
        </label>

        <label className="flex items-center gap-2">
          <span className="text-[#57534E] dark:text-[#9CA3AF]">{FR_TEXTS.category.periodLabel} :</span>
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value as 'all' | 'week' | 'month')}
            className="bg-white dark:bg-[#151921] border border-[#D6CEBE] dark:border-[#2C333F] px-2.5 py-1.5"
          >
            <option value="all">{FR_TEXTS.category.periodAll}</option>
            <option value="week">{FR_TEXTS.category.periodWeek}</option>
            <option value="month">{FR_TEXTS.category.periodMonth}</option>
          </select>
        </label>

        <label className="flex items-center gap-2">
          <span className="text-[#57534E] dark:text-[#9CA3AF]">{FR_TEXTS.category.typeLabel} :</span>
          <select
            value={badgeFilter}
            onChange={(e) => setBadgeFilter(e.target.value as 'all' | NonNullable<ArticleBadge>)}
            className="bg-white dark:bg-[#151921] border border-[#D6CEBE] dark:border-[#2C333F] px-2.5 py-1.5"
          >
            <option value="all">{FR_TEXTS.category.typeAll}</option>
            <option value="Exclusif">Exclusif</option>
            <option value="Enquête">Enquête</option>
            <option value="Analyse">Analyse</option>
            <option value="Opinion">Opinion</option>
            <option value="Fact-check">Fact-check</option>
          </select>
        </label>
      </div>

      {/* Contenu */}
      {filteredArticles.length === 0 ? (
        <div className="py-12 text-center text-[#57534E] dark:text-[#9CA3AF]">
          {FR_TEXTS.category.empty}
        </div>
      ) : (
        <>
          {leadArticle && (
            <section className="pb-8 border-b border-[#E2DDD3] dark:border-[#262C36]">
              <p className="text-xs uppercase tracking-widest text-[#B91C1C] dark:text-red-400 font-semibold mb-3">
                {FR_TEXTS.category.featuredInSection}
              </p>
              <div className="max-w-4xl">
                <HeroStory article={leadArticle} />
              </div>
            </section>
          )}

          <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {restArticles.map((art) => (
              <ArticleCard key={art.id} article={art} />
            ))}
          </section>

          {1 + visibleCount < filteredArticles.length && (
            <div className="pt-4 text-center">
              <button
                type="button"
                onClick={() => setVisibleCount((c) => c + 6)}
                className="px-6 py-2.5 text-sm font-semibold border border-[#102A43] dark:border-[#FAF8F4] hover:bg-[#102A43] hover:text-white dark:hover:bg-[#FAF8F4] dark:hover:text-[#141413] transition-colors"
              >
                {FR_TEXTS.category.loadMore}
              </button>
            </div>
          )}
        </>
      )}
    </main>
  );
};

/* Pages Recherche avancée (connectée à l'API Django), Auteur et Mot-clé */
import React, { useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { SeoHead } from '../components/common/SeoHead';
import { ArticleCard } from '../components/editorial/ArticleCard';
import { useEditorial } from '../context/EditorialContext';
import { fetchPublicArticles } from '../hooks/useEditorialApi';
import { translateBadge, translateCategoryName } from '../i18n/translations';

export const SearchPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { publishedArticles, categories, journalists, settings, texts, language } = useEditorial();

  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [catFilter, setCatFilter] = useState('all');
  const [authorFilter, setAuthorFilter] = useState('all');
  const [badgeFilter, setBadgeFilter] = useState(searchParams.get('badge') || 'all');
  const [periodFilter, setPeriodFilter] = useState('all');

  const searchQuery = useQuery({
    queryKey: ['public', 'search', query, catFilter, authorFilter, badgeFilter, periodFilter],
    queryFn: () =>
      fetchPublicArticles({
        q: query.trim() || undefined,
        category: catFilter,
        author: authorFilter,
        badge: badgeFilter,
        period: periodFilter === 'week' || periodFilter === 'month' ? periodFilter : undefined,
      }),
  });

  const fallbackResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    const now = Date.now();
    return publishedArticles.filter((a) => {
      const matchQ =
        !q ||
        a.title.toLowerCase().includes(q) ||
        a.deck.toLowerCase().includes(q) ||
        a.tags.some((t) => t.toLowerCase().includes(q));
      const matchCat = catFilter === 'all' || a.category === catFilter;
      const matchAuth = authorFilter === 'all' || a.authorId === authorFilter;
      const matchBadge = badgeFilter === 'all' || a.badge === badgeFilter;
      const diffDays = (now - new Date(a.publishedAt).getTime()) / 86400000;
      const matchPeriod =
        periodFilter === 'all' ||
        (periodFilter === 'week' && diffDays <= 7) ||
        (periodFilter === 'month' && diffDays <= 30);
      return matchQ && matchCat && matchAuth && matchBadge && matchPeriod;
    });
  }, [publishedArticles, query, catFilter, authorFilter, badgeFilter, periodFilter]);

  const results = searchQuery.data?.results ?? fallbackResults;

  return (
    <main className="max-w-[1280px] mx-auto px-4 md:px-6 pt-8 space-y-8">
      <SeoHead
        title={`${texts.search.title} — ${settings.magazineName}`}
        description={`Recherchez dans l'ensemble des enquêtes, analyses et articles publiés par ${settings.magazineName}.`}
      />

      <header className="pb-6 border-b border-[#E2DDD3] dark:border-[#262C36]">
        <h1 className="font-editorial text-3xl md:text-4xl font-bold mb-4">{texts.search.title}</h1>
        <div className="relative max-w-2xl">
          <Search className="w-4 h-4 text-[#57534E] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSearchParams(e.target.value ? { q: e.target.value } : {});
            }}
            placeholder={texts.search.placeholder}
            className="w-full pl-10 pr-4 py-3 text-sm bg-white dark:bg-[#151921] border border-[#D6CEBE] dark:border-[#2C333F] focus:outline-none focus:border-[#102A43]"
          />
        </div>

        <div className="mt-4 flex flex-wrap gap-3 text-xs">
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="px-3 py-2 bg-white dark:bg-[#151921] border border-[#D6CEBE] dark:border-[#2C333F]"
          >
            <option value="all">{texts.search.filterCategory}</option>
            {categories.map((c) => (
              <option key={c.slug} value={c.slug}>
                {translateCategoryName(c.slug, c.name, language)}
              </option>
            ))}
          </select>

          <select
            value={authorFilter}
            onChange={(e) => setAuthorFilter(e.target.value)}
            className="px-3 py-2 bg-white dark:bg-[#151921] border border-[#D6CEBE] dark:border-[#2C333F]"
          >
            <option value="all">{texts.search.filterAuthor}</option>
            {journalists.map((j) => (
              <option key={j.id} value={j.id}>
                {j.name}
              </option>
            ))}
          </select>

          <select
            value={badgeFilter}
            onChange={(e) => setBadgeFilter(e.target.value)}
            className="px-3 py-2 bg-white dark:bg-[#151921] border border-[#D6CEBE] dark:border-[#2C333F]"
          >
            <option value="all">{texts.search.filterType}</option>
            <option value="Exclusif">{translateBadge('Exclusif', language)}</option>
            <option value="Enquête">{translateBadge('Enquête', language)}</option>
            <option value="Analyse">{translateBadge('Analyse', language)}</option>
            <option value="Opinion">{translateBadge('Opinion', language)}</option>
            <option value="Fact-check">{translateBadge('Fact-check', language)}</option>
          </select>

          <select
            value={periodFilter}
            onChange={(e) => setPeriodFilter(e.target.value)}
            className="px-3 py-2 bg-white dark:bg-[#151921] border border-[#D6CEBE] dark:border-[#2C333F]"
          >
            <option value="all">{texts.search.filterPeriod}</option>
            <option value="week">{texts.category.periodWeek}</option>
            <option value="month">{texts.category.periodMonth}</option>
          </select>
        </div>
      </header>

      <p className="text-xs uppercase tracking-wider text-[#57534E] tabular-nums">
        {searchQuery.isFetching
          ? '...'
          : `${results.length} ${texts.search.resultsCount}`}
      </p>

      {results.length === 0 ? (
        <p className="py-12 text-center text-[#57534E]">{texts.search.noResults}</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {results.map((art) => (
            <ArticleCard key={art.id} article={art} />
          ))}
        </div>
      )}
    </main>
  );
};

export const AuthorPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { journalists, publishedArticles, isLoading, settings, texts } = useEditorial();
  const author = journalists.find((j) => j.id === id) || journalists[0];

  if (!author) {
    return (
      <main className="max-w-[1280px] mx-auto px-4 md:px-6 pt-12 text-center text-sm text-[#57534E]">
        {isLoading ? texts.search.loadingAuthor : texts.search.authorNotFound}
      </main>
    );
  }

  const articles = publishedArticles.filter(
    (a) => a.authorId === author.id || a.coAuthorId === author.id
  );

  return (
    <main className="max-w-[1280px] mx-auto px-4 md:px-6 pt-8 space-y-8">
      <SeoHead
        title={`${author.name} — ${settings.magazineName}`}
        description={author.bio}
      />
      <header className="p-6 md:p-8 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] flex flex-col sm:flex-row items-start sm:items-center gap-6">
        <div
          className="w-20 h-20 rounded-full flex items-center justify-center text-2xl font-bold text-white shrink-0"
          style={{ backgroundColor: author.avatarBg }}
        >
          {author.initials}
        </div>
        <div>
          <span className="text-xs uppercase tracking-widest text-[#57534E]">
            {texts.search.newsroomLabel} · {author.location}
          </span>
          <h1 className="font-editorial text-3xl md:text-4xl font-bold mt-1">{author.name}</h1>
          <p className="text-sm font-medium text-[#102A43] dark:text-sky-300 mt-0.5">{author.role}</p>
          <p className="font-prose text-base text-[#57534E] dark:text-[#D1D5DB] mt-3 max-w-2xl">
            {author.bio}
          </p>
        </div>
      </header>

      <h2 className="font-editorial text-2xl font-bold pb-2 border-b border-[#E2DDD3] dark:border-[#262C36]">
        {texts.search.articlesByPrefix} {author.name} ({articles.length})
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {articles.map((art) => (
          <ArticleCard key={art.id} article={art} />
        ))}
      </div>
    </main>
  );
};

export const TagPage: React.FC = () => {
  const { tag } = useParams<{ tag: string }>();
  const decoded = decodeURIComponent(tag || '');
  const { publishedArticles, settings, texts } = useEditorial();
  const matches = publishedArticles.filter((a) =>
    a.tags.some((t) => t.toLowerCase() === decoded.toLowerCase())
  );

  return (
    <main className="max-w-[1280px] mx-auto px-4 md:px-6 pt-8 space-y-8">
      <SeoHead
        title={`${texts.search.keywordLabel} : ${decoded} — ${settings.magazineName}`}
        description={`${decoded} — ${settings.magazineName}.`}
      />
      <header className="pb-4 border-b-2 border-[#141413] dark:border-[#FAF8F4]">
        <span className="text-xs uppercase tracking-widest text-[#57534E]">{texts.search.topicLabel}</span>
        <h1 className="font-editorial text-3xl md:text-4xl font-bold mt-1">« {decoded} »</h1>
      </header>
      {matches.length === 0 ? (
        <p className="text-[#57534E]">
          {texts.search.noTagMatches}{' '}
          <Link to="/recherche" className="underline">
            {texts.search.launchBroaderSearch}
          </Link>
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {matches.map((art) => (
            <ArticleCard key={art.id} article={art} />
          ))}
        </div>
      )}
    </main>
  );
};

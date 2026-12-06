/* Composants éditoriaux réutilisables : ArticleCard, HeroStory et AdSlot (discipline zéro-pilule) */
import React from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, Lock } from 'lucide-react';
import { useEditorial } from '../../context/EditorialContext';
import { trackAdClickApi } from '../../hooks/useEditorialApi';
import { translateBadge, translateCategoryName } from '../../i18n/translations';
import { AdvertiserCampaign, Article } from '../../types/editorial';
import { formatRelativeTime } from '../../utils/formatters';
import { EditorialImage } from '../common/EditorialImage';

export const ArticleCard: React.FC<{
  article: Article;
  variant?: 'standard' | 'compact' | 'horizontal' | 'opinion';
  showImage?: boolean;
}> = ({ article, variant = 'standard', showImage = true }) => {
  const { journalists, reader, toggleFavorite, categories, texts, language } = useEditorial();
  const author = journalists.find((j) => j.id === article.authorId);
  const category = categories.find((c) => c.slug === article.category);
  const isSaved = reader.favorites.includes(article.id);

  if (variant === 'compact') {
    return (
      <article className="py-3.5 border-b border-[#E2DDD3] dark:border-[#262C36] group">
        <div className="flex items-center gap-2 text-xs text-[#57534E] dark:text-[#9CA3AF]">
          <span className="uppercase tracking-wider font-semibold text-[#102A43] dark:text-sky-300">
            {translateCategoryName(article.category, category?.name || article.category, language)}
          </span>
          {article.badge && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#B91C1C] dark:text-red-400 font-semibold">
                {translateBadge(article.badge, language)}
              </span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{formatRelativeTime(article.publishedAt, language)}</span>
        </div>
        <Link to={`/article/${article.slug}`} className="block mt-1">
          <h3 className="font-editorial text-lg font-semibold leading-snug group-hover:text-[#B91C1C] dark:group-hover:text-red-400 transition-colors">
            {article.title}
          </h3>
        </Link>
      </article>
    );
  }

  if (variant === 'opinion') {
    return (
      <article className="p-5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] flex flex-col justify-between gap-4">
        <div>
          <div className="text-xs uppercase tracking-widest text-[#854D0E] dark:text-amber-400 font-semibold">
            {article.kicker}
          </div>
          <Link to={`/article/${article.slug}`} className="block mt-2 group">
            <h3 className="font-editorial text-xl font-semibold leading-snug italic group-hover:text-[#B91C1C] dark:group-hover:text-red-400 transition-colors">
              {article.title}
            </h3>
          </Link>
          <p className="text-sm text-[#57534E] dark:text-[#9CA3AF] mt-2 line-clamp-2">{article.deck}</p>
        </div>
        {author && (
          <Link to={`/auteur/${author.id}`} className="flex items-center gap-3 pt-3 border-t border-[#E2DDD3] dark:border-[#262C36]">
            <div
              className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0"
              style={{ backgroundColor: author.avatarBg }}
            >
              {author.initials}
            </div>
            <div className="text-xs">
              <p className="font-semibold text-[#141413] dark:text-[#F4F1EA]">{author.name}</p>
              <p className="text-[#57534E] dark:text-[#9CA3AF]">{author.role}</p>
            </div>
          </Link>
        )}
      </article>
    );
  }

  if (variant === 'horizontal') {
    return (
      <article className="py-4 border-b border-[#E2DDD3] dark:border-[#262C36] grid grid-cols-12 gap-4 items-start group">
        <div className={showImage ? 'col-span-8 min-w-0' : 'col-span-12 min-w-0'}>
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E] dark:text-[#9CA3AF]">
            <span className="uppercase tracking-wider font-semibold text-[#102A43] dark:text-sky-300">
              {translateCategoryName(article.category, category?.name || article.category, language)}
            </span>
            {article.badge && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#B91C1C] dark:text-red-400 font-semibold">
                  {translateBadge(article.badge, language)}
                </span>
              </>
            )}
            {article.isPremium && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-[#854D0E] dark:text-amber-400 font-medium">
                  <Lock className="w-3 h-3" /> {texts.home.subscribersShort}
                </span>
              </>
            )}
          </div>
          <Link to={`/article/${article.slug}`} className="block mt-1">
            <h3 className="font-editorial text-lg md:text-xl font-semibold leading-snug group-hover:text-[#B91C1C] dark:group-hover:text-red-400 transition-colors">
              {article.title}
            </h3>
          </Link>
          <p className="text-sm text-[#57534E] dark:text-[#9CA3AF] mt-1.5 line-clamp-2">{article.deck}</p>
          <div className="mt-2 flex items-center gap-2 text-xs text-[#57534E] dark:text-[#9CA3AF] tabular-nums">
            <span>{author?.name}</span>
            <span aria-hidden="true">·</span>
            <span>{article.readTimeMinutes} {texts.home.minShort}</span>
            <span aria-hidden="true">·</span>
            <span>{formatRelativeTime(article.publishedAt, language)}</span>
          </div>
        </div>
        {showImage && (
          <Link to={`/article/${article.slug}`} className="col-span-4 block">
            <EditorialImage src={article.image} alt={article.title} aspectClass="aspect-[4/3]" />
          </Link>
        )}
      </article>
    );
  }

  return (
    <article className="flex flex-col justify-between group">
      <div>
        {showImage && (
          <Link to={`/article/${article.slug}`} className="block mb-3 overflow-hidden">
            <EditorialImage
              src={article.image}
              alt={article.title}
              aspectClass="aspect-[4/3]"
              className="group-hover:scale-[1.02] transition-transform duration-300"
            />
          </Link>
        )}
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E] dark:text-[#9CA3AF]">
          <Link
            to={`/rubrique/${article.category}`}
            className="uppercase tracking-wider font-semibold text-[#102A43] dark:text-sky-300 hover:underline"
          >
            {translateCategoryName(article.category, category?.name || article.category, language)}
          </Link>
          {article.badge && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#B91C1C] dark:text-red-400 font-semibold">
                {translateBadge(article.badge, language)}
              </span>
            </>
          )}
          {article.isPremium && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-[#854D0E] dark:text-amber-400 font-medium">
                <Lock className="w-3 h-3" /> {texts.home.subscribersShort}
              </span>
            </>
          )}
        </div>
        <Link to={`/article/${article.slug}`} className="block mt-1.5">
          <h3 className="font-editorial text-xl font-bold leading-snug group-hover:text-[#B91C1C] dark:group-hover:text-red-400 transition-colors">
            {article.title}
          </h3>
        </Link>
        <p className="text-sm text-[#57534E] dark:text-[#9CA3AF] mt-2 line-clamp-3 leading-relaxed">
          {article.deck}
        </p>
      </div>

      <div className="mt-3 pt-2.5 border-t border-[#E2DDD3]/70 dark:border-[#262C36]/70 flex items-center justify-between text-xs text-[#57534E] dark:text-[#9CA3AF]">
        <div className="flex items-center gap-2 tabular-nums">
          <span>{author?.name}</span>
          <span aria-hidden="true">·</span>
          <span>{article.readTimeMinutes} {texts.home.minShort}</span>
        </div>
        <button
          type="button"
          onClick={() => toggleFavorite(article.id)}
          aria-label={isSaved ? texts.article.savedFavorite : texts.article.saveFavorite}
          className={`p-1 hover:text-[#141413] dark:hover:text-white ${
            isSaved ? 'text-[#B91C1C] dark:text-red-400' : ''
          }`}
        >
          <Bookmark className="w-4 h-4" fill={isSaved ? 'currentColor' : 'none'} />
        </button>
      </div>
    </article>
  );
};

export const HeroStory: React.FC<{ article: Article }> = ({ article }) => {
  const { journalists, categories, texts, language } = useEditorial();
  const author = journalists.find((j) => j.id === article.authorId);
  const category = categories.find((c) => c.slug === article.category);

  return (
    <article className="group">
      <Link to={`/article/${article.slug}`} className="block mb-4 overflow-hidden">
        <EditorialImage
          src={article.image}
          alt={article.title}
          aspectClass="aspect-[16/9]"
          priority
          className="group-hover:scale-[1.01] transition-transform duration-300"
        />
      </Link>
      <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E] dark:text-[#9CA3AF]">
        <Link
          to={`/rubrique/${article.category}`}
          className="uppercase tracking-widest font-semibold text-[#102A43] dark:text-sky-300 hover:underline"
        >
          {translateCategoryName(article.category, category?.name || article.category, language)}
        </Link>
        {article.badge && (
          <>
            <span aria-hidden="true">·</span>
            <span className="text-[#B91C1C] dark:text-red-400 font-bold uppercase tracking-wider">
              {translateBadge(article.badge, language)}
            </span>
          </>
        )}
        <span aria-hidden="true">·</span>
        <span className="tabular-nums">{formatRelativeTime(article.publishedAt, language)}</span>
      </div>

      <Link to={`/article/${article.slug}`} className="block mt-2">
        <h1 className="font-editorial text-3xl md:text-4xl lg:text-[2.65rem] font-bold leading-[1.12] tracking-tight break-words group-hover:text-[#B91C1C] dark:group-hover:text-red-400 transition-colors">
          {article.title}
        </h1>
      </Link>

      <p className="font-prose text-base md:text-lg text-[#57534E] dark:text-[#D1D5DB] mt-3 leading-relaxed">
        {article.deck}
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-[#57534E] dark:text-[#9CA3AF] tabular-nums">
        <span>{author?.name}</span>
        <span aria-hidden="true">·</span>
        <span>
          {article.readTimeMinutes} {texts.article.readTimeSuffix}
        </span>
      </div>
    </article>
  );
};

export const AdSlot: React.FC<{ campaign?: AdvertiserCampaign; variant?: 'banner' | 'sidebar' | 'native' }> = ({
  campaign,
  variant = 'banner',
}) => {
  const { texts } = useEditorial();
  if (!campaign || !campaign.active) return null;

  return (
    <aside
      aria-label={texts.home.adLabel}
      className={`border border-[#E2DDD3] dark:border-[#262C36] bg-[#EFECE5]/50 dark:bg-[#151921] ${
        variant === 'banner' ? 'px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4' : 'p-5'
      }`}
    >
      <div>
        <span className="text-[10px] uppercase tracking-[0.2em] text-[#57534E] dark:text-[#9CA3AF] block mb-1">
          {texts.home.adLabel} · {campaign.advertiser}
        </span>
        <p className="font-editorial font-semibold text-base md:text-lg leading-snug">
          {campaign.title}
        </p>
        <p className="text-xs text-[#57534E] dark:text-[#9CA3AF] mt-1">{campaign.tagline}</p>
      </div>
      <Link
        to="/publicite"
        onClick={() => trackAdClickApi(campaign.id)}
        className={`inline-flex items-center justify-center px-4 py-2 text-xs font-semibold border border-[#102A43] dark:border-[#FAF8F4] text-[#102A43] dark:text-[#FAF8F4] hover:bg-[#102A43] hover:text-white dark:hover:bg-[#FAF8F4] dark:hover:text-[#141413] transition-colors whitespace-nowrap shrink-0 ${
          variant !== 'banner' ? 'mt-4 w-full' : ''
        }`}
      >
        {campaign.ctaLabel}
      </Link>
    </aside>
  );
};

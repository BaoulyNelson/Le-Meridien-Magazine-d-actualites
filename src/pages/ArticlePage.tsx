/* Page Article complète : lecture en direct depuis l'API Django, paywall serveur, favoris hors-ligne et commentaires */
import React, { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  Check,
  Copy,
  Flag,
  HeartHandshake,
  Lock,
  Pause,
  Share2,
  ThumbsDown,
  ThumbsUp,
  Type,
  Volume2,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { EditorialImage } from "../components/common/EditorialImage";
import { SeoHead } from "../components/common/SeoHead";
import { ArticleCard } from "../components/editorial/ArticleCard";
import { FacebookImageBank } from "../components/editorial/FacebookImageBank";
import { useEditorial } from "../context/EditorialContext";
import {
  useArticleCommentsQuery,
  useArticleDetailQuery,
} from "../hooks/useEditorialApi";
import {
  translateBadge,
  translateCategoryName,
  translateSubtopicName,
} from "../i18n/translations";
import { formatFrenchDate, formatNumberFr } from "../utils/formatters";

export const ArticlePage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const {
    publishedArticles,
    favoriteItems,
    journalists,
    categories,
    plans,
    reader,
    permissions,
    readingMode,
    setReadingMode,
    fontSize,
    setFontSize,
    toggleFavorite,
    addComment,
    voteComment,
    commentVotes,
    reportComment,
    pushToast,
    settings,
    texts,
    language,
    openDonationModal,
  } = useEditorial();

  const paywallCtaLabel = useMemo(() => {
    if (plans.length === 0) {
      return texts.article.paywallCta;
    }
    const minPrice = Math.min(
      ...plans.map((p) => {
        const n = Number(p.monthlyPrice);
        return Number.isFinite(n) && n >= 0 ? n : 0;
      }),
    );
    const formattedPrice = formatNumberFr(minPrice, language);
    if (language === "en")
      return `Explore plans from ${formattedPrice} HTG/month`;
    if (language === "es") return `Ver planes desde ${formattedPrice} HTG/mes`;
    if (language === "ht")
      return `Dekouvri plan nou yo apati ${formattedPrice} HTG/mwa`;
    return `Découvrir nos formules dès ${formattedPrice} HTG/mois`;
  }, [language, plans, texts.article.paywallCta]);

  const detailQuery = useArticleDetailQuery(slug);

  const offlineFavoriteArticle = useMemo(
    () => favoriteItems.find((f) => f.articleSlug === slug)?.article,
    [favoriteItems, slug],
  );

  const fallbackSummary = useMemo(
    () => publishedArticles.find((a) => a.slug === slug),
    [publishedArticles, slug],
  );

  const article = detailQuery.data || offlineFavoriteArticle || fallbackSummary;
  const commentsQuery = useArticleCommentsQuery(article?.id);
  const articleCommentList = commentsQuery.data ?? [];

  const [progress, setProgress] = useState(0);
  const [copied, setCopied] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [replyToId, setReplyToId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");

  const speechSupported =
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof SpeechSynthesisUtterance !== "undefined";

  useEffect(() => {
    window.scrollTo(0, 0);
    setIsListening(false);
    if (speechSupported) {
      window.speechSynthesis.cancel();
    }
    return () => {
      if (speechSupported) {
        window.speechSynthesis.cancel();
      }
    };
  }, [slug, speechSupported]);

  useEffect(() => {
    const onScroll = () => {
      const total = document.documentElement.scrollHeight - window.innerHeight;
      if (total <= 0) {
        setProgress(0);
        return;
      }
      setProgress(Math.min(100, Math.round((window.scrollY / total) * 100)));
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  if (detailQuery.isLoading && !article) {
    return (
      <main className="max-w-[900px] mx-auto px-4 md:px-6 py-16 space-y-4">
        <div className="h-4 w-40 bg-[#EFECE5] dark:bg-[#1B2028] animate-pulse" />
        <div className="h-12 w-full bg-[#EFECE5] dark:bg-[#1B2028] animate-pulse" />
        <div className="h-72 w-full bg-[#EFECE5] dark:bg-[#1B2028] animate-pulse" />
      </main>
    );
  }

  if (detailQuery.isError && !article) {
    return (
      <main className="max-w-[760px] mx-auto px-4 md:px-6 py-20 text-center space-y-4">
        <SeoHead
          title={`${texts.article.notFoundTitle} — ${settings.magazineName}`}
          description={texts.article.notFoundBody}
        />
        <h1 className="font-editorial text-3xl font-bold">
          {texts.article.notFoundHeading}
        </h1>
        <p className="text-sm text-[#57534E] dark:text-[#9CA3AF]">
          {texts.article.notFoundBody}
        </p>
        <Link
          to="/"
          className="inline-block px-5 py-2.5 text-xs font-semibold bg-[#102A43] text-white"
        >
          {texts.article.backHome}
        </Link>
      </main>
    );
  }

  if (!article) return null;

  const author = journalists.find((j) => j.id === article.authorId);
  const category = categories.find((c) => c.slug === article.category);
  const isSaved = reader.favorites.includes(article.id);
  const isPaywalled =
    article.isPaywalled ??
    (article.isPremium && !reader.subscriptionPlanId && !permissions.canWrite);

  const headings = (article.blocks || [])
    .filter(
      (b): b is Extract<typeof b, { type: "subheading" }> =>
        b.type === "subheading",
    )
    .map((b, idx) => ({ id: `section-${idx}`, text: b.text }));

  const topLevelComments = articleCommentList.filter((c) => !c.parentId);

  const related = publishedArticles
    .filter((a) => a.id !== article.id && a.category === article.category)
    .slice(0, 3);
  const nextArticle =
    publishedArticles.find(
      (a, i) => i > 0 && publishedArticles[i - 1]?.id === article.id,
    ) || publishedArticles.find((a) => a.id !== article.id);

  const proseSizeClass =
    fontSize === "sm"
      ? "text-base"
      : fontSize === "lg"
        ? "text-xl"
        : "text-[18px] md:text-[19px]";

  const handleToggleSpeech = () => {
    if (!speechSupported) return;
    if (isListening) {
      window.speechSynthesis.cancel();
      setIsListening(false);
      return;
    }
    const textParts: string[] = [article.title, article.deck];
    for (const block of article.blocks || []) {
      if (
        block.type === "paragraph" ||
        block.type === "subheading" ||
        block.type === "quote"
      ) {
        textParts.push(block.text);
      } else if (block.type === "callout") {
        textParts.push(`${block.title}. ${block.text}`);
      }
    }
    const utterance = new SpeechSynthesisUtterance(textParts.join(". "));
    utterance.lang =
      language === "en" ? "en-US" : language === "es" ? "es-ES" : "fr-FR";
    utterance.onend = () => setIsListening(false);
    utterance.onerror = () => setIsListening(false);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
    setIsListening(true);
  };

  const handleCopy = () => {
    navigator.clipboard?.writeText(window.location.href).catch(() => {});
    setCopied(true);
    pushToast(texts.article.linkCopied, "success");
    setTimeout(() => setCopied(false), 2500);
  };

  const shareUrl =
    typeof window !== "undefined"
      ? encodeURIComponent(window.location.href)
      : "";
  const shareTitle = encodeURIComponent(article.title);

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    const created = await addComment(article.id, commentText.trim());
    if (created) setCommentText("");
  };

  const handleReplySubmit = async (parentId: string) => {
    if (!replyText.trim()) return;
    const created = await addComment(article.id, replyText.trim(), parentId);
    if (created) {
      setReplyText("");
      setReplyToId(null);
    }
  };

  let subheadingCounter = 0;

  return (
    <div
      className={
        readingMode
          ? "bg-[#F5EEDB] text-[#241E16] min-h-screen transition-colors"
          : "transition-colors"
      }
    >
      <SeoHead
        title={`${article.seoTitle || article.title} — ${settings.magazineName}`}
        description={article.seoDescription || article.deck}
        article={article}
        author={author}
      />

      {/* Barre de progression de lecture */}
      <div
        role="progressbar"
        aria-label={texts.article.readingProgress}
        aria-valuenow={progress}
        aria-valuemin={0}
        aria-valuemax={100}
        className="fixed top-0 left-0 right-0 z-50 h-1 bg-transparent pointer-events-none"
      >
        <div
          className="h-full bg-[#B91C1C] transition-all duration-100"
          style={{ width: `${progress}%` }}
        />
      </div>

      <article className="max-w-[1200px] mx-auto px-4 md:px-6 pt-8 pb-16">
        {/* Fil d'Ariane */}
        <nav
          aria-label={texts.article.breadcrumbLabel}
          className="text-xs text-[#57534E] dark:text-[#9CA3AF] flex items-center gap-2 mb-6"
        >
          <Link to="/" className="hover:underline">
            {texts.nav.home}
          </Link>
          <span aria-hidden="true">/</span>
          <Link
            to={`/rubrique/${article.category}`}
            className="hover:underline"
          >
            {translateCategoryName(
              article.category,
              category?.name || article.category,
              language,
            )}
          </Link>
          <span aria-hidden="true">/</span>
          <span className="truncate max-w-[260px]">
            {translateSubtopicName(article.subtopic, language)}
          </span>
        </nav>

        {/* En-tête éditorial */}
        <header className="max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E] dark:text-[#9CA3AF]">
            <span className="uppercase tracking-[0.16em] font-semibold text-[#102A43] dark:text-sky-300">
              {article.kicker}
            </span>
            {article.badge && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-bold uppercase tracking-wider text-[#B91C1C] dark:text-red-400">
                  {translateBadge(article.badge, language)}
                </span>
              </>
            )}
            {article.isPremium && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-[#854D0E] dark:text-amber-400 font-semibold">
                  <Lock className="w-3 h-3" /> {texts.home.subscriberOnly}
                </span>
              </>
            )}
          </div>

          <h1 className="font-editorial text-3xl md:text-5xl font-bold leading-[1.12] mt-3">
            {article.title}
          </h1>

          <p className="font-prose text-lg md:text-xl text-[#57534E] dark:text-[#D1D5DB] mt-4 leading-relaxed">
            {article.deck}
          </p>

          {/* Encadré Fact-check si applicable */}
          {article.factCheckVerdict && (
            <div className="mt-5 p-4 border border-[#E2DDD3] dark:border-[#262C36] bg-white dark:bg-[#151921]">
              <div className="flex items-center justify-between gap-2 text-xs uppercase tracking-widest mb-1">
                <span>{texts.article.claimVerified}</span>
                <span className="font-bold text-[#B91C1C] dark:text-red-400">
                  {texts.article.verdictLabel} :{" "}
                  {texts.media.verdicts[
                    article.factCheckVerdict as keyof typeof texts.media.verdicts
                  ] || article.factCheckVerdict}
                </span>
              </div>
              <p className="font-prose text-sm italic">
                « {article.factCheckClaim} »
              </p>
            </div>
          )}

          {/* Métadonnées auteur & outils de lecture */}
          <div className="mt-6 pt-5 border-t border-b border-[#E2DDD3] dark:border-[#262C36] py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              {author && (
                <Link
                  to={`/auteur/${author.id}`}
                  className="flex items-center gap-3 group"
                >
                  <div
                    className="w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0"
                    style={{ backgroundColor: author.avatarBg }}
                  >
                    {author.initials}
                  </div>
                  <div className="text-xs">
                    <p className="font-semibold text-sm group-hover:underline">
                      {author.name}
                    </p>
                    <p className="text-[#57534E] dark:text-[#9CA3AF]">
                      {texts.article.publishedOn}{" "}
                      {formatFrenchDate(article.publishedAt, true, language)} ·{" "}
                      <span className="tabular-nums">
                        {article.readTimeMinutes} {texts.article.readTimeSuffix}
                      </span>
                    </p>
                  </div>
                </Link>
              )}
            </div>

            {/* Outils : Écoute, Mode lecture, Taille texte, Favori, Partage */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {speechSupported && (
                <button
                  type="button"
                  onClick={handleToggleSpeech}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#D6CEBE] dark:border-[#2C333F] hover:border-[#102A43]"
                >
                  {isListening ? (
                    <Pause className="w-3.5 h-3.5" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {isListening
                      ? texts.article.pauseAudio
                      : texts.article.listenArticle}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setReadingMode(!readingMode)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 border ${
                  readingMode
                    ? "bg-[#241E16] text-[#F5EEDB] border-[#241E16]"
                    : "border-[#D6CEBE] dark:border-[#2C333F] hover:border-[#102A43]"
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>
                  {readingMode
                    ? texts.article.exitReadingMode
                    : texts.article.readingMode}
                </span>
              </button>

              <div className="inline-flex items-center border border-[#D6CEBE] dark:border-[#2C333F]">
                <span className="px-2 text-[#57534E]" aria-hidden="true">
                  <Type className="w-3.5 h-3.5" />
                </span>
                {(["sm", "md", "lg"] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setFontSize(sz)}
                    className={`px-2 py-1.5 uppercase ${
                      fontSize === sz
                        ? "font-bold bg-[#EFECE5] dark:bg-[#1F252F]"
                        : ""
                    }`}
                  >
                    {sz === "sm" ? "A-" : sz === "md" ? "A" : "A+"}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => toggleFavorite(article.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 border ${
                  isSaved
                    ? "border-[#B91C1C] text-[#B91C1C] font-semibold"
                    : "border-[#D6CEBE] dark:border-[#2C333F]"
                }`}
              >
                <Bookmark
                  className="w-3.5 h-3.5"
                  fill={isSaved ? "currentColor" : "none"}
                />
                <span>
                  {isSaved
                    ? texts.article.savedFavorite
                    : texts.article.saveFavorite}
                </span>
              </button>

              <button
                type="button"
                onClick={handleCopy}
                aria-label={texts.article.copyLink}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#D6CEBE] dark:border-[#2C333F]"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copied ? "✓" : texts.article.copyLink}</span>
              </button>
            </div>
          </div>

          {isListening && (
            <div className="mt-4 p-3 bg-[#102A43] text-white flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <Volume2 className="w-4 h-4 shrink-0" />
                <span>{texts.article.voicePlaying}</span>
              </div>
              <button
                type="button"
                onClick={handleToggleSpeech}
                className="px-3 py-1 bg-white text-[#102A43] font-semibold"
              >
                {texts.article.stopVoice}
              </button>
            </div>
          )}
        </header>

        {/* Image principale avec légende et crédit */}
        <figure className="mt-6 max-w-4xl">
          <EditorialImage
            src={article.image}
            alt={article.title}
            aspectClass="aspect-[16/9]"
            priority
          />
          <figcaption className="mt-2 text-xs text-[#57534E] dark:text-[#9CA3AF] flex flex-wrap justify-between gap-2">
            <span className="font-prose italic">{article.imageCaption}</span>
            <span>
              {texts.article.creditLabel} : {article.imageCredit}
            </span>
          </figcaption>
        </figure>

        {/* Corps de l'article + Sommaire dynamique latéral (70/30) */}
        <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-8 max-w-[68ch] relative">
            <div
              className={`font-prose leading-[1.72] space-y-6 ${proseSizeClass}`}
            >
              {(article.blocks || []).map((block, index) => {
                if (block.type === "paragraph") {
                  const isFirst = index === 0;
                  return (
                    <p
                      key={block.id}
                      className={
                        isFirst
                          ? "first-letter:font-editorial first-letter:text-5xl first-letter:font-bold first-letter:float-left first-letter:mr-3 first-letter:mt-1 first-letter:leading-none"
                          : ""
                      }
                    >
                      {block.text}
                    </p>
                  );
                }

                if (block.type === "subheading") {
                  const targetId = `section-${subheadingCounter++}`;
                  return (
                    <h2
                      key={block.id}
                      id={targetId}
                      className="font-editorial text-2xl md:text-3xl font-bold pt-4 scroll-mt-24"
                    >
                      {block.text}
                    </h2>
                  );
                }

                if (block.type === "quote") {
                  return (
                    <blockquote
                      key={block.id}
                      className="my-6 py-5 border-t border-b border-[#D6CEBE] dark:border-[#2C333F] text-center px-4"
                    >
                      <p className="font-editorial italic text-2xl leading-snug">
                        « {block.text} »
                      </p>
                      {block.attribution && (
                        <footer className="mt-2 font-sans-ui text-xs uppercase tracking-widest text-[#57534E] dark:text-[#9CA3AF]">
                          — {block.attribution}
                        </footer>
                      )}
                    </blockquote>
                  );
                }

                if (block.type === "callout") {
                  return (
                    <aside
                      key={block.id}
                      className="my-6 p-5 bg-[#EFECE5]/80 dark:bg-[#151921] border border-[#D6CEBE] dark:border-[#2C333F] font-sans-ui"
                    >
                      <h3 className="text-sm uppercase tracking-wider font-bold text-[#102A43] dark:text-sky-300 mb-1.5">
                        {block.title}
                      </h3>
                      <p className="text-sm leading-relaxed">{block.text}</p>
                    </aside>
                  );
                }

                if (block.type === "list") {
                  return (
                    <div key={block.id} className="my-5 font-sans-ui text-base">
                      {block.title && (
                        <h4 className="font-bold mb-2">{block.title}</h4>
                      )}
                      <ul className="list-disc pl-5 space-y-1.5">
                        {block.items.map((it, i) => (
                          <li key={i}>{it}</li>
                        ))}
                      </ul>
                    </div>
                  );
                }

                if (block.type === "table") {
                  return (
                    <div
                      key={block.id}
                      className="my-6 overflow-x-auto font-sans-ui text-sm"
                    >
                      <p className="text-xs uppercase tracking-wider text-[#57534E] dark:text-[#9CA3AF] mb-2">
                        {block.caption}
                      </p>
                      <table className="w-full border-collapse border border-[#D6CEBE] dark:border-[#2C333F]">
                        <thead>
                          <tr className="bg-[#EFECE5] dark:bg-[#1B2028]">
                            {block.headers.map((h) => (
                              <th
                                key={h}
                                className="text-left p-2.5 border border-[#D6CEBE] dark:border-[#2C333F] font-semibold"
                              >
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {block.rows.map((row, ri) => (
                            <tr key={ri}>
                              {row.map((cell, ci) => (
                                <td
                                  key={ci}
                                  className="p-2.5 border border-[#D6CEBE] dark:border-[#2C333F] tabular-nums"
                                >
                                  {cell}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  );
                }

                if (block.type === "chart") {
                  return (
                    <div
                      key={block.id}
                      className="my-6 p-5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] font-sans-ui"
                    >
                      <h3 className="font-editorial font-bold text-lg">
                        {block.title}
                      </h3>
                      <p className="text-xs text-[#57534E] dark:text-[#9CA3AF] mb-4">
                        {block.subtitle}
                      </p>
                      <div className="h-56 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={block.data}>
                            <CartesianGrid
                              strokeDasharray="3 3"
                              opacity={0.25}
                            />
                            <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                            <YAxis
                              tick={{ fontSize: 12 }}
                              unit={` ${block.unit}`}
                              width={60}
                            />
                            <Tooltip />
                            <Bar
                              dataKey="value"
                              name={texts.article.targetCapacity}
                              fill="#102A43"
                            />
                            {block.data[0]?.secondary !== undefined && (
                              <Bar
                                dataKey="secondary"
                                name={texts.article.baselineScenario}
                                fill="#9CA3AF"
                              />
                            )}
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  );
                }

                if (block.type === "readAlso") {
                  const target = publishedArticles.find(
                    (a) => a.slug === block.articleSlug,
                  );
                  if (!target && !block.label) return null;
                  return (
                    <div
                      key={block.id}
                      className="my-5 py-3 border-t border-b border-[#E2DDD3] dark:border-[#262C36] font-sans-ui text-sm"
                    >
                      <span className="uppercase tracking-wider text-xs font-bold text-[#B91C1C] mr-2">
                        {texts.article.readAlsoPrefix}
                      </span>
                      <Link
                        to={`/article/${block.articleSlug}`}
                        className="font-semibold hover:underline"
                      >
                        {block.label || target?.title || block.articleSlug}
                      </Link>
                    </div>
                  );
                }

                if (block.type === "image") {
                  return (
                    <figure key={block.id} className="my-6">
                      <EditorialImage
                        src={block.src}
                        alt={block.caption}
                        aspectClass="aspect-[4/3]"
                      />
                      <figcaption className="mt-2 text-xs text-[#57534E]">
                        {block.caption} — {block.credit}
                      </figcaption>
                    </figure>
                  );
                }

                if (block.type === "gallery") {
                  return (
                    <FacebookImageBank
                      key={block.id}
                      title={block.title}
                      images={block.images}
                    />
                  );
                }

                return null;
              })}
            </div>

            {/* Mur d'abonnement appliqué côté serveur */}
            {isPaywalled && (
              <div className="mt-8 relative">
                <div className="h-16 bg-gradient-to-t from-[#FAF8F4] dark:from-[#0D1014] to-transparent -mt-16 relative z-10" />
                <div className="p-8 border border-[#D6CEBE] dark:border-[#2C333F] bg-white dark:bg-[#151921] text-center space-y-4">
                  <Lock className="w-6 h-6 mx-auto text-[#854D0E] dark:text-amber-400" />
                  <h3 className="font-editorial text-2xl font-bold">
                    {texts.article.paywallTitle}
                  </h3>
                  <p className="text-sm text-[#57534E] dark:text-[#9CA3AF] max-w-md mx-auto leading-relaxed">
                    {texts.article.paywallDescription}
                  </p>
                  <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                    <Link
                      to="/abonnement"
                      className="px-6 py-2.5 text-sm font-semibold bg-[#102A43] text-white hover:bg-[#163A5F]"
                    >
                      {paywallCtaLabel}
                    </Link>
                    {!reader.isLoggedIn && (
                      <Link
                        to="/compte"
                        className="px-5 py-2.5 text-xs font-medium border border-[#D6CEBE] dark:border-[#2C333F] hover:border-[#102A43]"
                      >
                        {texts.article.paywallLoginCta}
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Soutien éditorial par don */}
            <div className="mt-8 p-5 border border-[#E2DDD3] dark:border-[#262C36] bg-white dark:bg-[#151921] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="font-editorial text-lg font-bold">
                  {language === "en"
                    ? "Support free, independent reporting"
                    : language === "es"
                      ? "Apoye un periodismo independiente"
                      : language === "ht"
                        ? "Sipòte yon laprès lib ak endepandan"
                        : "Soutenez l’information indépendante"}
                </p>
                <p className="text-xs text-[#57534E] dark:text-[#9CA3AF]">
                  Moncash · Natcash · Sogebank GDS/US · Unibank US/GDS · ZELLE
                  USD
                </p>
              </div>
              <button
                type="button"
                onClick={openDonationModal}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold border border-[#B91C1C] text-[#B91C1C] hover:bg-[#B91C1C] hover:text-white dark:border-red-400 dark:text-red-300 dark:hover:bg-red-500 dark:hover:text-white transition-colors shrink-0 whitespace-nowrap"
              >
                <HeartHandshake className="w-3.5 h-3.5" />
                <span>{texts.utility.donate}</span>
              </button>
            </div>

            {/* Partage social & mots-clés */}
            <div className="mt-10 pt-6 border-t border-[#E2DDD3] dark:border-[#262C36] space-y-5">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold uppercase tracking-wider text-[#57534E]">
                  <Share2 className="w-3.5 h-3.5" /> {texts.article.shareLabel}{" "}
                  :
                </span>
                <a
                  href={`https://wa.me/?text=${shareTitle}%20${shareUrl}`}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 border border-[#D6CEBE] dark:border-[#2C333F] hover:border-[#102A43]"
                >
                  WhatsApp
                </a>
                <a
                  href={`https://www.facebook.com/sharer/sharer.php?u=${shareUrl}`}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 border border-[#D6CEBE] dark:border-[#2C333F] hover:border-[#102A43]"
                >
                  Facebook
                </a>
                <a
                  href={`https://twitter.com/intent/tweet?text=${shareTitle}&url=${shareUrl}`}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 border border-[#D6CEBE] dark:border-[#2C333F] hover:border-[#102A43]"
                >
                  X
                </a>
                <a
                  href={`mailto:?subject=${shareTitle}&body=${shareUrl}`}
                  className="px-3 py-1.5 border border-[#D6CEBE] dark:border-[#2C333F] hover:border-[#102A43]"
                >
                  {texts.article.emailShare}
                </a>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="uppercase tracking-wider text-[#57534E] font-semibold mr-1">
                  {texts.article.tagsTitle} :
                </span>
                {article.tags.map((tag, i) => (
                  <React.Fragment key={tag}>
                    {i > 0 && <span aria-hidden="true">·</span>}
                    <Link
                      to={`/mot-cle/${encodeURIComponent(tag)}`}
                      className="underline decoration-[#D6CEBE] underline-offset-4 hover:text-[#B91C1C]"
                    >
                      {tag}
                    </Link>
                  </React.Fragment>
                ))}
              </div>
            </div>

            {/* Bloc Auteur */}
            {author && (
              <div className="mt-8 p-6 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] flex items-start gap-4">
                <div
                  className="w-12 h-12 rounded-full flex items-center justify-center text-sm font-bold text-white shrink-0"
                  style={{ backgroundColor: author.avatarBg }}
                >
                  {author.initials}
                </div>
                <div>
                  <Link
                    to={`/auteur/${author.id}`}
                    className="font-editorial text-lg font-bold hover:underline"
                  >
                    {author.name}
                  </Link>
                  <p className="text-xs text-[#57534E] dark:text-[#9CA3AF]">
                    {author.role}
                  </p>
                  <p className="text-sm mt-2 leading-relaxed">{author.bio}</p>
                </div>
              </div>
            )}

            {/* Commentaires */}
            <section className="mt-12 pt-8 border-t-2 border-[#141413] dark:border-[#FAF8F4]">
              <h2 className="font-editorial text-2xl font-bold mb-4">
                {texts.article.commentsTitle} ({topLevelComments.length})
              </h2>

              {reader.isLoggedIn ? (
                <form onSubmit={handleCommentSubmit} className="mb-8 space-y-3">
                  <label htmlFor="comment-input" className="sr-only">
                    {texts.article.yourCommentLabel}
                  </label>
                  <textarea
                    id="comment-input"
                    rows={3}
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder={texts.article.commentPlaceholder}
                    className="w-full p-3.5 text-sm bg-white dark:bg-[#151921] border border-[#D6CEBE] dark:border-[#2C333F] focus:outline-none focus:border-[#102A43]"
                  />
                  <button
                    type="submit"
                    className="px-5 py-2 text-xs font-semibold bg-[#102A43] text-white hover:bg-[#163A5F]"
                  >
                    {texts.article.commentSubmit}
                  </button>
                </form>
              ) : (
                <div className="mb-8 p-4 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] flex flex-wrap items-center justify-between gap-3 text-sm">
                  <span className="text-[#57534E] dark:text-[#9CA3AF]">
                    {texts.article.loginToComment}
                  </span>
                  <Link
                    to="/compte"
                    className="px-4 py-2 text-xs font-semibold bg-[#102A43] text-white"
                  >
                    {texts.utility.login}
                  </Link>
                </div>
              )}

              <div className="divide-y divide-[#E2DDD3] dark:divide-[#262C36]">
                {topLevelComments.map((c) => {
                  const replies = articleCommentList.filter(
                    (r) => r.parentId === c.id,
                  );
                  return (
                    <div key={c.id} className="py-4 space-y-2">
                      <div className="flex items-center justify-between text-xs gap-2 flex-wrap">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold">{c.authorName}</span>
                          {c.authorBadge && (
                            <span className="text-[#854D0E] dark:text-amber-400 font-medium">
                              · {c.authorBadge}
                            </span>
                          )}
                          {c.status === "en_attente" && (
                            <span className="px-1.5 py-0.5 text-[11px] font-semibold bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200">
                              {texts.article.pendingModeration}
                            </span>
                          )}
                          <span className="text-[#57534E]">
                            · {formatFrenchDate(c.createdAt, false, language)}
                          </span>
                        </div>
                        {c.status !== "en_attente" && (
                          <button
                            type="button"
                            onClick={() => reportComment(c.id)}
                            className="inline-flex items-center gap-1 text-[#57534E] hover:text-[#B91C1C]"
                          >
                            <Flag className="w-3 h-3" />
                            <span>{texts.article.report}</span>
                          </button>
                        )}
                      </div>
                      <p className="text-sm leading-relaxed">{c.content}</p>
                      <div className="flex items-center gap-4 text-xs text-[#57534E]">
                        <button
                          type="button"
                          onClick={() => voteComment(c.id, "up")}
                          className={`inline-flex items-center gap-1 hover:text-[#141413] ${
                            commentVotes[c.id] === "up"
                              ? "font-bold text-[#102A43]"
                              : ""
                          }`}
                        >
                          <ThumbsUp className="w-3.5 h-3.5" />
                          <span className="tabular-nums">{c.helpfulCount}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => voteComment(c.id, "down")}
                          className={`inline-flex items-center gap-1 hover:text-[#141413] ${
                            commentVotes[c.id] === "down"
                              ? "font-bold text-[#B91C1C]"
                              : ""
                          }`}
                        >
                          <ThumbsDown className="w-3.5 h-3.5" />
                          <span className="tabular-nums">
                            {c.notHelpfulCount}
                          </span>
                        </button>
                        {reader.isLoggedIn && c.status !== "en_attente" && (
                          <button
                            type="button"
                            onClick={() => {
                              setReplyText("");
                              setReplyToId(replyToId === c.id ? null : c.id);
                            }}
                            className="hover:underline"
                          >
                            {texts.article.reply}
                          </button>
                        )}
                      </div>

                      {replyToId === c.id && (
                        <div className="mt-3 pl-4 flex gap-2">
                          <input
                            type="text"
                            value={replyText}
                            onChange={(e) => setReplyText(e.target.value)}
                            placeholder={texts.article.replyPlaceholder}
                            className="flex-1 px-3 py-1.5 text-xs bg-white dark:bg-[#151921] border border-[#D6CEBE] dark:border-[#2C333F]"
                          />
                          <button
                            type="button"
                            onClick={() => handleReplySubmit(c.id)}
                            className="px-3 py-1.5 text-xs font-semibold bg-[#102A43] text-white"
                          >
                            {texts.article.sendReply}
                          </button>
                        </div>
                      )}

                      {replies.length > 0 && (
                        <div className="mt-3 pl-5 border-l border-[#E2DDD3] dark:border-[#262C36] space-y-3">
                          {replies.map((rep) => {
                            const subReplies = articleCommentList.filter(
                              (sr) => sr.parentId === rep.id,
                            );
                            return (
                              <div key={rep.id} className="text-sm space-y-1.5">
                                <div className="flex items-center gap-2 text-xs flex-wrap">
                                  <span className="font-semibold">
                                    {rep.authorName}
                                  </span>
                                  {rep.authorBadge && (
                                    <span className="text-[#854D0E] dark:text-amber-400 font-medium">
                                      · {rep.authorBadge}
                                    </span>
                                  )}
                                  {rep.status === "en_attente" && (
                                    <span className="px-1.5 py-0.5 text-[11px] font-semibold bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200">
                                      {texts.article.pendingModeration}
                                    </span>
                                  )}
                                  <span className="text-[#57534E]">
                                    ·{" "}
                                    {formatFrenchDate(
                                      rep.createdAt,
                                      false,
                                      language,
                                    )}
                                  </span>
                                </div>
                                <p className="text-sm leading-relaxed">
                                  {rep.content}
                                </p>
                                {reader.isLoggedIn &&
                                  rep.status !== "en_attente" && (
                                    <div className="text-xs text-[#57534E]">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setReplyText("");
                                          setReplyToId(
                                            replyToId === rep.id
                                              ? null
                                              : rep.id,
                                          );
                                        }}
                                        className="hover:underline"
                                      >
                                        {texts.article.reply}
                                      </button>
                                    </div>
                                  )}

                                {replyToId === rep.id && (
                                  <div className="mt-2 pl-3 flex gap-2">
                                    <input
                                      type="text"
                                      value={replyText}
                                      onChange={(e) =>
                                        setReplyText(e.target.value)
                                      }
                                      placeholder={
                                        texts.article.replyPlaceholder
                                      }
                                      className="flex-1 px-3 py-1.5 text-xs bg-white dark:bg-[#151921] border border-[#D6CEBE] dark:border-[#2C333F]"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => handleReplySubmit(rep.id)}
                                      className="px-3 py-1.5 text-xs font-semibold bg-[#102A43] text-white"
                                    >
                                      {texts.article.sendReply}
                                    </button>
                                  </div>
                                )}

                                {subReplies.length > 0 && (
                                  <div className="mt-2 pl-4 border-l border-[#E2DDD3] dark:border-[#262C36] space-y-2">
                                    {subReplies.map((sr) => (
                                      <div
                                        key={sr.id}
                                        className="text-sm space-y-0.5"
                                      >
                                        <div className="flex items-center gap-2 text-xs flex-wrap">
                                          <span className="font-semibold">
                                            {sr.authorName}
                                          </span>
                                          {sr.authorBadge && (
                                            <span className="text-[#854D0E] dark:text-amber-400 font-medium">
                                              · {sr.authorBadge}
                                            </span>
                                          )}
                                          {sr.status === "en_attente" && (
                                            <span className="px-1.5 py-0.5 text-[11px] font-semibold bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200">
                                              {texts.article.pendingModeration}
                                            </span>
                                          )}
                                          <span className="text-[#57534E]">
                                            ·{" "}
                                            {formatFrenchDate(
                                              sr.createdAt,
                                              false,
                                              language,
                                            )}
                                          </span>
                                        </div>
                                        <p className="text-sm leading-relaxed">
                                          {sr.content}
                                        </p>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Sommaire dynamique latéral sur ordinateur */}
          <aside className="hidden lg:block lg:col-span-4 lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto overscroll-contain lg:self-start space-y-6">
            {headings.length > 0 && (
              <div className="p-5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36]">
                <h3 className="text-xs uppercase tracking-widest font-semibold text-[#57534E] dark:text-[#9CA3AF] mb-3">
                  {texts.article.tocTitle}
                </h3>
                <ol className="space-y-2 text-sm">
                  {headings.map((h, idx) => (
                    <li key={h.id}>
                      <a
                        href={`#${h.id}`}
                        className="hover:text-[#B91C1C] transition-colors flex gap-2"
                      >
                        <span className="text-[#57534E] tabular-nums">
                          0{idx + 1}.
                        </span>
                        <span>{h.text}</span>
                      </a>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            <div className="p-5 bg-[#EFECE5]/70 dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36]">
              <h3 className="text-xs uppercase tracking-widest font-semibold text-[#57534E] dark:text-[#9CA3AF] mb-3">
                {texts.article.sameSectionTitle}
              </h3>
              <div className="divide-y divide-[#E2DDD3] dark:divide-[#262C36]">
                {related.map((rel) => (
                  <ArticleCard key={rel.id} article={rel} variant="compact" />
                ))}
              </div>
            </div>
          </aside>
        </div>

        {/* Vous aimerez aussi & Article suivant */}
        <section className="mt-14 pt-8 border-t border-[#E2DDD3] dark:border-[#262C36]">
          <h2 className="font-editorial text-2xl font-bold mb-6">
            {texts.article.youMightLike}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {related.map((art) => (
              <ArticleCard key={art.id} article={art} />
            ))}
          </div>

          {nextArticle && (
            <div className="mt-10 p-6 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="text-xs uppercase tracking-widest text-[#57534E]">
                  {texts.article.nextArticle}
                </span>
                <h3 className="font-editorial text-xl font-bold mt-1">
                  {nextArticle.title}
                </h3>
              </div>
              <Link
                to={`/article/${nextArticle.slug}`}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#102A43] text-white shrink-0"
              >
                <span>{texts.home.readMore}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          )}
        </section>
      </article>
    </div>
  );
};

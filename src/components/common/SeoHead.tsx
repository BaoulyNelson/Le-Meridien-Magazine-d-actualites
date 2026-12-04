/* Composant SEO dynamique : title, meta description, OpenGraph, Twitter Cards et JSON-LD */
import React, { useEffect } from 'react';
import { Article, Journalist } from '../../types/editorial';

interface SeoHeadProps {
  title: string;
  description: string;
  article?: Article;
  author?: Journalist;
}

export const SeoHead: React.FC<SeoHeadProps> = ({ title, description, article, author }) => {
  useEffect(() => {
    document.title = title;

    const setMeta = (attr: 'name' | 'property', key: string, value: string) => {
      let tag = document.querySelector(`meta[${attr}="${key}"]`);
      if (!tag) {
        tag = document.createElement('meta');
        tag.setAttribute(attr, key);
        document.head.appendChild(tag);
      }
      tag.setAttribute('content', value);
    };

    setMeta('name', 'description', description);
    setMeta('property', 'og:title', title);
    setMeta('property', 'og:description', description);
    setMeta('property', 'og:type', article ? 'article' : 'website');
    setMeta('name', 'twitter:title', title);
    setMeta('name', 'twitter:description', description);

    let ldScript = document.getElementById('dynamic-news-jsonld');
    if (article) {
      if (!ldScript) {
        ldScript = document.createElement('script');
        ldScript.id = 'dynamic-news-jsonld';
        ldScript.setAttribute('type', 'application/ld+json');
        document.head.appendChild(ldScript);
      }
      ldScript.textContent = JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'NewsArticle',
        headline: article.title,
        description: article.deck,
        datePublished: article.publishedAt,
        dateModified: article.updatedAt || article.publishedAt,
        inLanguage: 'fr-FR',
        author: {
          '@type': 'Person',
          name: author?.name || 'La Rédaction du Méridien',
        },
        publisher: {
          '@type': 'NewsMediaOrganization',
          name: 'Le Méridien',
        },
      });
    } else if (ldScript) {
      ldScript.remove();
    }
  }, [title, description, article, author]);

  return null;
};

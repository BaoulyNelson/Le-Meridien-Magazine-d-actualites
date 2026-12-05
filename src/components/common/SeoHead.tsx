/* Composant SEO dynamique : title, meta description, OpenGraph, Twitter Cards, favicon/logo d'onglet et JSON-LD */
import React, { useEffect } from 'react';
import { useEditorial } from '../../context/EditorialContext';
import { Article, Journalist } from '../../types/editorial';

interface SeoHeadProps {
  title: string;
  description: string;
  article?: Article;
  author?: Journalist;
}

function isSafeIconUrl(url?: string): url is string {
  if (!url) return false;
  const trimmed = url.trim();
  return /^(https?:\/\/|\/)/i.test(trimmed) && !trimmed.startsWith('//');
}

export function applyDocumentTabIcon(logoUrl?: string, faviconUrl?: string): void {
  if (typeof document === 'undefined') return;
  const primaryHref = isSafeIconUrl(logoUrl)
    ? logoUrl.trim()
    : isSafeIconUrl(faviconUrl)
      ? faviconUrl.trim()
      : '/icon.svg';
  const appleHref = isSafeIconUrl(logoUrl)
    ? logoUrl.trim()
    : isSafeIconUrl(faviconUrl)
      ? faviconUrl.trim()
      : '/apple-touch-icon.png';

  let iconLink = document.querySelector('link[rel="icon"]');
  if (!iconLink) {
    iconLink = document.createElement('link');
    iconLink.setAttribute('rel', 'icon');
    document.head.appendChild(iconLink);
  }
  iconLink.setAttribute('href', primaryHref);

  const lowerHref = primaryHref.split('?')[0].toLowerCase();
  if (lowerHref.endsWith('.svg')) {
    iconLink.setAttribute('type', 'image/svg+xml');
  } else if (lowerHref.endsWith('.png')) {
    iconLink.setAttribute('type', 'image/png');
  } else if (lowerHref.endsWith('.webp')) {
    iconLink.setAttribute('type', 'image/webp');
  } else if (lowerHref.endsWith('.jpg') || lowerHref.endsWith('.jpeg')) {
    iconLink.setAttribute('type', 'image/jpeg');
  } else if (lowerHref.endsWith('.ico')) {
    iconLink.setAttribute('type', 'image/x-icon');
  } else {
    iconLink.removeAttribute('type');
  }

  let appleLink = document.querySelector('link[rel="apple-touch-icon"]');
  if (!appleLink) {
    appleLink = document.createElement('link');
    appleLink.setAttribute('rel', 'apple-touch-icon');
    document.head.appendChild(appleLink);
  }
  appleLink.setAttribute('href', appleHref);
}

export const SeoHead: React.FC<SeoHeadProps> = ({ title, description, article, author }) => {
  const { settings, language } = useEditorial();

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
    setMeta('property', 'og:site_name', settings.magazineName);
    setMeta('property', 'og:type', article ? 'article' : 'website');
    setMeta('name', 'twitter:title', title);
    setMeta('name', 'twitter:description', description);

    applyDocumentTabIcon(settings.logoUrl, settings.faviconUrl);

    const locale = language === 'en' ? 'en-US' : language === 'es' ? 'es-ES' : 'fr-FR';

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
        inLanguage: locale,
        author: {
          '@type': 'Person',
          name: author?.name || settings.magazineName,
        },
        publisher: {
          '@type': 'NewsMediaOrganization',
          name: settings.magazineName,
        },
      });
    } else if (ldScript) {
      ldScript.remove();
    }
  }, [title, description, article, author, settings.magazineName, settings.logoUrl, settings.faviconUrl, language]);

  return null;
};

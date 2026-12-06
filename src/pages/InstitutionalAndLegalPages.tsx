/* Pages institutionnelles, Contact & tuyau anonyme, Carrières, Légales, Plan du site et 404 */
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { ApiError } from '../api/client';
import { SeoHead } from '../components/common/SeoHead';
import { useEditorial } from '../context/EditorialContext';
import {
  fetchPublicCareersApi,
  submitAnonymousTipApi,
  submitCareerApplicationApi,
  submitContactMessageApi,
} from '../hooks/useEditorialApi';
import { translateCategoryName } from '../i18n/translations';
import { JobOpeningItem } from '../types/editorial';

export const AboutPage: React.FC = () => {
  const { journalists, settings, texts } = useEditorial();

  return (
    <main className="max-w-[1100px] mx-auto px-4 md:px-6 pt-8 space-y-10">
      <SeoHead
        title={`${texts.institutional.aboutPageTitle} — ${settings.magazineName}`}
        description={texts.institutional.aboutParagraphs[0]}
      />
      <header className="pb-6 border-b-2 border-[#141413] dark:border-[#FAF8F4]">
        <h1 className="font-editorial text-4xl font-bold">
          {texts.institutional.aboutTitlePrefix} {settings.magazineName}
        </h1>
        <div className="mt-5 max-w-3xl space-y-4">
          <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#B91C1C]">
            {texts.institutional.aboutDescriptionLabel}
          </h2>
          {texts.institutional.aboutParagraphs.map((paragraph, idx) => (
            <p
              key={`about-p-${idx}`}
              className="font-prose text-base md:text-lg text-[#57534E] dark:text-[#D1D5DB] leading-relaxed"
            >
              {paragraph}
            </p>
          ))}
          <p className="font-prose text-base md:text-lg font-semibold text-[#141413] dark:text-[#FAF8F4]">
            {texts.institutional.aboutSubscribeLine}
          </p>
          <p className="font-prose text-base text-[#57534E] dark:text-[#D1D5DB]">
            {texts.institutional.aboutWhatsappLabel}{' '}
            <a
              href="https://wa.me/50931023864"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#102A43] dark:text-sky-300 underline underline-offset-4 hover:text-[#B91C1C]"
            >
              +509 31023864
            </a>
          </p>
        </div>
      </header>

      <section>
        <h2 className="font-editorial text-2xl font-bold mb-6">{texts.institutional.teamHeading}</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {journalists.map((j) => (
            <Link
              key={j.id}
              to={`/auteur/${j.id}`}
              className="p-5 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] hover:border-[#102A43]"
            >
              <div
                className="w-12 h-12 rounded-full flex items-center justify-center text-sm font-bold text-white mb-3"
                style={{ backgroundColor: j.avatarBg }}
              >
                {j.initials}
              </div>
              <h3 className="font-editorial text-lg font-bold">{j.name}</h3>
              <p className="text-xs text-[#102A43] dark:text-sky-300 font-medium">{j.role}</p>
              <p className="text-xs text-[#57534E] dark:text-[#9CA3AF] mt-2 line-clamp-3">{j.bio}</p>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
};

export const CharterPage: React.FC = () => {
  const { settings, texts } = useEditorial();
  return (
    <main className="max-w-[800px] mx-auto px-4 md:px-6 pt-8 space-y-6 font-prose leading-relaxed">
      <SeoHead
        title={`${texts.institutional.charterPageTitle} — ${settings.magazineName}`}
        description={texts.institutional.charterDesc}
      />
      <h1 className="font-editorial text-4xl font-bold pb-4 border-b border-[#E2DDD3]">
        {texts.institutional.charterHeading}
      </h1>
      {texts.institutional.charterPoints.map((pt) => (
        <p key={pt.title}>
          <strong>{pt.title}</strong> {pt.body}
        </p>
      ))}
    </main>
  );
};

export const ContactPage: React.FC = () => {
  const { pushToast, settings, texts } = useEditorial();
  const [senderName, setSenderName] = useState('');
  const [senderEmail, setSenderEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState('');
  const [anonymousTip, setAnonymousTip] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (subject.trim().length < 3 || message.trim().length < 10) {
      pushToast(texts.institutional.contactValidationSubject, 'warning');
      return;
    }
    if (!anonymousTip && (senderName.trim().length < 2 || !senderEmail.includes('@'))) {
      pushToast(texts.institutional.contactValidationNamed, 'warning');
      return;
    }

    setSubmitting(true);
    try {
      if (anonymousTip) {
        const res = await submitAnonymousTipApi(subject.trim(), message.trim(), website);
        pushToast(res.message, 'success');
      } else {
        const res = await submitContactMessageApi({
          senderName: senderName.trim(),
          senderEmail: senderEmail.trim(),
          subject: subject.trim(),
          message: message.trim(),
          website,
        });
        pushToast(res.message, 'success');
        setSenderName('');
        setSenderEmail('');
      }
      setSubject('');
      setMessage('');
      setWebsite('');
    } catch (err) {
      if (err instanceof ApiError) {
        pushToast(err.message, 'warning');
      } else {
        pushToast(texts.institutional.contactError, 'warning');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="max-w-[900px] mx-auto px-4 md:px-6 pt-8 space-y-8">
      <SeoHead title={`${texts.institutional.contactPageTitle} — ${settings.magazineName}`} description={texts.institutional.contactSubtitle} />
      <header className="pb-4 border-b-2 border-[#141413] dark:border-[#FAF8F4]">
        <h1 className="font-editorial text-4xl font-bold">{texts.institutional.contactHeading}</h1>
        <p className="font-prose text-lg text-[#57534E] dark:text-[#9CA3AF] mt-2">
          {texts.institutional.contactSubtitle}
        </p>
      </header>

      <form onSubmit={handleSubmit} className="p-6 bg-white dark:bg-[#151921] border border-[#E2DDD3] dark:border-[#262C36] space-y-4">
        <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
          <input
            type="checkbox"
            checked={anonymousTip}
            onChange={(e) => setAnonymousTip(e.target.checked)}
          />
          <span>{texts.institutional.contactAnonToggle}</span>
        </label>

        <input
          type="text"
          name="website"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          className="hidden"
        />

        {!anonymousTip && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              type="text"
              required
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
              placeholder={texts.institutional.contactNamePlaceholder}
              className="w-full px-3.5 py-2.5 text-sm border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
            />
            <input
              type="email"
              required
              value={senderEmail}
              onChange={(e) => setSenderEmail(e.target.value)}
              placeholder={texts.institutional.contactEmailPlaceholder}
              className="w-full px-3.5 py-2.5 text-sm border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
            />
          </div>
        )}

        <input
          type="text"
          required
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder={texts.institutional.contactSubjectPlaceholder}
          className="w-full px-3.5 py-2.5 text-sm border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
        />
        <textarea
          rows={5}
          required
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={texts.institutional.contactMessagePlaceholder}
          className="w-full px-3.5 py-2.5 text-sm border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
        />
        <button
          type="submit"
          disabled={submitting}
          className="px-6 py-2.5 text-xs font-semibold bg-[#102A43] text-white disabled:opacity-60"
        >
          {submitting
            ? texts.institutional.contactSending
            : anonymousTip
              ? texts.institutional.contactSendAnon
              : texts.institutional.contactSendNamed}
        </button>
      </form>
    </main>
  );
};

export const CareersPage: React.FC = () => {
  const { pushToast, settings, texts } = useEditorial();
  const careersQuery = useQuery({
    queryKey: ['public', 'careers'],
    queryFn: fetchPublicCareersApi,
  });
  const openings = careersQuery.data ?? [];

  const [selectedJob, setSelectedJob] = useState<JobOpeningItem | null>(null);
  const [applicantName, setApplicantName] = useState('');
  const [email, setEmail] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedJob) return;
    if (applicantName.trim().length < 2 || !email.includes('@') || message.trim().length < 10) {
      pushToast(texts.institutional.careersValidation, 'warning');
      return;
    }
    setSubmitting(true);
    try {
      const res = await submitCareerApplicationApi({
        openingId: selectedJob.id,
        applicantName: applicantName.trim(),
        email: email.trim(),
        portfolioUrl: portfolioUrl.trim(),
        message: message.trim(),
        website,
      });
      pushToast(res.message, 'success');
      setSelectedJob(null);
      setApplicantName('');
      setEmail('');
      setPortfolioUrl('');
      setMessage('');
      setWebsite('');
    } catch (err) {
      pushToast(
        err instanceof ApiError ? err.message : texts.institutional.careersError,
        'warning'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="max-w-[900px] mx-auto px-4 md:px-6 pt-8 space-y-8">
      <SeoHead title={`${texts.institutional.careersPageTitle} — ${settings.magazineName}`} description={`${texts.institutional.careersHeading} — ${settings.magazineName}.`} />
      <h1 className="font-editorial text-4xl font-bold pb-4 border-b border-[#E2DDD3]">
        {texts.institutional.careersHeading}
      </h1>

      {careersQuery.isLoading ? (
        <p className="text-sm text-[#57534E]">{texts.institutional.careersLoading}</p>
      ) : openings.length === 0 ? (
        <p className="text-sm text-[#57534E]">{texts.institutional.careersEmpty}</p>
      ) : (
        <div className="divide-y divide-[#E2DDD3] dark:divide-[#262C36]">
          {openings.map((job) => (
            <div key={job.id} className="py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <span className="text-xs uppercase tracking-wider text-[#57534E]">
                  {job.team} · {job.location} · {job.contractType}
                </span>
                <h2 className="font-editorial text-xl font-bold mt-1">{job.title}</h2>
                {job.description && (
                  <p className="text-sm text-[#57534E] dark:text-[#9CA3AF]">{job.description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelectedJob(job)}
                className="px-4 py-2 text-xs font-semibold border border-[#102A43] dark:border-[#FAF8F4] hover:bg-[#102A43] hover:text-white transition-colors shrink-0"
              >
                {texts.institutional.careersApply}
              </button>
            </div>
          ))}
        </div>
      )}

      {selectedJob && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="career-modal-title"
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
        >
          <div className="max-w-lg w-full bg-white dark:bg-[#151921] border border-[#D6CEBE] dark:border-[#2C333F] p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-xs uppercase tracking-widest text-[#57534E]">
                  {selectedJob.team} · {selectedJob.contractType}
                </span>
                <h2 id="career-modal-title" className="font-editorial text-2xl font-bold mt-1">
                  {texts.institutional.careersModalPrefix} {selectedJob.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedJob(null)}
                aria-label={texts.institutional.careersCloseModal}
                className="p-1 text-[#57534E] hover:text-[#141413] dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleApply} className="space-y-3 text-sm">
              <input
                type="text"
                name="website"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                className="hidden"
              />
              <input
                type="text"
                required
                value={applicantName}
                onChange={(e) => setApplicantName(e.target.value)}
                placeholder={texts.institutional.careersNamePlaceholder}
                className="w-full px-3.5 py-2.5 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
              />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={texts.institutional.careersEmailPlaceholder}
                className="w-full px-3.5 py-2.5 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
              />
              <input
                type="url"
                value={portfolioUrl}
                onChange={(e) => setPortfolioUrl(e.target.value)}
                placeholder={texts.institutional.careersPortfolioPlaceholder}
                className="w-full px-3.5 py-2.5 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
              />
              <textarea
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={texts.institutional.careersMessagePlaceholder}
                className="w-full px-3.5 py-2.5 border border-[#D6CEBE] dark:border-[#2C333F] bg-transparent"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedJob(null)}
                  className="px-4 py-2 text-xs font-medium border border-[#D6CEBE] dark:border-[#2C333F]"
                >
                  {texts.institutional.careersCancel}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 text-xs font-semibold bg-[#102A43] text-white disabled:opacity-60"
                >
                  {submitting ? texts.institutional.careersSubmitting : texts.institutional.careersSubmit}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
};

export const LegalPage: React.FC = () => {
  const { settings, texts } = useEditorial();
  const displayDisclaimer =
    !settings.demoDisclaimer || settings.demoDisclaimer === 'Plateforme éditoriale configurable — données de démonstration.'
      ? texts.institutional.legalDefaultTerms
      : settings.demoDisclaimer;

  return (
    <main className="max-w-[800px] mx-auto px-4 md:px-6 pt-8 space-y-5 font-prose leading-relaxed">
      <SeoHead title={`${texts.institutional.legalHeading} — ${settings.magazineName}`} description={texts.institutional.legalHeading} />
      <h1 className="font-editorial text-4xl font-bold pb-4 border-b border-[#E2DDD3]">{texts.institutional.legalHeading}</h1>
      <p>
        <strong>{texts.institutional.legalPublication}</strong> {settings.magazineName}
      </p>
      {settings.legalPublisher && (
        <p>
          <strong>{texts.institutional.legalPublisher}</strong> {settings.legalPublisher}
        </p>
      )}
      {settings.legalAddress && (
        <p>
          <strong>{texts.institutional.legalAddress}</strong> {settings.legalAddress}
        </p>
      )}
      {settings.contactEmail && (
        <p>
          <strong>{texts.institutional.legalContact}</strong> {settings.contactEmail}
        </p>
      )}
      <p id="conditions">
        <strong>{texts.institutional.legalTerms}</strong> {displayDisclaimer}
      </p>
    </main>
  );
};

export const PrivacyPage: React.FC = () => {
  const { settings, texts } = useEditorial();
  return (
    <main className="max-w-[800px] mx-auto px-4 md:px-6 pt-8 space-y-5 font-prose leading-relaxed">
      <SeoHead title={`${texts.institutional.privacyHeading} — ${settings.magazineName}`} description={texts.institutional.privacyDesc} />
      <h1 className="font-editorial text-4xl font-bold pb-4 border-b border-[#E2DDD3]">{texts.institutional.privacyHeading}</h1>
      <p>{texts.institutional.privacyP1}</p>
      <p>{texts.institutional.privacyP2}</p>
    </main>
  );
};

export const CookiesPage: React.FC = () => {
  const { cookieConsent, setCookieConsent, settings, texts } = useEditorial();
  return (
    <main className="max-w-[800px] mx-auto px-4 md:px-6 pt-8 space-y-6">
      <SeoHead title={`${texts.institutional.cookiesPageTitle} — ${settings.magazineName}`} description={texts.institutional.cookiesDesc} />
      <h1 className="font-editorial text-4xl font-bold pb-4 border-b border-[#E2DDD3]">{texts.cookies.title}</h1>
      <p className="font-prose text-base leading-relaxed">
        {texts.institutional.cookiesStatusLabel}{' '}
        <strong>{cookieConsent === 'all' ? texts.cookies.acceptAll : cookieConsent === 'essential' ? texts.cookies.essentialOnly : '—'}</strong>{' '}
        ({texts.institutional.cookiesVersionLabel} {settings.cookiesPolicyVersion}).
      </p>
      <div className="flex gap-3">
        <button type="button" onClick={() => setCookieConsent('all')} className="px-4 py-2 text-xs font-semibold bg-[#102A43] text-white">
          {texts.cookies.acceptAll}
        </button>
        <button type="button" onClick={() => setCookieConsent('essential')} className="px-4 py-2 text-xs font-semibold border border-[#D6CEBE]">
          {texts.cookies.essentialOnly}
        </button>
      </div>
    </main>
  );
};

export const SitemapPage: React.FC = () => {
  const { categories, publishedArticles, settings, texts, language } = useEditorial();
  return (
    <main className="max-w-[1000px] mx-auto px-4 md:px-6 pt-8 space-y-8">
      <SeoHead title={`${texts.institutional.sitemapTitle} — ${settings.magazineName}`} description={texts.institutional.sitemapDesc} />
      <h1 className="font-editorial text-4xl font-bold pb-4 border-b border-[#E2DDD3]">{texts.institutional.sitemapTitle}</h1>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div>
          <h2 className="font-editorial text-xl font-bold mb-3">{texts.nav.sections}</h2>
          <ul className="space-y-2 text-sm">
            {categories.map((c) => (
              <li key={c.slug}>
                <Link to={`/rubrique/${c.slug}`} className="hover:underline">
                  {translateCategoryName(c.slug, c.name, language)}
                </Link>
              </li>
            ))}
            <li><Link to="/en-direct" className="hover:underline">{texts.nav.live}</Link></li>
            <li><Link to="/fact-check" className="hover:underline">{texts.nav.factCheck}</Link></li>
            <li><Link to="/dossiers" className="hover:underline">{texts.nav.dossiers}</Link></li>
            <li><Link to="/videos" className="hover:underline">{texts.home.videosTitle}</Link></li>
            <li><Link to="/podcasts" className="hover:underline">{texts.home.podcastsTitle}</Link></li>
            <li><Link to="/galeries" className="hover:underline">{texts.home.galleriesTitle}</Link></li>
            <li><Link to="/agenda" className="hover:underline">{texts.home.agendaTitle}</Link></li>
          </ul>
        </div>
        <div>
          <h2 className="font-editorial text-xl font-bold mb-3">{texts.home.latestTitle}</h2>
          <ul className="space-y-2 text-sm">
            {publishedArticles.slice(0, 15).map((a) => (
              <li key={a.id}><Link to={`/article/${a.slug}`} className="hover:underline">{a.title}</Link></li>
            ))}
          </ul>
        </div>
      </div>
    </main>
  );
};

export const NotFoundPage: React.FC = () => {
  const { settings, texts } = useEditorial();
  return (
    <main className="max-w-[700px] mx-auto px-4 py-20 text-center space-y-4">
      <SeoHead title={`${texts.institutional.notFoundPageTitle} — ${settings.magazineName}`} description={texts.institutional.notFoundDesc} />
      <span className="text-xs uppercase tracking-[0.25em] text-[#B91C1C] font-semibold">{texts.institutional.notFoundCode}</span>
      <h1 className="font-editorial text-4xl md:text-5xl font-bold">{texts.institutional.notFoundTitle}</h1>
      <p className="font-prose text-lg text-[#57534E] dark:text-[#9CA3AF]">
        {texts.institutional.notFoundDesc}
      </p>
      <div className="pt-4 flex justify-center gap-3">
        <Link to="/" className="px-5 py-2.5 text-xs font-semibold bg-[#102A43] text-white">
          {texts.nav.home}
        </Link>
        <Link to="/recherche" className="px-5 py-2.5 text-xs font-semibold border border-[#D6CEBE]">
          {texts.nav.search}
        </Link>
      </div>
    </main>
  );
};

/* Bandeau de consentement cookies et lecteur audio podcast persistant */
import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Pause, Play, Volume2, X } from 'lucide-react';
import { useEditorial } from '../../context/EditorialContext';
import { formatDurationSeconds } from '../../utils/formatters';

export const CookieConsentBar: React.FC = () => {
  const { cookieConsent, setCookieConsent, texts } = useEditorial();
  if (cookieConsent !== 'pending') return null;

  return (
    <div
      role="region"
      aria-label={texts.cookies.title}
      className="fixed bottom-16 lg:bottom-4 left-4 right-4 md:left-6 md:right-auto md:max-w-md z-40 bg-white dark:bg-[#151921] border border-[#D6CEBE] dark:border-[#2C333F] p-4 shadow-md"
    >
      <h4 className="font-editorial font-semibold text-sm mb-1">{texts.cookies.title}</h4>
      <p className="text-xs text-[#57534E] dark:text-[#9CA3AF] leading-relaxed mb-3">
        {texts.cookies.description}{' '}
        <Link to="/cookies" className="underline">
          {texts.home.readMore}
        </Link>
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setCookieConsent('all')}
          className="px-3 py-1.5 text-xs font-semibold bg-[#102A43] text-white hover:bg-[#163A5F]"
        >
          {texts.cookies.acceptAll}
        </button>
        <button
          type="button"
          onClick={() => setCookieConsent('essential')}
          className="px-3 py-1.5 text-xs font-medium border border-[#D6CEBE] dark:border-[#2C333F] hover:bg-[#EFECE5] dark:hover:bg-[#1B2028]"
        >
          {texts.cookies.essentialOnly}
        </button>
      </div>
    </div>
  );
};

export const FloatingPodcastPlayer: React.FC = () => {
  const { activePodcast, setActivePodcast, texts } = useEditorial();
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [duration, setDuration] = useState(0);
  const [audioUnavailable, setAudioUnavailable] = useState(false);

  const hasAudioSource = Boolean(activePodcast?.audioUrl);

  useEffect(() => {
    setElapsed(0);
    setPlaying(false);
    setAudioUnavailable(false);
    setDuration(activePodcast?.durationSeconds || 0);
    const el = audioRef.current;
    if (!activePodcast || !activePodcast.audioUrl || !el) return;
    el.currentTime = 0;
    void el
      .play()
      .then(() => setPlaying(true))
      .catch(() => setPlaying(false));
  }, [activePodcast]);

  if (!activePodcast) return null;

  const totalDuration = duration > 0 ? duration : activePodcast.durationSeconds || 1;
  const pct = Math.min(100, Math.round((elapsed / totalDuration) * 100));

  const togglePlay = () => {
    const el = audioRef.current;
    if (!el || !hasAudioSource || audioUnavailable) return;
    if (playing) {
      el.pause();
      setPlaying(false);
    } else {
      void el
        .play()
        .then(() => setPlaying(true))
        .catch(() => setAudioUnavailable(true));
    }
  };

  return (
    <div className="fixed bottom-16 lg:bottom-4 right-4 z-40 w-[calc(100%-2rem)] max-w-sm bg-[#102A43] text-white border border-white/15 p-3.5 shadow-lg">
      {hasAudioSource && (
        <audio
          ref={audioRef}
          src={activePodcast.audioUrl}
          preload="metadata"
          onLoadedMetadata={(e) => {
            const d = Math.floor(e.currentTarget.duration);
            if (Number.isFinite(d) && d > 0) setDuration(d);
          }}
          onTimeUpdate={(e) => setElapsed(Math.floor(e.currentTarget.currentTime))}
          onEnded={() => setPlaying(false)}
          onError={() => {
            setPlaying(false);
            setAudioUnavailable(true);
          }}
        />
      )}

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-sky-200">
            <Volume2 className="w-3.5 h-3.5" />
            <span>{activePodcast.series}</span>
          </div>
          <p className="text-sm font-semibold truncate mt-0.5">{activePodcast.title}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            audioRef.current?.pause();
            setActivePodcast(null);
          }}
          aria-label={texts.utility.closeAudioPlayer}
          className="p-1 text-white/70 hover:text-white"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {!hasAudioSource || audioUnavailable ? (
        <p className="mt-3 text-xs text-white/80">{texts.utility.audioUnavailable}</p>
      ) : (
        <div className="mt-3 flex items-center gap-3">
          <button
            type="button"
            onClick={togglePlay}
            aria-label={playing ? texts.utility.pause : texts.utility.play}
            className="w-8 h-8 flex items-center justify-center bg-white text-[#102A43] shrink-0"
          >
            {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          </button>
          <div className="flex-1">
            <div className="h-1 bg-white/20 overflow-hidden">
              <div className="h-full bg-[#B91C1C]" style={{ width: `${pct}%` }} />
            </div>
            <div className="flex justify-between text-[11px] text-white/75 mt-1 tabular-nums">
              <span>{formatDurationSeconds(elapsed)}</span>
              <span>{formatDurationSeconds(totalDuration)}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

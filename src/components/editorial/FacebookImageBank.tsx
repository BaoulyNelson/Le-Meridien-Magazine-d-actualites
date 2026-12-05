/* Banque d'images multi-photos façon Facebook avec mosaïque adaptative et visionneuse plein écran */
import React, { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Images, X } from 'lucide-react';
import { GalleryBlockImage } from '../../types/editorial';

interface FacebookImageBankProps {
  title?: string;
  images: GalleryBlockImage[];
}

function isSafeSrc(src?: string): boolean {
  if (!src) return false;
  const trimmed = src.trim();
  return /^(https?:\/\/|\/)/i.test(trimmed) && !trimmed.startsWith('//');
}

export const FacebookImageBank: React.FC<FacebookImageBankProps> = ({ title, images }) => {
  const safeImages = images.filter((img) => isSafeSrc(img.src));
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const count = safeImages.length;

  const goPrev = useCallback(() => {
    setActiveIndex((idx) => (idx === null ? null : (idx - 1 + count) % count));
  }, [count]);

  const goNext = useCallback(() => {
    setActiveIndex((idx) => (idx === null ? null : (idx + 1) % count));
  }, [count]);

  useEffect(() => {
    if (activeIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveIndex(null);
      else if (e.key === 'ArrowLeft') goPrev();
      else if (e.key === 'ArrowRight') goNext();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndex, goPrev, goNext]);

  if (count === 0) return null;

  const renderTile = (
    img: GalleryBlockImage,
    index: number,
    aspectClass: string,
    extraOverlayCount = 0
  ) => (
    <button
      key={img.id || `${img.src}-${index}`}
      type="button"
      onClick={() => setActiveIndex(index)}
      aria-label={img.caption ? `Agrandir : ${img.caption}` : `Agrandir la photo ${index + 1}`}
      className={`relative w-full ${aspectClass} overflow-hidden bg-[#EFECE5] dark:bg-[#1B2028] group focus:outline-none focus:ring-2 focus:ring-[#102A43]`}
    >
      <img
        src={img.src}
        alt={img.caption || `Photo ${index + 1}`}
        loading="lazy"
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
      />
      {extraOverlayCount > 0 && (
        <div className="absolute inset-0 bg-black/60 flex items-center justify-center text-white">
          <span className="font-sans-ui text-2xl md:text-3xl font-bold tabular-nums">
            +{extraOverlayCount}
          </span>
        </div>
      )}
    </button>
  );

  const activePhoto = activeIndex !== null ? safeImages[activeIndex] : null;

  return (
    <section className="my-7 font-sans-ui">
      {(title || count > 1) && (
        <div className="flex items-center justify-between gap-2 mb-2.5 text-xs text-[#57534E] dark:text-[#9CA3AF]">
          <span className="inline-flex items-center gap-1.5 font-semibold uppercase tracking-wider text-[#102A43] dark:text-sky-300">
            <Images className="w-3.5 h-3.5" />
            <span>{title || 'Galerie photos'}</span>
          </span>
          <span className="tabular-nums">{count} photo{count > 1 ? 's' : ''}</span>
        </div>
      )}

      {count === 1 && (
        <figure className="border border-[#E2DDD3] dark:border-[#262C36] overflow-hidden bg-white dark:bg-[#151921]">
          {renderTile(safeImages[0], 0, 'aspect-[16/10]')}
          {(safeImages[0].caption || safeImages[0].credit) && (
            <figcaption className="px-3 py-2 text-xs text-[#57534E] dark:text-[#9CA3AF] flex flex-wrap justify-between gap-2">
              <span>{safeImages[0].caption}</span>
              {safeImages[0].credit && <span>© {safeImages[0].credit}</span>}
            </figcaption>
          )}
        </figure>
      )}

      {count === 2 && (
        <div className="grid grid-cols-2 gap-1.5 border border-[#E2DDD3] dark:border-[#262C36] p-1 bg-white dark:bg-[#151921]">
          {safeImages.map((img, i) => renderTile(img, i, 'aspect-[4/3]'))}
        </div>
      )}

      {count === 3 && (
        <div className="space-y-1.5 border border-[#E2DDD3] dark:border-[#262C36] p-1 bg-white dark:bg-[#151921]">
          <div>{renderTile(safeImages[0], 0, 'aspect-[16/9]')}</div>
          <div className="grid grid-cols-2 gap-1.5">
            {renderTile(safeImages[1], 1, 'aspect-[4/3]')}
            {renderTile(safeImages[2], 2, 'aspect-[4/3]')}
          </div>
        </div>
      )}

      {count === 4 && (
        <div className="grid grid-cols-2 gap-1.5 border border-[#E2DDD3] dark:border-[#262C36] p-1 bg-white dark:bg-[#151921]">
          {safeImages.map((img, i) => renderTile(img, i, 'aspect-[4/3]'))}
        </div>
      )}

      {count >= 5 && (
        <div className="space-y-1.5 border border-[#E2DDD3] dark:border-[#262C36] p-1 bg-white dark:bg-[#151921]">
          <div className="grid grid-cols-2 gap-1.5">
            {renderTile(safeImages[0], 0, 'aspect-[4/3]')}
            {renderTile(safeImages[1], 1, 'aspect-[4/3]')}
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {renderTile(safeImages[2], 2, 'aspect-square')}
            {renderTile(safeImages[3], 3, 'aspect-square')}
            {renderTile(safeImages[4], 4, 'aspect-square', count > 5 ? count - 5 : 0)}
          </div>
        </div>
      )}

      {activeIndex !== null && activePhoto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={title || 'Visionneuse de la banque d’images'}
          onClick={() => setActiveIndex(null)}
          className="fixed inset-0 z-50 bg-black/90 text-white flex flex-col justify-between p-4 md:p-6"
        >
          <div
            className="flex items-center justify-between gap-4 text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="min-w-0">
              <span className="uppercase tracking-widest text-white/70 font-semibold">
                {title || 'Banque d’images'} ·{' '}
                <span className="tabular-nums">
                  {activeIndex + 1} / {count}
                </span>
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveIndex(null)}
              aria-label="Fermer la galerie"
              className="p-2 bg-white/10 hover:bg-white/20 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div
            className="relative flex-1 flex items-center justify-center my-3 min-h-0"
            onClick={(e) => e.stopPropagation()}
          >
            {count > 1 && (
              <button
                type="button"
                onClick={goPrev}
                aria-label="Photo précédente"
                className="absolute left-2 md:left-4 z-10 p-2.5 bg-black/60 hover:bg-black/85 border border-white/20"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
            )}

            <img
              src={activePhoto.src}
              alt={activePhoto.caption || `Photo ${activeIndex + 1}`}
              referrerPolicy="no-referrer"
              className="max-h-[68vh] max-w-full object-contain"
            />

            {count > 1 && (
              <button
                type="button"
                onClick={goNext}
                aria-label="Photo suivante"
                className="absolute right-2 md:right-4 z-10 p-2.5 bg-black/60 hover:bg-black/85 border border-white/20"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            )}
          </div>

          <div
            className="max-w-4xl w-full mx-auto space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            {(activePhoto.caption || activePhoto.credit) && (
              <div className="flex flex-wrap justify-between gap-2 text-xs text-white/85 border-t border-white/15 pt-2.5">
                <span>{activePhoto.caption}</span>
                {activePhoto.credit && (
                  <span className="text-white/60">Crédit : {activePhoto.credit}</span>
                )}
              </div>
            )}

            {count > 1 && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {safeImages.map((thumb, idx) => (
                  <button
                    key={thumb.id || `${thumb.src}-${idx}`}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    aria-label={`Voir photo ${idx + 1}`}
                    className={`w-14 h-14 shrink-0 overflow-hidden border-2 transition-opacity ${
                      idx === activeIndex
                        ? 'border-white opacity-100'
                        : 'border-transparent opacity-55 hover:opacity-90'
                    }`}
                  >
                    <img
                      src={thumb.src}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};

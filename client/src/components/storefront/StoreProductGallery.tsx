import React, { useState, useEffect } from 'react';
import fallbackImage from '../../assets/product-placeholder.svg';
import { ChevronLeft, ChevronRight, X, ZoomIn } from 'lucide-react';

export interface StoreProductGalleryProps {
  title: string;
  activeImage: string;
  images: string[];
  onSelect: (img: string) => void;
}

const FALLBACK_IMG = fallbackImage;

export const StoreProductGallery: React.FC<StoreProductGalleryProps> = ({
  title,
  activeImage,
  images,
  onSelect,
}) => {
  const [zoomOpen, setZoomOpen] = useState(false);
  const [imgSrc, setImgSrc] = useState(activeImage || FALLBACK_IMG);

  useEffect(() => {
    setImgSrc(activeImage || FALLBACK_IMG);
  }, [activeImage]);

  useEffect(() => {
    if (!zoomOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        setZoomOpen(false);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [zoomOpen]);

  const currentIdx = Math.max(0, images.indexOf(activeImage));
  const stepImage = (dir: -1 | 1) => {
    if (images.length <= 1) return;
    const nextIdx = (currentIdx + dir + images.length) % images.length;
    onSelect(images[nextIdx]);
  };

  return (
    <>
      <div className="p-5 sm:p-6 bg-slate-50/70 flex flex-col gap-3 border-b lg:border-b-0 lg:border-r border-slate-100">
        <div className="relative group aspect-square rounded-xl overflow-hidden bg-white border border-slate-200">
          <img
            key={imgSrc}
            src={imgSrc}
            alt={title}
            onClick={() => setZoomOpen(true)}
            onError={() => setImgSrc(FALLBACK_IMG)}
            className="w-full h-full object-contain p-3 cursor-zoom-in transition-opacity duration-200 animate-backdrop-in"
          />
          <button
            type="button"
            onClick={() => setZoomOpen(true)}
            aria-label="Zoom product image"
            className="absolute bottom-3 right-3 p-2 rounded-full bg-white/95 border border-slate-200 text-slate-600 hover:text-primary-dark hover:border-primary shadow-sm opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          {images.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => stepImage(-1)}
                aria-label="Previous image"
                className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-white/95 border border-slate-200 text-slate-600 hover:text-primary-dark shadow-sm opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => stepImage(1)}
                aria-label="Next image"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-white/95 border border-slate-200 text-slate-600 hover:text-primary-dark shadow-sm opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </>
          )}
        </div>

        {images.length > 1 && (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {images.slice(0, 8).map((img, i) => (
              <button
                key={`${img}-${i}`}
                type="button"
                onClick={() => onSelect(img)}
                aria-label={`View image ${i + 1}`}
                className={`w-14 h-14 rounded-lg overflow-hidden border-2 shrink-0 bg-white p-0.5 transition-all duration-150 ${
                  activeImage === img
                    ? 'border-primary ring-2 ring-primary/20'
                    : 'border-slate-200 opacity-75 hover:opacity-100 hover:border-slate-300'
                }`}
              >
                <img
                  src={img}
                  alt=""
                  onError={(e) => { (e.currentTarget as HTMLImageElement).src = FALLBACK_IMG; }}
                  className="w-full h-full object-contain"
                />
              </button>
            ))}
          </div>
        )}
      </div>

      {zoomOpen && (
        <div
          onClick={() => setZoomOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label={`${title} enlarged image`}
          className="fixed inset-0 z-[70] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 animate-backdrop-in"
        >
          <button
            type="button"
            onClick={() => setZoomOpen(false)}
            aria-label="Close zoomed image"
            className="absolute top-4 right-4 p-2.5 rounded-full bg-white text-slate-800 hover:text-primary-dark shadow-lg"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={imgSrc}
            alt={title}
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[85vh] object-contain rounded-xl bg-white p-4 shadow-2xl animate-card-modal"
          />
        </div>
      )}
    </>
  );
};

import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, X, Maximize2 } from 'lucide-react';
import type { GalleryItem } from '../types/api';
import { ResilientImage } from '../components/ResilientImage';

interface GalleryPageProps {
  items: GalleryItem[];
  loading: boolean;
}

const CATEGORIES = ['All', 'Architecture', 'Culinary', 'Cocktails', 'Dining Room'] as const;

export const GalleryPage: React.FC<GalleryPageProps> = ({ items, loading }) => {
  const [category, setCategory] = useState<string>('All');
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [tilt, setTilt] = useState<{ id: number; rx: number; ry: number } | null>(null);

  const filtered =
    category === 'All' ? items : items.filter((item) => item.category === category);

  useEffect(() => {
    if (activeIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveIndex(null);
      } else if (e.key === 'ArrowRight') {
        setActiveIndex((prev) => (prev === null ? null : (prev + 1) % filtered.length));
      } else if (e.key === 'ArrowLeft') {
        setActiveIndex((prev) =>
          prev === null ? null : (prev - 1 + filtered.length) % filtered.length
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndex, filtered.length]);

  const activeItem = activeIndex !== null ? filtered[activeIndex] ?? null : null;

  const handleCardMove = (e: React.PointerEvent<HTMLButtonElement>, id: number) => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ id, rx: -ny * 5, ry: nx * 5 });
  };

  return (
    <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-12 sm:py-16">
      <div className="border-b border-[#C9A25D]/15 pb-8">
        <p className="text-xs tracking-wider text-[#C9A25D] uppercase">Spaces & Plates</p>
        <h1 className="mt-2 font-display text-4xl sm:text-5xl font-semibold text-[#F4EFE6] text-balance">
          Editorial Gallery
        </h1>
        <p className="mt-2 text-sm text-[#B3ACA0] max-w-2xl">
          Architectural studies of the 1932 Art Deco interior at 70 Pine Street alongside culinary visualizations from the kitchen and granite bar. Select any study to open the full-screen lightbox.
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-2" role="tablist" aria-label="Gallery categories">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={category === cat}
              onClick={() => {
                setCategory(cat);
                setActiveIndex(null);
              }}
              className={`px-3.5 py-2 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                category === cat
                  ? 'bg-[#C9A25D] text-[#0D0D0F] font-semibold'
                  : 'bg-[#151519] text-[#B3ACA0] border border-[#C9A25D]/15 hover:text-[#F4EFE6]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-72 rounded-xl bg-[#151519] border border-[#C9A25D]/10" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="mt-12 p-10 rounded-xl bg-[#151519] border border-[#C9A25D]/15 text-center">
          <p className="font-display text-2xl text-[#F4EFE6]">No studies in this category</p>
          <button
            type="button"
            onClick={() => setCategory('All')}
            className="mt-4 px-4 py-2 text-xs font-semibold rounded bg-[#C9A25D] text-[#0D0D0F] cursor-pointer"
          >
            View All Studies
          </button>
        </div>
      ) : (
        <div className="mt-10 grid grid-cols-1 md:grid-cols-12 gap-6">
          {filtered.map((item, idx) => {
            const isWide = item.aspectRatio === 'landscape' && idx % 3 === 0;
            const colClass = isWide ? 'md:col-span-7' : 'md:col-span-5';
            const heightClass = isWide ? 'aspect-[16/10]' : 'aspect-[4/3]';
            const isTilted = tilt?.id === item.id;

            return (
              <div
                key={item.id}
                className={`${colClass} rounded-xl border border-[#C9A25D]/15 bg-[#151519] overflow-hidden`}
              >
                <button
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  onPointerMove={(e) => handleCardMove(e, item.id)}
                  onPointerLeave={() => setTilt(null)}
                  style={
                    isTilted
                      ? {
                          transform: `perspective(900px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
                          transition: 'transform 120ms ease-out',
                        }
                      : {
                          transform: 'perspective(900px) rotateX(0deg) rotateY(0deg)',
                          transition: 'transform 300ms ease-out',
                        }
                  }
                  className="group block w-full text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A25D]"
                >
                  <div className={`relative ${heightClass} w-full overflow-hidden bg-[#121215]`}>
                    <ResilientImage
                      src={item.imageUrl}
                      alt={`Editorial visualization: ${item.title}`}
                      title={item.title}
                      subtitle={item.category}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                    />
                    <span className="absolute top-3 right-3 inline-flex items-center justify-center w-8 h-8 rounded bg-[#0D0D0F]/80 border border-[#C9A25D]/30 text-[#E0BE7D] opacity-0 group-hover:opacity-100 transition-opacity">
                      <Maximize2 className="w-4 h-4" aria-hidden="true" />
                    </span>
                  </div>
                  <div className="p-5">
                    <div className="flex items-center gap-2 text-xs text-[#8D867A]">
                      <span>{item.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>Editorial visualization</span>
                    </div>
                    <h2 className="mt-1.5 font-display text-2xl font-semibold text-[#F4EFE6] group-hover:text-[#E0BE7D] transition-colors">
                      {item.title}
                    </h2>
                    <p className="mt-1.5 text-sm text-[#B3ACA0] leading-relaxed">{item.caption}</p>
                  </div>
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Keyboard-Accessible Lightbox */}
      {activeItem && activeIndex !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 sm:p-8"
          role="dialog"
          aria-modal="true"
          aria-label={activeItem.title}
          onClick={() => setActiveIndex(null)}
        >
          <div
            className="relative w-full max-w-4xl rounded-xl bg-[#151519] border border-[#C9A25D]/30 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#C9A25D]/15">
              <div>
                <p className="text-xs text-[#C9A25D]">
                  {activeItem.category} · Editorial visualization ({activeIndex + 1} / {filtered.length})
                </p>
                <h2 className="font-display text-2xl text-[#F4EFE6]">{activeItem.title}</h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveIndex(null)}
                aria-label="Close lightbox"
                className="inline-flex items-center justify-center w-10 h-10 rounded border border-[#C9A25D]/25 text-[#F4EFE6] hover:border-[#C9A25D] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="relative aspect-[16/10] w-full bg-[#0D0D0F]">
              <ResilientImage
                src={activeItem.imageUrl}
                alt={`Editorial visualization: ${activeItem.title}`}
                title={activeItem.title}
                className="w-full h-full object-contain"
              />

              {filtered.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveIndex((activeIndex - 1 + filtered.length) % filtered.length)
                    }
                    aria-label="Previous image"
                    className="absolute left-3 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-10 h-10 rounded bg-[#0D0D0F]/85 border border-[#C9A25D]/35 text-[#F4EFE6] hover:border-[#C9A25D] cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveIndex((activeIndex + 1) % filtered.length)}
                    aria-label="Next image"
                    className="absolute right-3 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-10 h-10 rounded bg-[#0D0D0F]/85 border border-[#C9A25D]/35 text-[#F4EFE6] hover:border-[#C9A25D] cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>

            <div className="px-5 py-4 text-sm text-[#B3ACA0]">{activeItem.caption}</div>
          </div>
        </div>
      )}
    </div>
  );
};

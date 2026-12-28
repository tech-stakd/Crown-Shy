import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Box, Image as ImageIcon } from 'lucide-react';
import type { MenuItem } from '../types/api';
import { DishShowcase3D } from '../components/three/DishShowcase3D';
import { ResilientImage } from '../components/ResilientImage';

interface DishDetailPageProps {
  slug: string;
  onNavigate: (path: string) => void;
}

export const DishDetailPage: React.FC<DishDetailPageProps> = ({ slug, onNavigate }) => {
  const [item, setItem] = useState<MenuItem | null>(null);
  const [related, setRelated] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [viewMode, setViewMode] = useState<'3d' | 'image'>('3d');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setViewMode('3d');

    fetch(`/api/menu/${encodeURIComponent(slug)}`)
      .then(async (res) => {
        if (!res.ok) throw new Error('Dish not found');
        return res.json();
      })
      .then((data) => {
        if (!active) return;
        setItem(data.item);
        setRelated(data.related || []);
      })
      .catch(() => {
        if (active) setError('Unable to load dish details.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-16">
        <div className="h-96 rounded-xl bg-[#151519] border border-[#C9A25D]/10" />
      </div>
    );
  }

  if (error || !item) {
    return (
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-20 text-center">
        <h1 className="font-display text-3xl text-[#F4EFE6]">Menu Item Unavailable</h1>
        <p className="mt-2 text-sm text-[#B3ACA0]">{error || 'This dish could not be located.'}</p>
        <button
          type="button"
          onClick={() => onNavigate('/menu')}
          className="mt-6 px-5 py-2.5 bg-[#C9A25D] text-[#0D0D0F] text-xs font-semibold rounded cursor-pointer"
        >
          Return to Menu
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-10 sm:py-16">
      <button
        type="button"
        onClick={() => onNavigate('/menu')}
        className="inline-flex items-center gap-2 text-xs font-medium text-[#B3ACA0] hover:text-[#E0BE7D] transition-colors cursor-pointer mb-8"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Menu</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Left: 3D Interactive Viewer + Editorial Visualization Switcher */}
        <div className="lg:col-span-7 space-y-4">
          {item.imageUrl && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setViewMode('3d')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded cursor-pointer ${
                  viewMode === '3d'
                    ? 'bg-[#C9A25D] text-[#0D0D0F] font-semibold'
                    : 'bg-[#151519] text-[#B3ACA0] border border-[#C9A25D]/20'
                }`}
              >
                <Box className="w-3.5 h-3.5" />
                <span>Interactive 360° 3D Study</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('image')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded cursor-pointer ${
                  viewMode === 'image'
                    ? 'bg-[#C9A25D] text-[#0D0D0F] font-semibold'
                    : 'bg-[#151519] text-[#B3ACA0] border border-[#C9A25D]/20'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>Editorial Visualization</span>
              </button>
            </div>
          )}

          {viewMode === '3d' ? (
            <DishShowcase3D modelType={item.modelType} dishName={item.name} fallbackImage={item.imageUrl} />
          ) : (
            <div className="h-[360px] sm:h-[440px] rounded-xl overflow-hidden border border-[#C9A25D]/20">
              <ResilientImage
                src={item.imageUrl}
                alt={`Editorial visualization of ${item.name}`}
                title={item.name}
                className="w-full h-full object-cover"
              />
            </div>
          )}

          <p className="text-xs text-[#8D867A]">
            {viewMode === '3d'
              ? 'Drag to orbit 360°, scroll to zoom, or select a studio camera angle below.'
              : 'Editorial culinary visualization created for digital presentation; plating varies seasonally at 70 Pine Street.'}
          </p>
        </div>

        {/* Right: Verified Culinary Information */}
        <div className="lg:col-span-5 bg-[#151519] border border-[#C9A25D]/20 rounded-xl p-7">
          <div className="flex items-center gap-2 text-xs text-[#8D867A]">
            <span>{item.category}</span>
            <span aria-hidden="true">·</span>
            <span>{item.service}</span>
            <span aria-hidden="true">·</span>
            <span>{item.isAvailable ? 'Available' : 'Seasonal Pause'}</span>
          </div>

          <h1 className="mt-3 font-display text-4xl font-semibold text-[#F4EFE6] text-balance">{item.name}</h1>

          <p className="mt-2 font-mono-tabular text-2xl font-medium text-[#E0BE7D]">{item.priceLabel}</p>

          <p className="mt-5 text-sm sm:text-base text-[#D5CFC4] leading-relaxed">{item.description}</p>

          <div className="mt-6 pt-6 border-t border-[#C9A25D]/15 space-y-4 text-sm">
            <div>
              <p className="text-xs font-semibold text-[#C9A25D] uppercase tracking-wider">Key Components</p>
              <p className="mt-1 text-[#B3ACA0]">{item.ingredients || 'Seasonal market components'}</p>
            </div>

            <div>
              <p className="text-xs font-semibold text-[#C9A25D] uppercase tracking-wider">Dietary & Allergens</p>
              <p className="mt-1 text-[#B3ACA0]">
                {item.dietaryInfo || 'Please inform our dining room team of any allergies.'}
              </p>
            </div>
          </div>

          <div className="mt-8 flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={() => onNavigate('/reservations')}
              className="flex-1 py-3 px-5 bg-[#C9A25D] text-[#0D0D0F] text-xs font-semibold rounded hover:bg-[#E0BE7D] transition-colors cursor-pointer"
            >
              Reserve a Table
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/contact')}
              className="flex-1 py-3 px-5 border border-[#C9A25D]/35 text-[#F4EFE6] text-xs font-medium rounded hover:border-[#C9A25D] transition-colors cursor-pointer"
            >
              Dietary Inquiry
            </button>
          </div>
        </div>
      </div>

      {/* Related Dishes */}
      {related.length > 0 && (
        <section className="mt-16 pt-12 border-t border-[#C9A25D]/15">
          <h2 className="font-display text-3xl font-semibold text-[#F4EFE6] mb-6">
            More from {item.category}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {related.map((rel) => (
              <a
                key={rel.id}
                href={`/menu/${rel.slug}`}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(`/menu/${rel.slug}`);
                }}
                className="p-5 rounded-xl bg-[#151519] border border-[#C9A25D]/15 hover:border-[#C9A25D]/45 transition-colors flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-display text-xl font-semibold text-[#F4EFE6]">{rel.name}</h3>
                    <span className="font-mono-tabular text-xs text-[#E0BE7D]">{rel.priceLabel}</span>
                  </div>
                  <p className="mt-2 text-xs text-[#B3ACA0] line-clamp-2">{rel.description}</p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-xs text-[#C9A25D]">
                  Explore <ArrowRight className="w-3 h-3" />
                </span>
              </a>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};

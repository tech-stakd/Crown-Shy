import React, { useMemo, useState } from 'react';
import { Search, QrCode, Printer, ArrowRight } from 'lucide-react';
import type { MenuItem } from '../types/api';
import { filterMenuItems } from '../lib/rules';
import { ResilientImage } from '../components/ResilientImage';
import { QRMenuModal } from '../components/QRMenuModal';

interface MenuPageProps {
  items: MenuItem[];
  loading: boolean;
  onNavigate: (path: string) => void;
}

const CATEGORIES = ['All', 'Starters', 'Mains', 'Desserts', 'Cocktails'] as const;
const SERVICES = ['All', 'Lunch', 'Dinner', 'Bar & Dining'] as const;

export const MenuPage: React.FC<MenuPageProps> = ({ items, loading, onNavigate }) => {
  const [category, setCategory] = useState<string>('All');
  const [service, setService] = useState<string>('All');
  const [vegetarianOnly, setVegetarianOnly] = useState<boolean>(false);
  const [query, setQuery] = useState<string>('');
  const [qrOpen, setQrOpen] = useState<boolean>(false);

  const filtered = useMemo(
    () =>
      filterMenuItems(items, {
        category,
        service,
        vegetarianOnly,
        query,
      }),
    [items, category, service, vegetarianOnly, query]
  );

  return (
    <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-12 sm:py-16">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-[#C9A25D]/15 pb-8">
        <div>
          <p className="text-xs tracking-wider text-[#C9A25D] uppercase">Verified Culinary Offerings</p>
          <h1 className="mt-2 font-display text-4xl sm:text-5xl font-semibold text-[#F4EFE6]">
            Menus & Signature Cocktails
          </h1>
          <p className="mt-2 text-sm text-[#B3ACA0] max-w-2xl">
            Verified dishes and beverages from Crown Shy’s Lunch, Dinner, Dessert, and Cocktail programs. Click any dish to explore its 360° 3D study and verified ingredients.
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setQrOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded border border-[#C9A25D]/35 text-[#E0BE7D] hover:border-[#C9A25D] transition-colors cursor-pointer whitespace-nowrap"
          >
            <QrCode className="w-4 h-4" />
            <span>QR Table Menu</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded border border-[#C9A25D]/20 text-[#F4EFE6] hover:border-[#C9A25D] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            <span>Print Menu</span>
          </button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="no-print mt-8 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Menu categories">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={category === cat}
              onClick={() => setCategory(cat)}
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

        <div className="flex flex-wrap items-center gap-3">
          <label className="relative flex-1 sm:w-64">
            <span className="sr-only">Search menu items</span>
            <Search className="w-4 h-4 text-[#8D867A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search dishes, ingredients..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded bg-[#151519] border border-[#C9A25D]/20 text-[#F4EFE6] placeholder:text-[#8D867A] focus:outline-none focus:border-[#C9A25D]"
            />
          </label>

          <select
            aria-label="Filter by dining service"
            value={service}
            onChange={(e) => setService(e.target.value)}
            className="px-3 py-2 text-xs font-medium rounded bg-[#151519] border border-[#C9A25D]/20 text-[#F4EFE6] focus:outline-none focus:border-[#C9A25D]"
          >
            {SERVICES.map((svc) => (
              <option key={svc} value={svc}>
                {svc === 'All' ? 'All Services' : svc}
              </option>
            ))}
          </select>

          <button
            type="button"
            aria-pressed={vegetarianOnly}
            onClick={() => setVegetarianOnly((v) => !v)}
            className={`px-3 py-2 text-xs font-medium rounded border transition-colors cursor-pointer whitespace-nowrap ${
              vegetarianOnly
                ? 'bg-[#1C1C22] border-[#C9A25D] text-[#E0BE7D]'
                : 'bg-[#151519] border-[#C9A25D]/20 text-[#B3ACA0] hover:text-[#F4EFE6]'
            }`}
          >
            Vegetarian Only
          </button>
        </div>
      </div>

      {/* Menu Grid */}
      {loading ? (
        <div className="mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-64 rounded-xl bg-[#151519] border border-[#C9A25D]/10" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="mt-14 p-10 rounded-xl border border-[#C9A25D]/15 bg-[#151519] text-center">
          <p className="font-display text-2xl text-[#F4EFE6]">No matching dishes found</p>
          <p className="mt-2 text-sm text-[#B3ACA0]">Try clearing the search query or switching to All Categories.</p>
          <button
            type="button"
            onClick={() => {
              setCategory('All');
              setService('All');
              setVegetarianOnly(false);
              setQuery('');
            }}
            className="mt-5 px-4 py-2 text-xs font-semibold rounded bg-[#C9A25D] text-[#0D0D0F] cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="group rounded-xl border border-[#C9A25D]/15 bg-[#151519] overflow-hidden flex flex-col justify-between hover:border-[#C9A25D]/45 transition-all"
            >
              <a
                href={`/menu/${item.slug}`}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(`/menu/${item.slug}`);
                }}
                className="block flex-1"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#121215]">
                  <ResilientImage
                    src={item.imageUrl}
                    alt={item.imageUrl ? `Editorial visualization of ${item.name}` : item.name}
                    title={item.name}
                    subtitle={`${item.category} · ${item.service}`}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                  />
                </div>
                <div className="p-5">
                  <div className="flex items-center gap-2 text-xs text-[#8D867A]">
                    <span>{item.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.service}</span>
                    {item.isVegetarian && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#C9A25D]">Vegetarian</span>
                      </>
                    )}
                    {!item.isAvailable && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-amber-400">Currently Unavailable</span>
                      </>
                    )}
                  </div>

                  <div className="mt-2 flex items-baseline justify-between gap-3">
                    <h2 className="font-display text-2xl font-semibold text-[#F4EFE6] group-hover:text-[#E0BE7D] transition-colors">
                      {item.name}
                    </h2>
                    <span className="font-mono-tabular text-sm font-medium text-[#E0BE7D] shrink-0">
                      {item.priceLabel}
                    </span>
                  </div>

                  <p className="mt-2 text-sm text-[#B3ACA0] leading-relaxed">{item.description}</p>
                </div>
              </a>

              <div className="px-5 pb-5 pt-2 border-t border-[#C9A25D]/10 flex items-center justify-between text-xs text-[#B3ACA0]">
                <span className="truncate pr-2">{item.dietaryInfo || 'Ask server for allergen details'}</span>
                <button
                  type="button"
                  onClick={() => onNavigate(`/menu/${item.slug}`)}
                  className="inline-flex items-center gap-1 font-medium text-[#E0BE7D] hover:text-[#F4EFE6] shrink-0 cursor-pointer"
                >
                  <span>3D View</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      <QRMenuModal open={qrOpen} onClose={() => setQrOpen(false)} />
    </div>
  );
};

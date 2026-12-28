import React from 'react';
import type { RestaurantInfo } from '../types/api';
import { PWAInstallButton } from './PWAInstallButton';

interface FooterProps {
  restaurant: RestaurantInfo | null;
  onNavigate: (path: string) => void;
}

export const Footer: React.FC<FooterProps> = ({ restaurant, onNavigate }) => {
  const handleLink = (e: React.MouseEvent, path: string) => {
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <footer className="no-print border-t border-[#C9A25D]/15 bg-[#0A0A0C] text-[#B3ACA0]">
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-14 grid grid-cols-1 md:grid-cols-4 gap-10">
        <div className="md:col-span-1">
          <p className="font-display text-2xl font-semibold text-[#F4EFE6]">Crown Shy</p>
          <p className="mt-2 text-sm leading-relaxed">
            {restaurant?.tagline || 'Contemporary American · Ground Floor of 70 Pine Street'}
          </p>
          <p className="mt-3 text-xs text-[#C9A25D]">{restaurant?.award || 'One Michelin Star · Awarded 2019'}</p>
        </div>

        <div>
          <h3 className="text-xs font-semibold tracking-wider text-[#F4EFE6] mb-3">Location & Contact</h3>
          <p className="text-sm">{restaurant?.address || '70 Pine St, New York, NY 10005'}</p>
          <p className="text-sm mt-1 font-mono-tabular">
            <a href={`tel:${(restaurant?.phone || '(212) 517-1932').replace(/[^0-9+]/g, '')}`} className="hover:text-[#F4EFE6]">
              {restaurant?.phone || '(212) 517-1932'}
            </a>
          </p>
          <p className="text-sm mt-1">
            <a href={`mailto:${restaurant?.eventsEmail || 'events@crownshy.nyc'}`} className="hover:text-[#F4EFE6]">
              {restaurant?.eventsEmail || 'events@crownshy.nyc'}
            </a>
          </p>
          <p className="text-sm mt-1">
            <a href={`mailto:${restaurant?.ordersEmail || 'orders@crownshy.nyc'}`} className="hover:text-[#F4EFE6]">
              {restaurant?.ordersEmail || 'orders@crownshy.nyc'}
            </a>
          </p>
        </div>

        <div>
          <h3 className="text-xs font-semibold tracking-wider text-[#F4EFE6] mb-3">Service Hours</h3>
          <ul className="text-sm space-y-1.5">
            <li>Lunch: Mon – Fri, 11:30 AM – 2:00 PM</li>
            <li>Dinner: Sun – Wed, 5:00 PM – 9:30 PM</li>
            <li>Dinner: Thu – Sat, 5:00 PM – 10:00 PM</li>
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-semibold tracking-wider text-[#F4EFE6] mb-3">Explore</h3>
          <ul className="text-sm space-y-2">
            <li>
              <a href="/menu" onClick={(e) => handleLink(e, '/menu')} className="hover:text-[#F4EFE6]">
                Menus & Cocktails
              </a>
            </li>
            <li>
              <a href="/reservations" onClick={(e) => handleLink(e, '/reservations')} className="hover:text-[#F4EFE6]">
                Table Reservations
              </a>
            </li>
            <li>
              <a
                href={restaurant?.mapsUrl || 'https://maps.app.goo.gl/ovJ6mrczHQTEwJT7A'}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#F4EFE6]"
              >
                Directions (70 Pine St)
              </a>
            </li>
            <li>
              <a
                href="https://www.instagram.com/crownshynyc/"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#F4EFE6]"
              >
                Instagram ({restaurant?.instagram || '@crownshynyc'})
              </a>
            </li>
          </ul>
          <div className="mt-4">
            <PWAInstallButton />
          </div>
        </div>
      </div>

      <div className="border-t border-[#C9A25D]/10">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#8D867A]">
          <p>Crown Shy · 70 Pine Street, New York, NY 10005</p>
          <p>Visual dish and room renders are editorial visualizations; menu details reflect verified Crown Shy sources.</p>
        </div>
      </div>
    </footer>
  );
};

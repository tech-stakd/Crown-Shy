import React, { useCallback, useEffect, useState } from 'react';
import type { GalleryItem, MenuItem, RestaurantInfo, ReviewItem } from './types/api';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { CustomCursor } from './components/CustomCursor';
import { OfflineIndicator } from './components/OfflineIndicator';
import { HomePage } from './pages/HomePage';
import { AboutPage } from './pages/AboutPage';
import { MenuPage } from './pages/MenuPage';
import { DishDetailPage } from './pages/DishDetailPage';
import { GalleryPage } from './pages/GalleryPage';
import { ReservationsPage } from './pages/ReservationsPage';
import { ContactPage } from './pages/ContactPage';
import { AdminPage } from './pages/AdminPage';

function normalizePath(pathname: string): string {
  if (!pathname || pathname === '/') return '/';
  return pathname.replace(/\/+$/, '') || '/';
}

export default function App() {
  const [currentPath, setCurrentPath] = useState<string>(() =>
    normalizePath(window.location.pathname)
  );
  const [quotaExceeded, setQuotaExceeded] = useState<boolean>(false);

  const [restaurant, setRestaurant] = useState<RestaurantInfo | null>(null);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [galleryItems, setGalleryItems] = useState<GalleryItem[]>([]);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const loadPublicData = useCallback(async () => {
    try {
      const [restRes, menuRes, galRes, revRes] = await Promise.all([
        fetch('/api/restaurant'),
        fetch('/api/menu'),
        fetch('/api/gallery'),
        fetch('/api/reviews'),
      ]);
      if (restRes.ok) setRestaurant(await restRes.json());
      if (menuRes.ok) setMenuItems((await menuRes.json()).items || []);
      if (galRes.ok) setGalleryItems((await galRes.json()).items || []);
      if (revRes.ok) setReviews((await revRes.json()).reviews || []);
    } catch {
      // Offline cache or initial load fallback handled gracefully
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPublicData();
  }, [loadPublicData]);

  useEffect(() => {
    const onQuotaExceeded = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setCurrentPath(normalizePath(window.location.pathname));
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((path: string) => {
    const target = normalizePath(path);
    if (target !== normalizePath(window.location.pathname)) {
      window.history.pushState({}, '', target);
    }
    setCurrentPath(target);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const featuredItems = menuItems.filter((item) => item.isFeatured);

  const renderPage = () => {
    if (currentPath === '/') {
      return (
        <HomePage
          restaurant={restaurant}
          featuredItems={featuredItems.length > 0 ? featuredItems : menuItems.slice(0, 4)}
          reviews={reviews}
          onNavigate={navigate}
        />
      );
    }
    if (currentPath === '/about') {
      return <AboutPage onNavigate={navigate} />;
    }
    if (currentPath === '/menu') {
      return <MenuPage items={menuItems} loading={loading} onNavigate={navigate} />;
    }
    if (currentPath.startsWith('/menu/')) {
      const slug = decodeURIComponent(currentPath.slice('/menu/'.length));
      return <DishDetailPage slug={slug} onNavigate={navigate} />;
    }
    if (currentPath === '/gallery') {
      return <GalleryPage items={galleryItems} loading={loading} />;
    }
    if (currentPath === '/reservations') {
      return <ReservationsPage onNavigate={navigate} />;
    }
    if (currentPath === '/contact') {
      return (
        <ContactPage
          restaurant={restaurant}
          quotaExceeded={quotaExceeded}
          onReviewSubmitted={loadPublicData}
        />
      );
    }
    if (currentPath === '/admin') {
      return <AdminPage onDataChanged={loadPublicData} />;
    }

    // 404 fallback inside SPA
    return (
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-24 text-center">
        <p className="text-xs uppercase tracking-wider text-[#C9A25D]">70 Pine Street</p>
        <h1 className="mt-2 font-display text-4xl font-semibold text-[#F4EFE6]">Page Not Found</h1>
        <p className="mt-2 text-sm text-[#B3ACA0]">
          The requested dining room page could not be located.
        </p>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="mt-6 px-5 py-2.5 bg-[#C9A25D] text-[#0D0D0F] text-xs font-semibold rounded hover:bg-[#E0BE7D] cursor-pointer"
        >
          Return Home
        </button>
      </div>
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#0D0D0F] text-[#F4EFE6] selection:bg-[#C9A25D]/30 selection:text-[#F4EFE6]">
      <CustomCursor />

      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {restaurant?.announcement && (
        <div className="no-print bg-[#151519] border-b border-[#C9A25D]/20 px-4 py-2 text-center text-xs text-[#E0BE7D]">
          {restaurant.announcement}
        </div>
      )}

      <Navbar currentPath={currentPath} onNavigate={navigate} />

      <main className="flex-1">{renderPage()}</main>

      <Footer restaurant={restaurant} onNavigate={navigate} />
      <OfflineIndicator />
    </div>
  );
}

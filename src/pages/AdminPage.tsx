import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  LogOut,
  Plus,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import type {
  EnquiryItem,
  GalleryItem,
  MenuItem,
  ReservationItem,
  RestaurantInfo,
  ReviewItem,
} from '../types/api';

interface AdminPageProps {
  onDataChanged: () => void;
}

type AdminTab = 'overview' | 'reservations' | 'menu' | 'gallery' | 'enquiries' | 'reviews' | 'settings';

export const AdminPage: React.FC<AdminPageProps> = ({ onDataChanged }) => {
  // Token strictly stored in React memory (never localStorage or sessionStorage)
  const [token, setToken] = useState<string>('');
  const [authStatus, setAuthStatus] = useState<{
    initialized: boolean;
    requiresEnvPasscode: boolean;
    loading: boolean;
  }>({ initialized: true, requiresEnvPasscode: false, loading: true });

  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [metrics, setMetrics] = useState<Record<string, number>>({});
  const [reservations, setReservations] = useState<ReservationItem[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [galleryItems, setGalleryItems] = useState<GalleryItem[]>([]);
  const [enquiries, setEnquiries] = useState<EnquiryItem[]>([]);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [restaurantInfo, setRestaurantInfo] = useState<RestaurantInfo | null>(null);
  const [actionNotice, setActionNotice] = useState('');

  // New Menu Item Form
  const [newDish, setNewDish] = useState({
    name: '',
    category: 'Mains' as 'Starters' | 'Mains' | 'Desserts' | 'Cocktails',
    service: 'Dinner' as 'Lunch' | 'Dinner' | 'Lunch & Dinner' | 'Bar & Dining',
    price: 34,
    description: '',
    ingredients: '',
    dietaryInfo: '',
    isVegetarian: false,
    modelType: 'plate' as 'bread' | 'fritters' | 'chicken' | 'shortrib' | 'cocktail' | 'dessert' | 'plate',
  });

  // New Gallery Form
  const [newGallery, setNewGallery] = useState({
    title: '',
    category: 'Dining Room' as 'Architecture' | 'Culinary' | 'Cocktails' | 'Dining Room',
    caption: '',
    imageUrl: '/src/assets/images/crown_shy_dining_room_1796306543561.jpg',
    aspectRatio: 'landscape' as 'landscape' | 'portrait' | 'square',
  });

  const authHeaders = useCallback(
    (extra: Record<string, string> = {}) => ({
      ...extra,
      Authorization: `Bearer ${token}`,
    }),
    [token]
  );

  const fetchAuthStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/status');
      const data = await res.json();
      setAuthStatus({
        initialized: Boolean(data.initialized),
        requiresEnvPasscode: Boolean(data.requiresEnvPasscode),
        loading: false,
      });
    } catch {
      setAuthStatus({ initialized: true, requiresEnvPasscode: false, loading: false });
    }
  }, []);

  useEffect(() => {
    fetchAuthStatus();
  }, [fetchAuthStatus]);

  const loadDashboardData = useCallback(async () => {
    if (!token) return;
    try {
      const [ovRes, resvRes, menuRes, galRes, enqRes, revRes, restRes] = await Promise.all([
        fetch('/api/admin/overview', { headers: authHeaders() }),
        fetch('/api/admin/reservations', { headers: authHeaders() }),
        fetch('/api/menu?includeUnavailable=true', { headers: authHeaders() }),
        fetch('/api/gallery'),
        fetch('/api/admin/enquiries', { headers: authHeaders() }),
        fetch('/api/admin/reviews', { headers: authHeaders() }),
        fetch('/api/restaurant'),
      ]);

      if (ovRes.status === 401) {
        setToken('');
        return;
      }

      if (ovRes.ok) setMetrics((await ovRes.json()).metrics || {});
      if (resvRes.ok) setReservations((await resvRes.json()).reservations || []);
      if (menuRes.ok) setMenuItems((await menuRes.json()).items || []);
      if (galRes.ok) setGalleryItems((await galRes.json()).items || []);
      if (enqRes.ok) setEnquiries((await enqRes.json()).enquiries || []);
      if (revRes.ok) setReviews((await revRes.json()).reviews || []);
      if (restRes.ok) setRestaurantInfo(await restRes.json());
    } catch {
      setActionNotice('Failed to refresh dashboard data.');
    }
  }, [token, authHeaders]);

  useEffect(() => {
    if (token) loadDashboardData();
  }, [token, loadDashboardData]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSubmitting(true);
    try {
      const endpoint =
        !authStatus.initialized && !authStatus.requiresEnvPasscode
          ? '/api/admin/bootstrap'
          : '/api/admin/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Authentication failed.');
        return;
      }
      setToken(data.token);
      setPasswordInput('');
      setAuthStatus((prev) => ({ ...prev, initialized: true }));
    } catch {
      setAuthError('Network error during authentication.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = async () => {
    if (token) {
      await fetch('/api/admin/logout', { method: 'POST', headers: authHeaders() }).catch(() => {});
    }
    setToken('');
    setPasswordInput('');
  };

  const updateReservationStatus = async (id: number, status: string) => {
    const res = await fetch(`/api/admin/reservations/${id}`, {
      method: 'PATCH',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      setActionNotice(`Reservation #${id} marked ${status}.`);
      loadDashboardData();
    }
  };

  const toggleDishAvailability = async (item: MenuItem) => {
    const res = await fetch(`/api/admin/menu/${item.id}`, {
      method: 'PATCH',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ isAvailable: !item.isAvailable }),
    });
    if (res.ok) {
      setActionNotice(`${item.name} updated.`);
      await loadDashboardData();
      onDataChanged();
    }
  };

  const deleteDish = async (id: number, name: string) => {
    const res = await fetch(`/api/admin/menu/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    if (res.ok) {
      setActionNotice(`Removed ${name} from menu.`);
      await loadDashboardData();
      onDataChanged();
    }
  };

  const createDish = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/menu', {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ ...newDish, isAvailable: true, isFeatured: false }),
    });
    const data = await res.json();
    if (!res.ok) {
      setActionNotice(data.error || 'Unable to add menu item.');
      return;
    }
    setActionNotice(`Added ${data.item.name} to menu.`);
    setNewDish({
      name: '',
      category: 'Mains',
      service: 'Dinner',
      price: 34,
      description: '',
      ingredients: '',
      dietaryInfo: '',
      isVegetarian: false,
      modelType: 'plate',
    });
    await loadDashboardData();
    onDataChanged();
  };

  const createGalleryItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/gallery', {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(newGallery),
    });
    if (res.ok) {
      setActionNotice(`Added "${newGallery.title}" to gallery.`);
      setNewGallery({ ...newGallery, title: '', caption: '' });
      await loadDashboardData();
      onDataChanged();
    } else {
      const err = await res.json();
      setActionNotice(err.error || 'Failed to add gallery study.');
    }
  };

  const deleteGalleryItem = async (id: number) => {
    const res = await fetch(`/api/admin/gallery/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    if (res.ok) {
      setActionNotice('Gallery item deleted.');
      await loadDashboardData();
      onDataChanged();
    }
  };

  const updateEnquiryStatus = async (id: number, status: string) => {
    const res = await fetch(`/api/admin/enquiries/${id}`, {
      method: 'PATCH',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ status }),
    });
    if (res.ok) loadDashboardData();
  };

  const updateReviewStatus = async (id: number, status: string) => {
    const res = await fetch(`/api/admin/reviews/${id}`, {
      method: 'PATCH',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      await loadDashboardData();
      onDataChanged();
    }
  };

  const saveRestaurantSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restaurantInfo) return;
    const res = await fetch('/api/admin/restaurant', {
      method: 'PATCH',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        tagline: restaurantInfo.tagline,
        phone: restaurantInfo.phone,
        ordersEmail: restaurantInfo.ordersEmail,
        eventsEmail: restaurantInfo.eventsEmail,
        hoursSummary: restaurantInfo.hoursSummary,
        announcement: restaurantInfo.announcement,
      }),
    });
    if (res.ok) {
      setActionNotice('Restaurant details saved.');
      onDataChanged();
    }
  };

  if (authStatus.loading) {
    return (
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-16">
        <div className="h-64 rounded-xl bg-[#151519] border border-[#C9A25D]/15" />
      </div>
    );
  }

  // Unauthenticated gate (Atomic initial admin setup OR login)
  if (!token) {
    const isInitialSetup = !authStatus.initialized && !authStatus.requiresEnvPasscode;

    return (
      <div className="max-w-md mx-auto px-5 py-16 sm:py-24">
        <div className="bg-[#151519] border border-[#C9A25D]/25 rounded-xl p-7">
          <div className="flex items-center gap-2.5 text-[#E0BE7D]">
            <ShieldCheck className="w-5 h-5" />
            <span className="text-xs font-semibold uppercase tracking-wider">
              {isInitialSetup ? 'Initial Admin Setup' : 'Hospitality Operations'}
            </span>
          </div>

          <h1 className="mt-3 font-display text-3xl font-semibold text-[#F4EFE6]">
            {isInitialSetup ? 'Create Administrator Passcode' : 'Crown Shy Admin Sign In'}
          </h1>
          <p className="mt-2 text-xs text-[#B3ACA0] leading-relaxed">
            {isInitialSetup
              ? 'No administrator passcode is configured yet. Set a strong passcode (minimum 8 characters) to lock this operations console.'
              : 'Enter the administrator passcode to manage reservations, seasonal menus, gallery items, and guest moderation.'}
          </p>

          <form onSubmit={handleAuthSubmit} className="mt-6 space-y-4">
            <label className="block">
              <span className="block text-xs text-[#D5CFC4] mb-1.5">
                {isInitialSetup ? 'New Admin Passcode' : 'Administrator Passcode'}
              </span>
              <input
                type="password"
                required
                minLength={8}
                autoComplete={isInitialSetup ? 'new-password' : 'current-password'}
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full px-3.5 py-2.5 text-sm rounded bg-[#0D0D0F] border border-[#C9A25D]/25 text-[#F4EFE6] focus:outline-none focus:border-[#C9A25D]"
              />
            </label>

            {authError && (
              <p className="text-xs text-red-300" role="alert">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full py-2.5 px-4 bg-[#C9A25D] text-[#0D0D0F] text-xs font-semibold rounded hover:bg-[#E0BE7D] disabled:opacity-50 cursor-pointer"
            >
              {authSubmitting
                ? 'Verifying...'
                : isInitialSetup
                ? 'Initialize Admin Access'
                : 'Sign In to Console'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-10 sm:py-14">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#C9A25D]/15 pb-6">
        <div>
          <p className="text-xs tracking-wider text-[#C9A25D] uppercase">70 Pine Operations Console</p>
          <h1 className="mt-1 font-display text-3xl sm:text-4xl font-semibold text-[#F4EFE6]">
            Crown Shy Management
          </h1>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded border border-[#C9A25D]/30 text-[#F4EFE6] hover:border-[#C9A25D] cursor-pointer self-start sm:self-auto"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>

      {actionNotice && (
        <div
          role="status"
          className="mt-4 flex items-center justify-between px-4 py-2.5 rounded bg-[#1C1C22] border border-[#C9A25D]/30 text-xs text-[#E0BE7D]"
        >
          <span>{actionNotice}</span>
          <button type="button" onClick={() => setActionNotice('')} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="mt-6 flex flex-wrap gap-2" role="tablist">
        {(
          [
            ['overview', 'Overview'],
            ['reservations', `Reservations (${reservations.length})`],
            ['menu', `Menu (${menuItems.length})`],
            ['gallery', `Gallery (${galleryItems.length})`],
            ['enquiries', `Enquiries (${enquiries.length})`],
            ['reviews', `Reviews (${reviews.length})`],
            ['settings', 'Venue Info'],
          ] as Array<[AdminTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={activeTab === id}
            onClick={() => setActiveTab(id)}
            className={`px-3.5 py-2 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
              activeTab === id
                ? 'bg-[#C9A25D] text-[#0D0D0F] font-semibold'
                : 'bg-[#151519] text-[#B3ACA0] border border-[#C9A25D]/15 hover:text-[#F4EFE6]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="mt-8">
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[
              ['Total Reservations', metrics.totalReservations ?? 0],
              ['Pending Confirmation', metrics.pendingReservations ?? 0],
              ['Confirmed Tables', metrics.confirmedReservations ?? 0],
              ['Menu Offerings', metrics.menuCount ?? 0],
              ['Open Enquiries', metrics.openEnquiries ?? 0],
              ['Pending Review Moderation', metrics.pendingReviews ?? 0],
            ].map(([label, value]) => (
              <div key={String(label)} className="p-6 rounded-xl bg-[#151519] border border-[#C9A25D]/15">
                <p className="text-xs text-[#8D867A]">{label}</p>
                <p className="mt-2 font-mono-tabular text-3xl font-semibold text-[#E0BE7D]">{value}</p>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'reservations' && (
          <div className="space-y-3">
            {reservations.length === 0 ? (
              <p className="text-sm text-[#B3ACA0]">No reservations recorded yet.</p>
            ) : (
              reservations.map((r) => (
                <div
                  key={r.id}
                  className="p-5 rounded-xl bg-[#151519] border border-[#C9A25D]/15 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <p className="font-mono-tabular text-xs text-[#E0BE7D]">
                      {r.confirmationCode} · {r.date} at {r.timeSlot} · {r.guests} Guests ·{' '}
                      <span className="uppercase">{r.status}</span>
                    </p>
                    <p className="text-base font-medium text-[#F4EFE6]">{r.guestName}</p>
                    <p className="text-xs text-[#B3ACA0]">
                      {r.guestEmail} · {r.guestPhone} · {r.seatingArea}
                    </p>
                    {r.specialRequests && (
                      <p className="text-xs text-[#D5CFC4]">Note: {r.specialRequests}</p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {(['confirmed', 'seated', 'rejected', 'cancelled'] as const).map((status) => (
                      <button
                        key={status}
                        type="button"
                        onClick={() => r.id && updateReservationStatus(r.id, status)}
                        className={`px-3 py-1.5 text-xs rounded border capitalize cursor-pointer ${
                          r.status === status
                            ? 'bg-[#C9A25D] text-[#0D0D0F] border-[#C9A25D] font-semibold'
                            : 'border-[#C9A25D]/25 text-[#D5CFC4] hover:border-[#C9A25D]'
                        }`}
                      >
                        {status}
                      </button>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'menu' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <form
              onSubmit={createDish}
              className="lg:col-span-4 p-6 rounded-xl bg-[#151519] border border-[#C9A25D]/20 space-y-3"
            >
              <h2 className="font-display text-2xl font-semibold text-[#F4EFE6]">Add Dish or Cocktail</h2>
              <input
                type="text"
                required
                placeholder="Dish name"
                value={newDish.name}
                onChange={(e) => setNewDish({ ...newDish, name: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded bg-[#0D0D0F] border border-[#C9A25D]/25 text-[#F4EFE6]"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={newDish.category}
                  onChange={(e) =>
                    setNewDish({ ...newDish, category: e.target.value as typeof newDish.category })
                  }
                  className="px-2.5 py-2 text-xs rounded bg-[#0D0D0F] border border-[#C9A25D]/25 text-[#F4EFE6]"
                >
                  <option value="Starters">Starters</option>
                  <option value="Mains">Mains</option>
                  <option value="Desserts">Desserts</option>
                  <option value="Cocktails">Cocktails</option>
                </select>
                <input
                  type="number"
                  min={0}
                  step="1"
                  required
                  value={newDish.price}
                  onChange={(e) => setNewDish({ ...newDish, price: Number(e.target.value) })}
                  className="px-2.5 py-2 text-xs font-mono-tabular rounded bg-[#0D0D0F] border border-[#C9A25D]/25 text-[#F4EFE6]"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={newDish.service}
                  onChange={(e) =>
                    setNewDish({ ...newDish, service: e.target.value as typeof newDish.service })
                  }
                  className="px-2.5 py-2 text-xs rounded bg-[#0D0D0F] border border-[#C9A25D]/25 text-[#F4EFE6]"
                >
                  <option value="Dinner">Dinner</option>
                  <option value="Lunch">Lunch</option>
                  <option value="Lunch & Dinner">Lunch & Dinner</option>
                  <option value="Bar & Dining">Bar & Dining</option>
                </select>
                <select
                  value={newDish.modelType}
                  onChange={(e) =>
                    setNewDish({ ...newDish, modelType: e.target.value as typeof newDish.modelType })
                  }
                  className="px-2.5 py-2 text-xs rounded bg-[#0D0D0F] border border-[#C9A25D]/25 text-[#F4EFE6]"
                >
                  <option value="plate">3D: Plated Course</option>
                  <option value="cocktail">3D: Cocktail</option>
                  <option value="bread">3D: Bread</option>
                  <option value="fritters">3D: Fritters</option>
                  <option value="chicken">3D: Roasted Chicken</option>
                  <option value="shortrib">3D: Short Rib</option>
                  <option value="dessert">3D: Dessert</option>
                </select>
              </div>
              <textarea
                required
                rows={3}
                placeholder="Verified dish description..."
                value={newDish.description}
                onChange={(e) => setNewDish({ ...newDish, description: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded bg-[#0D0D0F] border border-[#C9A25D]/25 text-[#F4EFE6]"
              />
              <input
                type="text"
                placeholder="Key ingredients"
                value={newDish.ingredients}
                onChange={(e) => setNewDish({ ...newDish, ingredients: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded bg-[#0D0D0F] border border-[#C9A25D]/25 text-[#F4EFE6]"
              />
              <label className="flex items-center gap-2 text-xs text-[#D5CFC4]">
                <input
                  type="checkbox"
                  checked={newDish.isVegetarian}
                  onChange={(e) => setNewDish({ ...newDish, isVegetarian: e.target.checked })}
                />
                Vegetarian Dish
              </label>
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 bg-[#C9A25D] text-[#0D0D0F] text-xs font-semibold rounded hover:bg-[#E0BE7D] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add Menu Item</span>
              </button>
            </form>

            <div className="lg:col-span-8 space-y-3">
              {menuItems.map((item) => (
                <div
                  key={item.id}
                  className="p-4 rounded-xl bg-[#151519] border border-[#C9A25D]/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-xs text-[#8D867A]">
                      {item.category} · {item.service} · <span className="font-mono-tabular text-[#E0BE7D]">{item.priceLabel}</span>
                    </p>
                    <p className="font-display text-xl text-[#F4EFE6]">{item.name}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleDishAvailability(item)}
                      className={`px-3 py-1.5 text-xs rounded border cursor-pointer ${
                        item.isAvailable
                          ? 'border-[#C9A25D]/40 text-[#E0BE7D]'
                          : 'border-amber-500/40 text-amber-300'
                      }`}
                    >
                      {item.isAvailable ? 'Available' : 'Paused'}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteDish(item.id, item.name)}
                      aria-label={`Delete ${item.name}`}
                      className="p-2 rounded border border-red-500/30 text-red-300 hover:bg-red-950/40 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'gallery' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <form
              onSubmit={createGalleryItem}
              className="lg:col-span-4 p-6 rounded-xl bg-[#151519] border border-[#C9A25D]/20 space-y-3"
            >
              <h2 className="font-display text-2xl font-semibold text-[#F4EFE6]">Add Gallery Study</h2>
              <input
                type="text"
                required
                placeholder="Title"
                value={newGallery.title}
                onChange={(e) => setNewGallery({ ...newGallery, title: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded bg-[#0D0D0F] border border-[#C9A25D]/25 text-[#F4EFE6]"
              />
              <select
                value={newGallery.category}
                onChange={(e) =>
                  setNewGallery({ ...newGallery, category: e.target.value as typeof newGallery.category })
                }
                className="w-full px-3 py-2 text-xs rounded bg-[#0D0D0F] border border-[#C9A25D]/25 text-[#F4EFE6]"
              >
                <option value="Architecture">Architecture</option>
                <option value="Dining Room">Dining Room</option>
                <option value="Culinary">Culinary</option>
                <option value="Cocktails">Cocktails</option>
              </select>
              <input
                type="text"
                required
                placeholder="Image path or https:// URL"
                value={newGallery.imageUrl}
                onChange={(e) => setNewGallery({ ...newGallery, imageUrl: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded bg-[#0D0D0F] border border-[#C9A25D]/25 text-[#F4EFE6]"
              />
              <textarea
                required
                rows={3}
                placeholder="Caption"
                value={newGallery.caption}
                onChange={(e) => setNewGallery({ ...newGallery, caption: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded bg-[#0D0D0F] border border-[#C9A25D]/25 text-[#F4EFE6]"
              />
              <button
                type="submit"
                className="w-full py-2.5 bg-[#C9A25D] text-[#0D0D0F] text-xs font-semibold rounded hover:bg-[#E0BE7D] cursor-pointer"
              >
                Add Gallery Item
              </button>
            </form>

            <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {galleryItems.map((g) => (
                <div
                  key={g.id}
                  className="p-4 rounded-xl bg-[#151519] border border-[#C9A25D]/15 flex items-start justify-between gap-3"
                >
                  <div>
                    <p className="text-xs text-[#C9A25D]">{g.category}</p>
                    <p className="font-display text-lg text-[#F4EFE6]">{g.title}</p>
                    <p className="mt-1 text-xs text-[#B3ACA0]">{g.caption}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteGalleryItem(g.id)}
                    aria-label={`Remove ${g.title}`}
                    className="p-2 rounded border border-red-500/30 text-red-300 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'enquiries' && (
          <div className="space-y-3">
            {enquiries.length === 0 ? (
              <p className="text-sm text-[#B3ACA0]">No enquiries received yet.</p>
            ) : (
              enquiries.map((enq) => (
                <div
                  key={enq.id}
                  className="p-5 rounded-xl bg-[#151519] border border-[#C9A25D]/15 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <p className="text-xs text-[#E0BE7D]">
                      {enq.topic} · <span className="uppercase">{enq.status}</span>
                    </p>
                    <p className="font-medium text-[#F4EFE6]">
                      {enq.name} ({enq.email})
                    </p>
                    <p className="mt-1 text-sm text-[#B3ACA0]">{enq.message}</p>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    {(['new', 'reviewed', 'archived'] as const).map((status) => (
                      <button
                        key={status}
                        type="button"
                        onClick={() => updateEnquiryStatus(enq.id, status)}
                        className={`px-3 py-1.5 text-xs rounded border capitalize cursor-pointer ${
                          enq.status === status
                            ? 'bg-[#C9A25D] text-[#0D0D0F] border-[#C9A25D] font-semibold'
                            : 'border-[#C9A25D]/25 text-[#D5CFC4]'
                        }`}
                      >
                        {status}
                      </button>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'reviews' && (
          <div className="space-y-3">
            {reviews.map((rev) => (
              <div
                key={rev.id}
                className="p-5 rounded-xl bg-[#151519] border border-[#C9A25D]/15 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div>
                  <p className="text-xs text-[#E0BE7D]">
                    {rev.authorName} · {rev.source} · {rev.rating}/5 ·{' '}
                    <span className="uppercase">{rev.status}</span>
                  </p>
                  <p className="mt-1 text-sm text-[#F4EFE6] italic">“{rev.quote}”</p>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => updateReviewStatus(rev.id, 'approved')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs rounded border border-[#C9A25D]/40 text-[#E0BE7D] cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => updateReviewStatus(rev.id, 'hidden')}
                    className="px-3 py-1.5 text-xs rounded border border-red-400/30 text-red-300 cursor-pointer"
                  >
                    Hide
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'settings' && restaurantInfo && (
          <form
            onSubmit={saveRestaurantSettings}
            className="max-w-2xl p-6 rounded-xl bg-[#151519] border border-[#C9A25D]/20 space-y-4"
          >
            <h2 className="font-display text-2xl font-semibold text-[#F4EFE6]">Venue Metadata</h2>
            <label className="block">
              <span className="block text-xs text-[#D5CFC4] mb-1">Tagline</span>
              <input
                type="text"
                value={restaurantInfo.tagline}
                onChange={(e) => setRestaurantInfo({ ...restaurantInfo, tagline: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded bg-[#0D0D0F] border border-[#C9A25D]/25 text-[#F4EFE6]"
              />
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block">
                <span className="block text-xs text-[#D5CFC4] mb-1">Phone</span>
                <input
                  type="text"
                  value={restaurantInfo.phone}
                  onChange={(e) => setRestaurantInfo({ ...restaurantInfo, phone: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono-tabular rounded bg-[#0D0D0F] border border-[#C9A25D]/25 text-[#F4EFE6]"
                />
              </label>
              <label className="block">
                <span className="block text-xs text-[#D5CFC4] mb-1">Events Email</span>
                <input
                  type="email"
                  value={restaurantInfo.eventsEmail}
                  onChange={(e) =>
                    setRestaurantInfo({ ...restaurantInfo, eventsEmail: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm rounded bg-[#0D0D0F] border border-[#C9A25D]/25 text-[#F4EFE6]"
                />
              </label>
            </div>
            <label className="block">
              <span className="block text-xs text-[#D5CFC4] mb-1">Service Announcement (Optional)</span>
              <input
                type="text"
                value={restaurantInfo.announcement}
                onChange={(e) =>
                  setRestaurantInfo({ ...restaurantInfo, announcement: e.target.value })
                }
                placeholder="Holiday hours or seasonal menu release note"
                className="w-full px-3 py-2 text-sm rounded bg-[#0D0D0F] border border-[#C9A25D]/25 text-[#F4EFE6]"
              />
            </label>
            <button
              type="submit"
              className="px-5 py-2.5 bg-[#C9A25D] text-[#0D0D0F] text-xs font-semibold rounded hover:bg-[#E0BE7D] cursor-pointer"
            >
              Save Venue Settings
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

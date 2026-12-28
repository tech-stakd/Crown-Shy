import React, { useEffect, useState } from 'react';
import { Calendar, CheckCircle2, Clock, Search, Users, AlertCircle } from 'lucide-react';
import type { ReservationItem } from '../types/api';
import { formatTime12h, type ReservationSlot } from '../lib/rules';

interface ReservationsPageProps {
  onNavigate: (path: string) => void;
}

function getDefaultBookingDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
}

function getMaxBookingDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 90);
  return d.toISOString().slice(0, 10);
}

export const ReservationsPage: React.FC<ReservationsPageProps> = ({ onNavigate }) => {
  const [date, setDate] = useState<string>(getDefaultBookingDate);
  const [slots, setSlots] = useState<ReservationSlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState<boolean>(true);
  const [timeSlot, setTimeSlot] = useState<string>('');
  const [guests, setGuests] = useState<number>(2);
  const [seatingArea, setSeatingArea] = useState<'Main Dining Room' | 'Bar Counter' | 'Window Banquette'>('Main Dining Room');
  const [guestName, setGuestName] = useState<string>('');
  const [guestEmail, setGuestEmail] = useState<string>('');
  const [guestPhone, setGuestPhone] = useState<string>('');
  const [specialRequests, setSpecialRequests] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string>('');
  const [confirmed, setConfirmed] = useState<ReservationItem | null>(null);

  // Lookup state
  const [lookupCode, setLookupCode] = useState<string>('');
  const [lookupEmail, setLookupEmail] = useState<string>('');
  const [lookupLoading, setLookupLoading] = useState<boolean>(false);
  const [lookupError, setLookupError] = useState<string>('');
  const [lookupResult, setLookupResult] = useState<ReservationItem | null>(null);

  useEffect(() => {
    let active = true;
    setLoadingSlots(true);
    fetch(`/api/reservations/availability?date=${encodeURIComponent(date)}`)
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        const nextSlots: ReservationSlot[] = data.slots || [];
        setSlots(nextSlots);
        const firstAvailable = nextSlots.find((s) => s.availableTables > 0);
        setTimeSlot((prev) =>
          nextSlots.some((s) => s.time === prev && s.availableTables > 0)
            ? prev
            : firstAvailable?.time || ''
        );
      })
      .catch(() => {
        if (active) setSlots([]);
      })
      .finally(() => {
        if (active) setLoadingSlots(false);
      });
    return () => {
      active = false;
    };
  }, [date]);

  const lunchSlots = slots.filter((s) => s.service === 'Lunch');
  const dinnerSlots = slots.filter((s) => s.service === 'Dinner');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');

    if (!timeSlot) {
      setSubmitError('Please select an available seating time.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/reservations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date,
          timeSlot,
          guests,
          guestName,
          guestEmail,
          guestPhone,
          seatingArea,
          specialRequests,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSubmitError(data.error || 'Could not submit your reservation.');
        return;
      }
      setConfirmed(data.reservation);
      // Refresh slot counts immediately
      const availRes = await fetch(`/api/reservations/availability?date=${encodeURIComponent(date)}`);
      if (availRes.ok) {
        const availData = await availRes.json();
        setSlots(availData.slots || []);
      }
    } catch {
      setSubmitError('Network error submitting reservation. Please call (212) 517-1932.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError('');
    setLookupResult(null);
    setLookupLoading(true);
    try {
      const params = new URLSearchParams({
        code: lookupCode.trim(),
        email: lookupEmail.trim(),
      });
      const res = await fetch(`/api/reservations/lookup?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        setLookupError(data.error || 'No matching reservation found.');
        return;
      }
      setLookupResult(data.reservation);
    } catch {
      setLookupError('Unable to check reservation status right now.');
    } finally {
      setLookupLoading(false);
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-12 sm:py-16">
      <div className="border-b border-[#C9A25D]/15 pb-8">
        <p className="text-xs tracking-wider text-[#C9A25D] uppercase">70 Pine Street · Dining Room & Bar</p>
        <h1 className="mt-2 font-display text-4xl sm:text-5xl font-semibold text-[#F4EFE6]">
          Table Reservations
        </h1>
        <p className="mt-2 text-sm text-[#B3ACA0] max-w-2xl">
          Book lunch (Monday–Friday, 11:30 AM – 2:00 PM) or dinner (Sunday–Wednesday 5:00 – 9:30 PM; Thursday–Saturday 5:00 – 10:00 PM). Parties larger than 8 guests are coordinated through Pearl & Cedar private dining.
        </p>
      </div>

      <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Left: Booking Form or Confirmed Receipt */}
        <div className="lg:col-span-7 bg-[#151519] border border-[#C9A25D]/20 rounded-xl p-6 sm:p-8">
          {confirmed ? (
            <div data-testid="reservation-confirmation">
              <div className="flex items-center gap-3 text-[#E0BE7D]">
                <CheckCircle2 className="w-6 h-6 shrink-0" />
                <p className="text-xs font-semibold uppercase tracking-wider">Reservation Request Logged</p>
              </div>
              <h2 className="mt-3 font-display text-3xl sm:text-4xl font-semibold text-[#F4EFE6]">
                We look forward to welcoming you, {confirmed.guestName}.
              </h2>
              <p className="mt-2 text-sm text-[#B3ACA0]">
                Save your confirmation code below to check your booking status at any time.
              </p>

              <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4 p-5 rounded-lg bg-[#0D0D0F] border border-[#C9A25D]/25">
                <div>
                  <p className="text-xs text-[#8D867A]">Confirmation Code</p>
                  <p className="mt-1 font-mono-tabular text-xl font-semibold text-[#E0BE7D]" data-testid="confirmation-code">
                    {confirmed.confirmationCode}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#8D867A]">Status</p>
                  <p className="mt-1 text-sm font-medium text-[#F4EFE6] capitalize">{confirmed.status}</p>
                </div>
                <div>
                  <p className="text-xs text-[#8D867A]">Date & Time</p>
                  <p className="mt-1 text-sm font-mono-tabular text-[#F4EFE6]">
                    {confirmed.date} · {formatTime12h(confirmed.timeSlot)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#8D867A]">Party & Seating</p>
                  <p className="mt-1 text-sm text-[#F4EFE6]">
                    {confirmed.guests} {confirmed.guests === 1 ? 'Guest' : 'Guests'} · {confirmed.seatingArea}
                  </p>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setLookupCode(confirmed.confirmationCode);
                    setLookupEmail(guestEmail);
                    setConfirmed(null);
                  }}
                  className="px-5 py-2.5 bg-[#C9A25D] text-[#0D0D0F] text-xs font-semibold rounded hover:bg-[#E0BE7D] cursor-pointer"
                >
                  Book Another Table
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/menu')}
                  className="px-5 py-2.5 border border-[#C9A25D]/35 text-[#F4EFE6] text-xs font-medium rounded hover:border-[#C9A25D] cursor-pointer"
                >
                  Explore Menu
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <label className="block">
                  <span className="flex items-center gap-1.5 text-xs font-medium text-[#D5CFC4] mb-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#C9A25D]" />
                    Date
                  </span>
                  <input
                    type="date"
                    required
                    min={new Date().toISOString().slice(0, 10)}
                    max={getMaxBookingDate()}
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm rounded bg-[#0D0D0F] border border-[#C9A25D]/25 text-[#F4EFE6] focus:outline-none focus:border-[#C9A25D]"
                  />
                </label>

                <label className="block">
                  <span className="flex items-center gap-1.5 text-xs font-medium text-[#D5CFC4] mb-1.5">
                    <Users className="w-3.5 h-3.5 text-[#C9A25D]" />
                    Party Size
                  </span>
                  <select
                    value={guests}
                    onChange={(e) => setGuests(Number(e.target.value))}
                    className="w-full px-3 py-2.5 text-sm rounded bg-[#0D0D0F] border border-[#C9A25D]/25 text-[#F4EFE6] focus:outline-none focus:border-[#C9A25D]"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                      <option key={n} value={n}>
                        {n} {n === 1 ? 'Guest' : 'Guests'}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="flex items-center gap-1.5 text-xs font-medium text-[#D5CFC4] mb-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#C9A25D]" />
                    Seating Area
                  </span>
                  <select
                    value={seatingArea}
                    onChange={(e) =>
                      setSeatingArea(
                        e.target.value as 'Main Dining Room' | 'Bar Counter' | 'Window Banquette'
                      )
                    }
                    className="w-full px-3 py-2.5 text-sm rounded bg-[#0D0D0F] border border-[#C9A25D]/25 text-[#F4EFE6] focus:outline-none focus:border-[#C9A25D]"
                  >
                    <option value="Main Dining Room">Main Dining Room</option>
                    <option value="Window Banquette">Window Banquette</option>
                    <option value="Bar Counter">Granite Bar Counter</option>
                  </select>
                </label>
              </div>

              {/* Dynamic Service Slots */}
              <div>
                <p className="text-xs font-medium text-[#D5CFC4] mb-2">Select Seating Time</p>
                {loadingSlots ? (
                  <p className="text-xs text-[#8D867A]">Checking dining room availability...</p>
                ) : (
                  <div className="space-y-4">
                    {lunchSlots.length > 0 && (
                      <div>
                        <p className="text-[11px] uppercase tracking-wider text-[#8D867A] mb-2">
                          Lunch Service (11:30 AM – 2:00 PM)
                        </p>
                        <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                          {lunchSlots.map((slot) => {
                            const disabled = slot.availableTables <= 0;
                            const selected = timeSlot === slot.time;
                            return (
                              <button
                                key={slot.time}
                                type="button"
                                disabled={disabled}
                                onClick={() => setTimeSlot(slot.time)}
                                className={`py-2 px-2 text-xs font-mono-tabular rounded border transition-colors ${
                                  disabled
                                    ? 'bg-[#0D0D0F]/50 border-[#C9A25D]/10 text-[#8D867A]/40 cursor-not-allowed'
                                    : selected
                                    ? 'bg-[#C9A25D] border-[#C9A25D] text-[#0D0D0F] font-semibold cursor-pointer'
                                    : 'bg-[#0D0D0F] border-[#C9A25D]/25 text-[#F4EFE6] hover:border-[#C9A25D] cursor-pointer'
                                }`}
                              >
                                {formatTime12h(slot.time)}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-[#8D867A] mb-2">
                        Dinner Service
                      </p>
                      <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                        {dinnerSlots.map((slot) => {
                          const disabled = slot.availableTables <= 0;
                          const selected = timeSlot === slot.time;
                          return (
                            <button
                              key={slot.time}
                              type="button"
                              disabled={disabled}
                              onClick={() => setTimeSlot(slot.time)}
                              className={`py-2 px-2 text-xs font-mono-tabular rounded border transition-colors ${
                                disabled
                                  ? 'bg-[#0D0D0F]/50 border-[#C9A25D]/10 text-[#8D867A]/40 cursor-not-allowed'
                                  : selected
                                  ? 'bg-[#C9A25D] border-[#C9A25D] text-[#0D0D0F] font-semibold cursor-pointer'
                                  : 'bg-[#0D0D0F] border-[#C9A25D]/25 text-[#F4EFE6] hover:border-[#C9A25D] cursor-pointer'
                              }`}
                            >
                              {formatTime12h(slot.time)}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#C9A25D]/15">
                <label className="block sm:col-span-2">
                  <span className="block text-xs font-medium text-[#D5CFC4] mb-1.5">Full Name</span>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={100}
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    placeholder="Alex Morgan"
                    className="w-full px-3.5 py-2.5 text-sm rounded bg-[#0D0D0F] border border-[#C9A25D]/25 text-[#F4EFE6] placeholder:text-[#8D867A] focus:outline-none focus:border-[#C9A25D]"
                  />
                </label>

                <label className="block">
                  <span className="block text-xs font-medium text-[#D5CFC4] mb-1.5">Email Address</span>
                  <input
                    type="email"
                    required
                    value={guestEmail}
                    onChange={(e) => setGuestEmail(e.target.value)}
                    placeholder="guest@example.com"
                    className="w-full px-3.5 py-2.5 text-sm rounded bg-[#0D0D0F] border border-[#C9A25D]/25 text-[#F4EFE6] placeholder:text-[#8D867A] focus:outline-none focus:border-[#C9A25D]"
                  />
                </label>

                <label className="block">
                  <span className="block text-xs font-medium text-[#D5CFC4] mb-1.5">Phone Number</span>
                  <input
                    type="tel"
                    required
                    value={guestPhone}
                    onChange={(e) => setGuestPhone(e.target.value)}
                    placeholder="(212) 555-0194"
                    className="w-full px-3.5 py-2.5 text-sm rounded bg-[#0D0D0F] border border-[#C9A25D]/25 text-[#F4EFE6] placeholder:text-[#8D867A] focus:outline-none focus:border-[#C9A25D]"
                  />
                </label>

                <label className="block sm:col-span-2">
                  <span className="block text-xs font-medium text-[#D5CFC4] mb-1.5">
                    Dietary Notes or Occasion (Optional)
                  </span>
                  <textarea
                    rows={3}
                    maxLength={400}
                    value={specialRequests}
                    onChange={(e) => setSpecialRequests(e.target.value)}
                    placeholder="Allergies, celebrations, or seating preferences..."
                    className="w-full px-3.5 py-2.5 text-sm rounded bg-[#0D0D0F] border border-[#C9A25D]/25 text-[#F4EFE6] placeholder:text-[#8D867A] focus:outline-none focus:border-[#C9A25D]"
                  />
                </label>
              </div>

              {submitError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 p-3.5 rounded bg-red-950/50 border border-red-400/40 text-xs text-red-200"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{submitError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || !timeSlot}
                className="w-full py-3 px-6 bg-[#C9A25D] text-[#0D0D0F] text-sm font-semibold rounded hover:bg-[#E0BE7D] disabled:opacity-50 transition-colors cursor-pointer"
              >
                {submitting ? 'Confirming Request...' : 'Request Table Reservation'}
              </button>
            </form>
          )}
        </div>

        {/* Right: Lookup & Private Dining */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-[#151519] border border-[#C9A25D]/20 rounded-xl p-6 sm:p-7">
            <h2 className="font-display text-2xl font-semibold text-[#F4EFE6]">
              Check Existing Reservation
            </h2>
            <p className="mt-1 text-xs text-[#B3ACA0]">
              Enter both your confirmation code and booking email to verify table status.
            </p>

            <form onSubmit={handleLookup} className="mt-5 space-y-3">
              <label className="block">
                <span className="block text-xs text-[#D5CFC4] mb-1">Confirmation Code</span>
                <input
                  type="text"
                  required
                  value={lookupCode}
                  onChange={(e) => setLookupCode(e.target.value)}
                  placeholder="CS-4F8A12"
                  className="w-full px-3 py-2 text-sm font-mono-tabular rounded bg-[#0D0D0F] border border-[#C9A25D]/25 text-[#F4EFE6] focus:outline-none focus:border-[#C9A25D]"
                />
              </label>

              <label className="block">
                <span className="block text-xs text-[#D5CFC4] mb-1">Guest Email</span>
                <input
                  type="email"
                  required
                  value={lookupEmail}
                  onChange={(e) => setLookupEmail(e.target.value)}
                  placeholder="guest@example.com"
                  className="w-full px-3 py-2 text-sm rounded bg-[#0D0D0F] border border-[#C9A25D]/25 text-[#F4EFE6] focus:outline-none focus:border-[#C9A25D]"
                />
              </label>

              <button
                type="submit"
                disabled={lookupLoading}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 border border-[#C9A25D]/40 text-[#E0BE7D] text-xs font-semibold rounded hover:bg-[#C9A25D] hover:text-[#0D0D0F] transition-colors cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" />
                <span>{lookupLoading ? 'Checking...' : 'Look Up Reservation'}</span>
              </button>
            </form>

            {lookupError && (
              <p className="mt-3 text-xs text-red-300" role="alert">
                {lookupError}
              </p>
            )}

            {lookupResult && (
              <div className="mt-4 p-4 rounded bg-[#0D0D0F] border border-[#C9A25D]/25 text-xs space-y-1.5">
                <p className="font-mono-tabular text-[#E0BE7D] font-semibold">
                  {lookupResult.confirmationCode} · <span className="capitalize">{lookupResult.status}</span>
                </p>
                <p className="text-[#F4EFE6]">{lookupResult.guestName}</p>
                <p className="text-[#B3ACA0] font-mono-tabular">
                  {lookupResult.date} at {formatTime12h(lookupResult.timeSlot)} · {lookupResult.guests} guests
                </p>
                <p className="text-[#B3ACA0]">{lookupResult.seatingArea}</p>
              </div>
            )}
          </div>

          <div className="bg-[#151519] border border-[#C9A25D]/15 rounded-xl p-6 sm:p-7">
            <h3 className="font-display text-2xl font-semibold text-[#F4EFE6]">
              Private Dining · Pearl & Cedar
            </h3>
            <p className="mt-2 text-sm text-[#B3ACA0] leading-relaxed">
              For parties of 9 or more, full dining room buyouts, or private celebrations in our Pearl and Cedar rooms, reach our events team directly.
            </p>
            <div className="mt-4 space-y-1 text-xs text-[#D5CFC4]">
              <p>Events: events@crownshy.nyc</p>
              <p className="font-mono-tabular">Telephone: (212) 517-1932</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/contact')}
              className="mt-5 px-4 py-2 border border-[#C9A25D]/35 text-xs font-medium text-[#E0BE7D] rounded hover:border-[#C9A25D] cursor-pointer"
            >
              Send Private Dining Enquiry
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

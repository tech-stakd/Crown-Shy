import React, { useState } from 'react';
import { CheckCircle2, Clock, ExternalLink, Mail, MapPin, Phone, Star } from 'lucide-react';
import type { RestaurantInfo } from '../types/api';
import { LocationMap } from '../components/LocationMap';

interface ContactPageProps {
  restaurant: RestaurantInfo | null;
  quotaExceeded: boolean;
  onReviewSubmitted: () => void;
}

export const ContactPage: React.FC<ContactPageProps> = ({
  restaurant,
  quotaExceeded,
  onReviewSubmitted,
}) => {
  // Contact enquiry form state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [topic, setTopic] = useState<
    'General Inquiry' | 'Private Dining (Pearl / Cedar)' | 'Dietary & Allergens' | 'Press & Events'
  >('General Inquiry');
  const [message, setMessage] = useState('');
  const [enquirySending, setEnquirySending] = useState(false);
  const [enquiryError, setEnquiryError] = useState('');
  const [enquirySuccess, setEnquirySuccess] = useState('');

  // Guest review submission state
  const [revName, setRevName] = useState('');
  const [revVisitType, setRevVisitType] = useState<
    'Dinner' | 'Lunch' | 'Bar & Cocktails' | 'Private Dining'
  >('Dinner');
  const [revRating, setRevRating] = useState(5);
  const [revQuote, setRevQuote] = useState('');
  const [revSending, setRevSending] = useState(false);
  const [revError, setRevError] = useState('');
  const [revSuccess, setRevSuccess] = useState('');

  const handleEnquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnquiryError('');
    setEnquirySuccess('');
    setEnquirySending(true);
    try {
      const res = await fetch('/api/enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, phone, topic, message }),
      });
      const data = await res.json();
      if (!res.ok) {
        setEnquiryError(data.error || 'Could not submit enquiry.');
        return;
      }
      setEnquirySuccess(data.message || 'Enquiry received.');
      setName('');
      setEmail('');
      setPhone('');
      setMessage('');
    } catch {
      setEnquiryError('Network error while sending enquiry.');
    } finally {
      setEnquirySending(false);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRevError('');
    setRevSuccess('');
    setRevSending(true);
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          authorName: revName,
          visitType: revVisitType,
          rating: revRating,
          quote: revQuote,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRevError(data.error || 'Unable to submit feedback.');
        return;
      }
      setRevSuccess(data.message || 'Feedback queued for moderation.');
      setRevName('');
      setRevQuote('');
      onReviewSubmitted();
    } catch {
      setRevError('Network error while submitting feedback.');
    } finally {
      setRevSending(false);
    }
  };

  const address = restaurant?.address || '70 Pine St, New York, NY 10005, United States';
  const mapsUrl = restaurant?.mapsUrl || 'https://maps.app.goo.gl/ovJ6mrczHQTEwJT7A';
  const phoneDisplay = restaurant?.phone || '(212) 517-1932';

  return (
    <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-12 sm:py-16">
      <div className="border-b border-[#C9A25D]/15 pb-8">
        <p className="text-xs tracking-wider text-[#C9A25D] uppercase">Financial District · Lower Manhattan</p>
        <h1 className="mt-2 font-display text-4xl sm:text-5xl font-semibold text-[#F4EFE6]">
          Location, Hours & Enquiries
        </h1>
        <p className="mt-2 text-sm text-[#B3ACA0] max-w-2xl">
          Situated on the ground floor of 70 Pine Street, two blocks east of Wall Street and steps from the 2, 3, 4, 5, J, Z, and R subway lines.
        </p>
      </div>

      {/* Interactive Google Map + Verified Address Card */}
      <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7">
          <LocationMap
            address={address}
            latitude={restaurant?.latitude || 40.7064}
            longitude={restaurant?.longitude || -74.0076}
            mapsUrl={mapsUrl}
            phone={phoneDisplay}
            quotaExceeded={quotaExceeded}
          />
        </div>

        <div className="lg:col-span-5 bg-[#151519] border border-[#C9A25D]/20 rounded-xl p-7 flex flex-col justify-between">
          <div className="space-y-6">
            <div>
              <h2 className="font-display text-3xl font-semibold text-[#F4EFE6]">Crown Shy</h2>
              <p className="mt-1 text-sm text-[#B3ACA0]">{address}</p>
            </div>

            <div className="space-y-4 text-sm text-[#D5CFC4]">
              <div className="flex items-start gap-3">
                <Clock className="w-4 h-4 text-[#C9A25D] mt-1 shrink-0" />
                <div>
                  <p className="font-medium text-[#F4EFE6]">Opening Hours</p>
                  <p className="text-[#B3ACA0] mt-0.5">Lunch: Monday – Friday, 11:30 AM – 2:00 PM</p>
                  <p className="text-[#B3ACA0]">Dinner: Sunday – Wednesday, 5:00 PM – 9:30 PM</p>
                  <p className="text-[#B3ACA0]">Dinner: Thursday – Saturday, 5:00 PM – 10:00 PM</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Phone className="w-4 h-4 text-[#C9A25D] mt-1 shrink-0" />
                <div>
                  <p className="font-medium text-[#F4EFE6]">Telephone</p>
                  <a href={`tel:${phoneDisplay.replace(/[^0-9+]/g, '')}`} className="text-[#B3ACA0] hover:text-[#E0BE7D] font-mono-tabular">
                    {phoneDisplay}
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Mail className="w-4 h-4 text-[#C9A25D] mt-1 shrink-0" />
                <div>
                  <p className="font-medium text-[#F4EFE6]">Hospitality & Private Events</p>
                  <p className="text-[#B3ACA0]">Events & Private Dining: {restaurant?.eventsEmail || 'events@crownshy.nyc'}</p>
                  <p className="text-[#B3ACA0]">Orders & General: {restaurant?.ordersEmail || 'orders@crownshy.nyc'}</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-[#C9A25D] mt-1 shrink-0" />
                <div>
                  <p className="font-medium text-[#F4EFE6]">Entrance</p>
                  <p className="text-[#B3ACA0]">Ground floor off Pine Street & Cedar Street inside 70 Pine.</p>
                </div>
              </div>
            </div>
          </div>

          <a
            href={mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-7 inline-flex items-center justify-center gap-2 w-full py-3 px-4 bg-[#C9A25D] text-[#0D0D0F] text-xs font-semibold rounded hover:bg-[#E0BE7D] transition-colors"
          >
            <span>Get Directions on Google Maps</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Contact Form & Guest Feedback Form */}
      <div className="mt-14 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 bg-[#151519] border border-[#C9A25D]/20 rounded-xl p-6 sm:p-8">
          <h2 className="font-display text-3xl font-semibold text-[#F4EFE6]">
            Hospitality & Private Dining Enquiry
          </h2>
          <p className="mt-1 text-sm text-[#B3ACA0]">
            Questions regarding Pearl or Cedar private rooms, allergen accommodations, or special events.
          </p>

          <form onSubmit={handleEnquirySubmit} className="mt-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block">
                <span className="block text-xs text-[#D5CFC4] mb-1.5">Your Name</span>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded bg-[#0D0D0F] border border-[#C9A25D]/25 text-[#F4EFE6] focus:outline-none focus:border-[#C9A25D]"
                />
              </label>

              <label className="block">
                <span className="block text-xs text-[#D5CFC4] mb-1.5">Email Address</span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded bg-[#0D0D0F] border border-[#C9A25D]/25 text-[#F4EFE6] focus:outline-none focus:border-[#C9A25D]"
                />
              </label>

              <label className="block">
                <span className="block text-xs text-[#D5CFC4] mb-1.5">Phone (Optional)</span>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded bg-[#0D0D0F] border border-[#C9A25D]/25 text-[#F4EFE6] focus:outline-none focus:border-[#C9A25D]"
                />
              </label>

              <label className="block">
                <span className="block text-xs text-[#D5CFC4] mb-1.5">Topic</span>
                <select
                  value={topic}
                  onChange={(e) =>
                    setTopic(
                      e.target.value as
                        | 'General Inquiry'
                        | 'Private Dining (Pearl / Cedar)'
                        | 'Dietary & Allergens'
                        | 'Press & Events'
                    )
                  }
                  className="w-full px-3.5 py-2.5 text-sm rounded bg-[#0D0D0F] border border-[#C9A25D]/25 text-[#F4EFE6] focus:outline-none focus:border-[#C9A25D]"
                >
                  <option value="General Inquiry">General Inquiry</option>
                  <option value="Private Dining (Pearl / Cedar)">Private Dining (Pearl / Cedar)</option>
                  <option value="Dietary & Allergens">Dietary & Allergens</option>
                  <option value="Press & Events">Press & Events</option>
                </select>
              </label>
            </div>

            <label className="block">
              <span className="block text-xs text-[#D5CFC4] mb-1.5">Message</span>
              <textarea
                required
                minLength={10}
                maxLength={1500}
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Share preferred dates, guest count, or questions..."
                className="w-full px-3.5 py-2.5 text-sm rounded bg-[#0D0D0F] border border-[#C9A25D]/25 text-[#F4EFE6] placeholder:text-[#8D867A] focus:outline-none focus:border-[#C9A25D]"
              />
            </label>

            {enquiryError && (
              <p className="text-xs text-red-300" role="alert">
                {enquiryError}
              </p>
            )}
            {enquirySuccess && (
              <p className="inline-flex items-center gap-2 text-xs text-[#E0BE7D]" role="status">
                <CheckCircle2 className="w-4 h-4" />
                {enquirySuccess}
              </p>
            )}

            <button
              type="submit"
              disabled={enquirySending}
              className="px-6 py-3 bg-[#C9A25D] text-[#0D0D0F] text-xs font-semibold rounded hover:bg-[#E0BE7D] disabled:opacity-50 cursor-pointer"
            >
              {enquirySending ? 'Sending...' : 'Send Enquiry'}
            </button>
          </form>
        </div>

        {/* Verified Guest Dining Impression Submission */}
        <div className="lg:col-span-5 bg-[#151519] border border-[#C9A25D]/15 rounded-xl p-6 sm:p-8">
          <h2 className="font-display text-3xl font-semibold text-[#F4EFE6]">
            Share Dining Feedback
          </h2>
          <p className="mt-1 text-sm text-[#B3ACA0]">
            Guest notes are reviewed by our hospitality team prior to publication.
          </p>

          <form onSubmit={handleReviewSubmit} className="mt-6 space-y-4">
            <label className="block">
              <span className="block text-xs text-[#D5CFC4] mb-1.5">Your Name</span>
              <input
                type="text"
                required
                minLength={2}
                value={revName}
                onChange={(e) => setRevName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded bg-[#0D0D0F] border border-[#C9A25D]/25 text-[#F4EFE6] focus:outline-none focus:border-[#C9A25D]"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="block text-xs text-[#D5CFC4] mb-1.5">Visit Type</span>
                <select
                  value={revVisitType}
                  onChange={(e) =>
                    setRevVisitType(
                      e.target.value as 'Dinner' | 'Lunch' | 'Bar & Cocktails' | 'Private Dining'
                    )
                  }
                  className="w-full px-3 py-2.5 text-sm rounded bg-[#0D0D0F] border border-[#C9A25D]/25 text-[#F4EFE6] focus:outline-none focus:border-[#C9A25D]"
                >
                  <option value="Dinner">Dinner</option>
                  <option value="Lunch">Lunch</option>
                  <option value="Bar & Cocktails">Bar & Cocktails</option>
                  <option value="Private Dining">Private Dining</option>
                </select>
              </label>

              <div>
                <span className="block text-xs text-[#D5CFC4] mb-1.5">Rating</span>
                <div className="flex items-center gap-1 h-[42px]">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRevRating(star)}
                      aria-label={`Rate ${star} out of 5`}
                      className="p-1 text-[#C9A25D] cursor-pointer"
                    >
                      <Star
                        className={`w-5 h-5 ${star <= revRating ? 'fill-current' : 'opacity-30'}`}
                      />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <label className="block">
              <span className="block text-xs text-[#D5CFC4] mb-1.5">Your Experience</span>
              <textarea
                required
                minLength={12}
                maxLength={600}
                rows={4}
                value={revQuote}
                onChange={(e) => setRevQuote(e.target.value)}
                placeholder="Tell us about your dishes, cocktails, or evening at 70 Pine..."
                className="w-full px-3.5 py-2.5 text-sm rounded bg-[#0D0D0F] border border-[#C9A25D]/25 text-[#F4EFE6] placeholder:text-[#8D867A] focus:outline-none focus:border-[#C9A25D]"
              />
            </label>

            {revError && (
              <p className="text-xs text-red-300" role="alert">
                {revError}
              </p>
            )}
            {revSuccess && (
              <p className="inline-flex items-center gap-2 text-xs text-[#E0BE7D]" role="status">
                <CheckCircle2 className="w-4 h-4" />
                {revSuccess}
              </p>
            )}

            <button
              type="submit"
              disabled={revSending}
              className="w-full py-2.5 px-4 border border-[#C9A25D]/40 text-[#E0BE7D] text-xs font-semibold rounded hover:bg-[#C9A25D] hover:text-[#0D0D0F] transition-colors cursor-pointer"
            >
              {revSending ? 'Submitting...' : 'Submit Feedback'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

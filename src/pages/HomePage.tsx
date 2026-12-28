import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowRight, MapPin, Star, Clock } from 'lucide-react';
import type { MenuItem, RestaurantInfo, ReviewItem } from '../types/api';
import { DiningRoomHero3D } from '../components/three/DiningRoomHero3D';
import { ResilientImage } from '../components/ResilientImage';

gsap.registerPlugin(ScrollTrigger);

interface HomePageProps {
  restaurant: RestaurantInfo | null;
  featuredItems: MenuItem[];
  reviews: ReviewItem[];
  onNavigate: (path: string) => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  restaurant,
  featuredItems,
  reviews,
  onNavigate,
}) => {
  const heroSectionRef = useRef<HTMLElement | null>(null);
  const storySectionRef = useRef<HTMLElement | null>(null);
  const scrollProgressRef = useRef<number>(0);

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    const ctx = gsap.context(() => {
      if (heroSectionRef.current) {
        ScrollTrigger.create({
          trigger: heroSectionRef.current,
          start: 'top top',
          end: 'bottom top',
          scrub: true,
          onUpdate: (self) => {
            scrollProgressRef.current = self.progress;
          },
        });
      }

      if (storySectionRef.current && featuredItems.length > 0) {
        const targets = storySectionRef.current.querySelectorAll('.cs-reveal');
        if (targets.length > 0) {
          gsap.from(targets, {
            y: 24,
            opacity: 0,
            duration: 0.75,
            stagger: 0.1,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: storySectionRef.current,
              start: 'top 82%',
              once: true,
            },
          });
        }
      }
    });

    return () => ctx.revert();
  }, [featuredItems.length]);

  const handleLink = (e: React.MouseEvent, path: string) => {
    e.preventDefault();
    onNavigate(path);
  };

  const showcaseDishes = featuredItems.slice(0, 4);

  return (
    <div>
      {/* 1. Full-Viewport 3D Art Deco Architectural Hero */}
      <section
        ref={heroSectionRef}
        className="relative w-full h-[calc(100vh-6.25rem)] min-h-[540px] max-h-[820px] overflow-hidden"
      >
        <DiningRoomHero3D
          scrollProgressRef={scrollProgressRef}
          fallbackImage="/src/assets/images/crown_shy_dining_room_1796306543561.jpg"
        />

        <div className="pointer-events-none absolute inset-0 z-10 max-w-[1280px] mx-auto px-5 sm:px-8 flex flex-col justify-center">
          <div className="pointer-events-auto max-w-2xl pb-14 sm:pb-10">
            <p className="text-xs font-medium tracking-widest text-[#E0BE7D] uppercase mb-3">
              70 Pine Street · Financial District, New York
            </p>
            <h1 className="font-display text-5xl sm:text-6xl lg:text-[4.5rem] leading-[1.02] font-semibold text-[#F4EFE6] text-balance">
              Fine dining precision, neighborhood warmth.
            </h1>
            <p className="mt-5 text-base sm:text-lg text-[#D5CFC4] max-w-xl leading-relaxed">
              Inside Lower Manhattan’s landmark 1932 Art Deco tower, Crown Shy pairs grounded seasonal cooking with a lively bar and 16-foot sunlit dining room.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-4">
              <a
                href="/menu"
                onClick={(e) => handleLink(e, '/menu')}
                className="inline-flex items-center gap-2 px-6 py-3 bg-[#C9A25D] text-[#0D0D0F] text-sm font-semibold rounded hover:bg-[#E0BE7D] transition-colors whitespace-nowrap"
              >
                <span>Explore Menu</span>
                <ArrowRight className="w-4 h-4" />
              </a>
              <a
                href="/reservations"
                onClick={(e) => handleLink(e, '/reservations')}
                className="inline-flex items-center gap-2 px-6 py-3 border border-[#F4EFE6]/30 bg-[#0D0D0F]/75 text-[#F4EFE6] text-sm font-medium rounded hover:border-[#C9A25D] hover:text-[#E0BE7D] transition-colors whitespace-nowrap"
              >
                <span>Reserve Table</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Verified Key Facts Strip (Full-width row below hero) */}
      <section className="border-y border-[#C9A25D]/15 bg-[#121216]">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div>
            <p className="text-xs text-[#8D867A]">Location</p>
            <p className="mt-1 text-sm font-medium text-[#F4EFE6]">70 Pine St, New York, NY 10005</p>
          </div>
          <div>
            <p className="text-xs text-[#8D867A]">Michelin Recognition</p>
            <p className="mt-1 text-sm font-medium text-[#E0BE7D]">One Michelin Star · Since 2019</p>
          </div>
          <div>
            <p className="text-xs text-[#8D867A]">Culinary Leadership</p>
            <p className="mt-1 text-sm font-medium text-[#F4EFE6]">Chef James Kent & Jeff Katz</p>
          </div>
          <div>
            <p className="text-xs text-[#8D867A]">Service Windows</p>
            <p className="mt-1 text-sm font-medium text-[#F4EFE6] font-mono-tabular">
              Lunch 11:30–2 · Dinner 5–10 PM
            </p>
          </div>
        </div>
      </section>

      {/* 3. Signature Culinary & Cocktail Showcase */}
      <section ref={storySectionRef} className="max-w-[1280px] mx-auto px-5 sm:px-8 py-20">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
          <div>
            <p className="text-xs tracking-wider text-[#C9A25D] uppercase">From the Kitchen & Bar</p>
            <h2 className="mt-2 font-display text-3xl sm:text-5xl font-semibold text-[#F4EFE6] text-balance">
              Signature dishes & clarified cocktails
            </h2>
          </div>
          <a
            href="/menu"
            onClick={(e) => handleLink(e, '/menu')}
            className="inline-flex items-center gap-2 text-sm font-medium text-[#E0BE7D] hover:text-[#F4EFE6] transition-colors whitespace-nowrap"
          >
            <span>View Complete Menu</span>
            <ArrowRight className="w-4 h-4" />
          </a>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {showcaseDishes.map((dish) => (
            <article
              key={dish.id}
              className="cs-reveal group rounded-xl border border-[#C9A25D]/15 bg-[#151519] overflow-hidden hover:border-[#C9A25D]/45 transition-all duration-300"
            >
              <a
                href={`/menu/${dish.slug}`}
                onClick={(e) => handleLink(e, `/menu/${dish.slug}`)}
                className="block"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#121215]">
                  <ResilientImage
                    src={dish.imageUrl}
                    alt={`Editorial visualization of ${dish.name}`}
                    title={dish.name}
                    subtitle={`${dish.category} · ${dish.service}`}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                  />
                </div>
                <div className="p-6">
                  <div className="flex items-center gap-2 text-xs text-[#8D867A]">
                    <span>{dish.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{dish.service}</span>
                    {dish.imageUrl && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Editorial visualization</span>
                      </>
                    )}
                  </div>
                  <div className="mt-2 flex items-baseline justify-between gap-4">
                    <h3 className="font-display text-2xl font-semibold text-[#F4EFE6] group-hover:text-[#E0BE7D] transition-colors">
                      {dish.name}
                    </h3>
                    <span className="font-mono-tabular text-sm font-medium text-[#E0BE7D] shrink-0">
                      {dish.priceLabel}
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-[#B3ACA0] line-clamp-2 leading-relaxed">
                    {dish.description}
                  </p>
                  <p className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-[#C9A25D]">
                    <span>Inspect 360° 3D study & ingredients</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </p>
                </div>
              </a>
            </article>
          ))}
        </div>
      </section>

      {/* 4. Asymmetric 70 Pine Architecture & Editorial Story Split */}
      <section className="border-t border-[#C9A25D]/15 bg-[#121216]">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-7 rounded-xl overflow-hidden border border-[#C9A25D]/15 min-h-[340px]">
            <ResilientImage
              src="/src/assets/images/crown_shy_dining_room_1796306543561.jpg"
              alt="Editorial architectural visualization of Crown Shy inside 70 Pine Street"
              title="70 Pine Street Dining Room"
              subtitle="16-foot Art Deco ceilings · Terrazzo floors · Long granite bar"
              className="w-full h-full object-cover"
            />
          </div>

          <div className="lg:col-span-5 flex flex-col justify-center">
            <p className="text-xs tracking-wider text-[#C9A25D] uppercase">The Space · 70 Pine Street</p>
            <h2 className="mt-2 font-display text-3xl sm:text-4xl font-semibold text-[#F4EFE6] text-balance">
              Grounded in Lower Manhattan’s landmark Art Deco tower.
            </h2>
            <p className="mt-4 text-sm sm:text-base text-[#B3ACA0] leading-relaxed">
              Entered through the marble-clad 1932 lobby of 70 Pine Street, the 120-seat dining room pairs 16-foot ceilings and expansive arched windows with warm leather banquettes, an open kitchen brigade, and a bustling granite bar.
            </p>
            <p className="mt-3 text-sm sm:text-base text-[#B3ACA0] leading-relaxed">
              For intimate gatherings and celebrations, the adjacent Pearl and Cedar rooms host private dining tailored by our events team.
            </p>
            <div className="mt-7 flex flex-wrap gap-4">
              <a
                href="/about"
                onClick={(e) => handleLink(e, '/about')}
                className="px-5 py-2.5 text-xs font-semibold rounded border border-[#C9A25D]/40 text-[#E0BE7D] hover:bg-[#C9A25D] hover:text-[#0D0D0F] transition-colors"
              >
                Read Our Story
              </a>
              <a
                href="/gallery"
                onClick={(e) => handleLink(e, '/gallery')}
                className="px-5 py-2.5 text-xs font-medium rounded text-[#F4EFE6] hover:text-[#E0BE7D] transition-colors"
              >
                Explore Gallery
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Verified Reviews & Location Preview */}
      <section className="max-w-[1280px] mx-auto px-5 sm:px-8 py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-7 space-y-6">
            <div>
              <p className="text-xs tracking-wider text-[#C9A25D] uppercase">Critical Recognition</p>
              <h2 className="mt-2 font-display text-3xl sm:text-4xl font-semibold text-[#F4EFE6]">
                Verified voices & dining room acclaim
              </h2>
            </div>

            <div className="space-y-5">
              {reviews.slice(0, 3).map((rev) => (
                <blockquote
                  key={rev.id}
                  className="p-6 rounded-xl bg-[#151519] border border-[#C9A25D]/15"
                >
                  <div className="flex items-center justify-between gap-3 text-xs text-[#8D867A] mb-3">
                    <span className="font-medium text-[#E0BE7D]">
                      {rev.authorName} · {rev.source}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono-tabular text-[#E0BE7D]">
                      <Star className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                      {rev.rating}/5
                    </span>
                  </div>
                  <p className="font-display text-xl sm:text-2xl text-[#F4EFE6] leading-snug italic">
                    “{rev.quote}”
                  </p>
                </blockquote>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 rounded-xl bg-[#151519] border border-[#C9A25D]/20 p-7 flex flex-col justify-between">
            <div>
              <p className="text-xs tracking-wider text-[#C9A25D] uppercase">Visit Us</p>
              <h3 className="mt-2 font-display text-3xl font-semibold text-[#F4EFE6]">
                70 Pine Street
              </h3>
              <p className="mt-1 text-sm text-[#B3ACA0]">
                {restaurant?.address || '70 Pine St, New York, NY 10005, United States'}
              </p>

              <div className="mt-6 space-y-4 text-sm text-[#D5CFC4]">
                <div className="flex items-start gap-3">
                  <Clock className="w-4 h-4 text-[#C9A25D] mt-0.5 shrink-0" />
                  <div>
                    <p className="font-medium text-[#F4EFE6]">Lunch & Dinner Hours</p>
                    <p className="text-[#B3ACA0] mt-0.5">Mon–Fri Lunch: 11:30 AM – 2:00 PM</p>
                    <p className="text-[#B3ACA0]">Sun–Wed Dinner: 5:00 PM – 9:30 PM</p>
                    <p className="text-[#B3ACA0]">Thu–Sat Dinner: 5:00 PM – 10:00 PM</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-[#C9A25D] mt-0.5 shrink-0" />
                  <div>
                    <p className="font-medium text-[#F4EFE6]">Private Dining & Telephone</p>
                    <p className="text-[#B3ACA0] mt-0.5 font-mono-tabular">
                      {restaurant?.phone || '(212) 517-1932'}
                    </p>
                    <p className="text-[#B3ACA0]">{restaurant?.eventsEmail || 'events@crownshy.nyc'}</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-8 flex flex-col sm:flex-row gap-3">
              <a
                href="/reservations"
                onClick={(e) => handleLink(e, '/reservations')}
                className="flex-1 text-center px-4 py-2.5 bg-[#C9A25D] text-[#0D0D0F] text-xs font-semibold rounded hover:bg-[#E0BE7D] transition-colors"
              >
                Book a Table
              </a>
              <a
                href="/contact"
                onClick={(e) => handleLink(e, '/contact')}
                className="flex-1 text-center px-4 py-2.5 border border-[#C9A25D]/35 text-[#F4EFE6] text-xs font-medium rounded hover:border-[#C9A25D] transition-colors"
              >
                Map & Directions
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

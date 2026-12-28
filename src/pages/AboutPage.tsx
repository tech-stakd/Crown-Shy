import React from 'react';
import { ResilientImage } from '../components/ResilientImage';

interface AboutPageProps {
  onNavigate: (path: string) => void;
}

export const AboutPage: React.FC<AboutPageProps> = ({ onNavigate }) => {
  return (
    <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-14 sm:py-20">
      {/* Header */}
      <div className="max-w-3xl">
        <p className="text-xs tracking-wider text-[#C9A25D] uppercase">Story & Philosophy</p>
        <h1 className="mt-2 font-display text-4xl sm:text-6xl font-semibold text-[#F4EFE6] text-balance">
          A neighborhood dining room built on fine-dining craft.
        </h1>
        <p className="mt-5 text-base sm:text-lg text-[#B3ACA0] leading-relaxed">
          Opened in March 2019 on the ground floor of 70 Pine Street, Crown Shy marked the first solo collaboration between Chef James Kent and restaurateur Jeff Katz. Six months after opening, the restaurant earned one Michelin Star—a distinction it has maintained ever since.
        </p>
      </div>

      {/* Editorial Feature Image */}
      <div className="mt-12 rounded-xl overflow-hidden border border-[#C9A25D]/20 aspect-[16/9] max-h-[540px]">
        <ResilientImage
          src="/src/assets/images/crown_shy_dining_room_1796306543561.jpg"
          alt="Editorial architectural visualization of Crown Shy inside 70 Pine Street"
          title="70 Pine Street, Lower Manhattan"
          subtitle="Editorial visualization of the Art Deco dining room"
          className="w-full h-full object-cover"
        />
      </div>
      <p className="mt-2.5 text-xs text-[#8D867A]">
        Editorial architectural visualization inspired by MN Design’s 120-seat dining room at 70 Pine Street.
      </p>

      {/* Three Pillars */}
      <div className="mt-16 grid grid-cols-1 md:grid-cols-3 gap-8 border-t border-[#C9A25D]/15 pt-12">
        <div>
          <p className="text-xs font-mono-tabular text-[#C9A25D]">01. Heritage</p>
          <h2 className="mt-2 font-display text-2xl font-semibold text-[#F4EFE6]">
            The 70 Pine Street Landmark
          </h2>
          <p className="mt-3 text-sm text-[#B3ACA0] leading-relaxed">
            Built in 1932, the 67-story Art Deco tower at 70 Pine Street welcomes guests through a monumental marble lobby before opening into 16-foot ceilings, tall windows, terrazzo floors, and exposed structural steel.
          </p>
        </div>

        <div>
          <p className="text-xs font-mono-tabular text-[#C9A25D]">02. The Kitchen</p>
          <h2 className="mt-2 font-display text-2xl font-semibold text-[#F4EFE6]">
            Global Pantry, European Technique
          </h2>
          <p className="mt-3 text-sm text-[#B3ACA0] leading-relaxed">
            Drawing on roots at Eleven Madison Park, The NoMad, and Del Posto, the open kitchen pairs classical technique with bold international flavors—from lime-and-chili Gruyère fritters to citrus-marinated chicken with house hot sauce.
          </p>
        </div>

        <div>
          <p className="text-xs font-mono-tabular text-[#C9A25D]">03. Atmosphere & Private Dining</p>
          <h2 className="mt-2 font-display text-2xl font-semibold text-[#F4EFE6]">
            Pearl & Cedar Rooms
          </h2>
          <p className="mt-3 text-sm text-[#B3ACA0] leading-relaxed">
            Whether seated at the lively front granite bar for clarified milk punches or hosting an intimate dinner in the Pearl or Cedar private dining rooms, warmth and energy guide every service.
          </p>
        </div>
      </div>

      {/* CTA Banner */}
      <div className="mt-16 p-8 rounded-xl bg-[#151519] border border-[#C9A25D]/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div>
          <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#F4EFE6]">
            Join us for Lunch or Dinner in the Financial District
          </h3>
          <p className="mt-1 text-sm text-[#B3ACA0]">
            Reservations open 28 days in advance at 10:00 AM EST. For private events, reach events@crownshy.nyc.
          </p>
        </div>
        <div className="flex flex-wrap gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('/reservations')}
            className="px-5 py-2.5 bg-[#C9A25D] text-[#0D0D0F] text-xs font-semibold rounded hover:bg-[#E0BE7D] transition-colors cursor-pointer"
          >
            Reserve Table
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/menu')}
            className="px-5 py-2.5 border border-[#C9A25D]/35 text-[#F4EFE6] text-xs font-medium rounded hover:border-[#C9A25D] transition-colors cursor-pointer"
          >
            Browse Menu
          </button>
        </div>
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import { Menu as MenuIcon, X } from 'lucide-react';

interface NavbarProps {
  currentPath: string;
  onNavigate: (path: string) => void;
}

const NAV_LINKS = [
  { label: 'About', path: '/about' },
  { label: 'Menu', path: '/menu' },
  { label: 'Gallery', path: '/gallery' },
  { label: 'Contact', path: '/contact' },
  { label: 'Admin', path: '/admin' },
];

export const Navbar: React.FC<NavbarProps> = ({ currentPath, onNavigate }) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (e: React.MouseEvent, path: string) => {
    e.preventDefault();
    setMobileOpen(false);
    onNavigate(path);
  };

  return (
    <header className="no-print sticky top-0 z-40 w-full bg-[#0D0D0F]/95 border-b border-[#C9A25D]/15">
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark (Top Bar Contract) */}
        <a
          href="/"
          onClick={(e) => handleNav(e, '/')}
          className="font-display text-2xl sm:text-[26px] font-semibold tracking-tight text-[#F4EFE6] hover:text-[#E0BE7D] transition-colors whitespace-nowrap shrink-0"
        >
          Crown Shy
        </a>

        {/* Zone 2: 5 concise single-line nav links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#B3ACA0]" aria-label="Primary navigation">
          {NAV_LINKS.map((link) => {
            const active =
              currentPath === link.path || (link.path === '/menu' && currentPath.startsWith('/menu/'));
            return (
              <a
                key={link.path}
                href={link.path}
                onClick={(e) => handleNav(e, link.path)}
                aria-current={active ? 'page' : undefined}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors ${
                  active ? 'text-[#F4EFE6]' : 'hover:text-[#F4EFE6]'
                }`}
              >
                {link.label}
                <span
                  className={`absolute left-0 right-0 -bottom-0.5 h-px bg-[#C9A25D] transition-opacity ${
                    active ? 'opacity-100' : 'opacity-0'
                  }`}
                  aria-hidden="true"
                />
              </a>
            );
          })}
        </nav>

        {/* Zone 3: 1 Primary Action + Mobile Menu Trigger */}
        <div className="flex items-center gap-3 shrink-0">
          <a
            href="/reservations"
            onClick={(e) => handleNav(e, '/reservations')}
            className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-xs font-semibold tracking-wide bg-[#C9A25D] text-[#0D0D0F] rounded hover:bg-[#E0BE7D] transition-colors whitespace-nowrap shrink-0"
          >
            Reserve Table
          </a>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded border border-[#C9A25D]/25 text-[#F4EFE6] hover:border-[#C9A25D] transition-colors cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <MenuIcon className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <nav
          className="md:hidden bg-[#151519] border-t border-[#C9A25D]/15 px-5 py-4 space-y-1"
          aria-label="Mobile navigation"
        >
          {NAV_LINKS.map((link) => {
            const active = currentPath === link.path;
            return (
              <a
                key={link.path}
                href={link.path}
                onClick={(e) => handleNav(e, link.path)}
                className={`flex items-center min-h-[44px] px-3 rounded text-sm font-medium transition-colors ${
                  active ? 'bg-[#1C1C22] text-[#E0BE7D]' : 'text-[#F4EFE6] hover:bg-[#1C1C22]'
                }`}
              >
                {link.label}
              </a>
            );
          })}
          <a
            href="/reservations"
            onClick={(e) => handleNav(e, '/reservations')}
            className="mt-3 flex items-center justify-center min-h-[44px] px-4 rounded bg-[#C9A25D] text-[#0D0D0F] text-sm font-semibold"
          >
            Reserve Table
          </a>
        </nav>
      )}
    </header>
  );
};

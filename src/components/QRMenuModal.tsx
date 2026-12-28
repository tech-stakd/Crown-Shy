import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { X, Printer } from 'lucide-react';

interface QRMenuModalProps {
  open: boolean;
  onClose: () => void;
}

export const QRMenuModal: React.FC<QRMenuModalProps> = ({ open, onClose }) => {
  const [svgMarkup, setSvgMarkup] = useState<string>('');
  const menuUrl = typeof window !== 'undefined' ? `${window.location.origin}/menu` : '/menu';

  useEffect(() => {
    if (!open) return;
    let active = true;
    QRCode.toString(menuUrl, {
      type: 'svg',
      margin: 2,
      color: {
        dark: '#0D0D0F',
        light: '#F4EFE6',
      },
    })
      .then((svg) => {
        if (active) setSvgMarkup(svg);
      })
      .catch(() => {
        if (active) setSvgMarkup('');
      });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      active = false;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, menuUrl, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-menu-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-xl bg-[#151519] border border-[#C9A25D]/30 p-6 text-center"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 id="qr-menu-title" className="font-display text-2xl text-[#F4EFE6]">
            Digital Table Menu
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close QR Menu modal"
            className="p-2 rounded text-[#B3ACA0] hover:text-[#F4EFE6] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs text-[#B3ACA0] mb-4">
          Scan with any mobile camera for live Crown Shy menus, dietary notes, and 3D dish studies.
        </p>

        {svgMarkup ? (
          <div
            className="mx-auto w-48 h-48 rounded-lg overflow-hidden bg-[#F4EFE6] p-2"
            dangerouslySetInnerHTML={{ __html: svgMarkup }}
          />
        ) : (
          <div className="mx-auto w-48 h-48 rounded-lg bg-[#1C1C22] flex items-center justify-center text-xs text-[#B3ACA0]">
            Generating QR code...
          </div>
        )}

        <p className="mt-3 text-[11px] font-mono-tabular text-[#8D867A] break-all">{menuUrl}</p>

        <div className="mt-5 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded bg-[#C9A25D] text-[#0D0D0F] hover:bg-[#E0BE7D] cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Table Menu</span>
          </button>
        </div>
      </div>
    </div>
  );
};

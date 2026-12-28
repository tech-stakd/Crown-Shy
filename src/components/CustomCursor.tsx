import React, { useEffect, useRef, useState } from 'react';

export const CustomCursor: React.FC = () => {
  const ringRef = useRef<HTMLDivElement | null>(null);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    const finePointer = window.matchMedia('(pointer: fine)').matches;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!finePointer || reducedMotion) return;

    setEnabled(true);
    let targetX = -100;
    let targetY = -100;
    let curX = -100;
    let curY = -100;
    let interactive = false;
    let rafId = 0;

    const onMove = (e: PointerEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;
      const el = (e.target as HTMLElement | null)?.closest('a, button, input, select, textarea');
      interactive = Boolean(el);
    };

    const animate = () => {
      curX += (targetX - curX) * 0.22;
      curY += (targetY - curY) * 0.22;
      if (ringRef.current) {
        const scale = interactive ? 1.45 : 1;
        ringRef.current.style.transform = `translate3d(${curX - 14}px, ${curY - 14}px, 0) scale(${scale})`;
        ringRef.current.style.opacity = targetX > 0 ? '1' : '0';
      }
      rafId = requestAnimationFrame(animate);
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    rafId = requestAnimationFrame(animate);

    return () => {
      window.removeEventListener('pointermove', onMove);
      cancelAnimationFrame(rafId);
    };
  }, []);

  if (!enabled) return null;

  return (
    <div
      ref={ringRef}
      aria-hidden="true"
      className="no-print pointer-events-none fixed top-0 left-0 z-[90] w-7 h-7 rounded-full border border-[#C9A25D]/65 opacity-0 transition-opacity duration-200"
      style={{ willChange: 'transform' }}
    />
  );
};

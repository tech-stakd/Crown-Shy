import React, { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

export const OfflineIndicator: React.FC = () => {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-50 inline-flex items-center gap-2 rounded-lg bg-[#1C1C22] border border-[#C9A25D]/40 px-3.5 py-2 text-xs font-medium text-[#F4EFE6] shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 text-[#E0BE7D]" aria-hidden="true" />
      <span>Offline Mode — Showing cached menu and venue information</span>
    </div>
  );
};

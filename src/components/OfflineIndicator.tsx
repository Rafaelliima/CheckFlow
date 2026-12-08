import React, { useState, useEffect } from 'react';
import { WifiOff } from 'lucide-react';

export function OfflineIndicator() {
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (!isOnline) {
    return (
      <div
        role="status"
        className="sticky top-0 z-50 flex items-center justify-center bg-amber-500/95 px-4 py-2 pt-safe text-xs font-semibold text-slate-950 shadow-md backdrop-blur sm:text-sm"
      >
        <WifiOff className="mr-2 h-4 w-4 shrink-0" aria-hidden="true" />
        <span>Modo Offline — dados salvos localmente</span>
      </div>
    );
  }

  return null;
}

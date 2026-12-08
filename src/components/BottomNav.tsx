import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AlertTriangle, ClipboardList, Upload } from 'lucide-react';
import { useDivergentItems } from '../hooks/useDivergentItems';

interface BottomNavProps {
  onUploadClick?: () => void;
  uploadDisabled?: boolean;
}

export function BottomNav({ onUploadClick, uploadDisabled }: BottomNavProps) {
  const { pathname } = useLocation();
  const divergentCount = useDivergentItems().length;

  const isAnalysesActive = pathname === '/' || pathname.startsWith('/analysis/');
  const isDivergentsActive = pathname === '/divergentes';

  return (
    <nav
      aria-label="Navegação principal"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-slate-950/90 px-3 pt-2 pb-safe shadow-2xl shadow-black/60 backdrop-blur-xl sm:hidden"
    >
      <div className="mx-auto flex max-w-md items-center justify-around gap-2">
        <Link
          to="/"
          aria-current={isAnalysesActive ? 'page' : undefined}
          className={`flex min-h-[48px] flex-1 flex-col items-center justify-center gap-1 rounded-2xl px-3 py-1.5 text-xs font-medium transition active:scale-95 ${
            isAnalysesActive
              ? 'bg-indigo-500/15 text-indigo-300'
              : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-200'
          }`}
        >
          <ClipboardList className="h-5 w-5" aria-hidden="true" />
          <span>Análises</span>
        </Link>

        {onUploadClick && (
          <button
            type="button"
            onClick={onUploadClick}
            disabled={uploadDisabled}
            aria-label="Fazer upload de PDF"
            className="flex min-h-[48px] flex-1 flex-col items-center justify-center gap-1 rounded-2xl bg-gradient-to-r from-indigo-500 to-violet-600 px-3 py-1.5 text-xs font-semibold text-white shadow-lg shadow-indigo-950/50 transition hover:from-indigo-400 hover:to-violet-500 active:scale-95 disabled:opacity-50"
          >
            <Upload className="h-5 w-5" aria-hidden="true" />
            <span>Novo PDF</span>
          </button>
        )}

        <Link
          to="/divergentes"
          aria-current={isDivergentsActive ? 'page' : undefined}
          className={`relative flex min-h-[48px] flex-1 flex-col items-center justify-center gap-1 rounded-2xl px-3 py-1.5 text-xs font-medium transition active:scale-95 ${
            isDivergentsActive
              ? 'bg-red-500/15 text-red-300'
              : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-200'
          }`}
        >
          <span className="relative">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            {divergentCount > 0 && (
              <span className="absolute -right-2.5 -top-1.5 inline-flex min-w-[18px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold leading-4 text-white tabular-nums shadow-sm">
                {divergentCount > 99 ? '99+' : divergentCount}
              </span>
            )}
          </span>
          <span>Divergentes</span>
        </Link>
      </div>
    </nav>
  );
}

import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, X, CheckCircle2, AlertTriangle, ArrowLeft } from 'lucide-react';
import { useDivergentItems } from '../hooks/useDivergentItems';

interface HeaderProps {
  title: string;
  children?: React.ReactNode;
  mobileMenuChildren?: React.ReactNode;
  showBackButton?: boolean;
}

export function Header({ title, children, mobileMenuChildren, showBackButton = false }: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const divergentItemsCount = useDivergentItems().length;

  return (
    <nav className="sticky top-0 z-40 border-b border-white/10 bg-slate-950/85 pt-safe shadow-lg shadow-black/25 backdrop-blur-xl">
      <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8">
        <div className="flex h-14 items-center justify-between gap-2 sm:h-16">
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
            {showBackButton ? (
              <Link
                to="/"
                aria-label="Voltar para análises"
                className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full text-slate-300 transition hover:bg-white/[0.06] hover:text-white active:scale-95"
              >
                <ArrowLeft className="h-5 w-5" aria-hidden="true" />
              </Link>
            ) : (
              <Link to="/" className="group flex shrink-0 items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-md shadow-indigo-950/50 transition group-hover:shadow-indigo-500/30">
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="font-bold tracking-tight text-slate-50">CheckFlow</span>
              </Link>
            )}

            <div className="min-w-0 flex-1 border-l border-white/10 pl-3">
              <p className="truncate text-sm font-semibold text-slate-100 sm:text-base">{title}</p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <Link
              to="/divergentes"
              className={`hidden items-center gap-2 rounded-full border px-3.5 py-2 text-sm font-medium transition sm:inline-flex ${
                divergentItemsCount > 0
                  ? 'border-red-500/30 bg-red-500/10 text-red-200 hover:bg-red-500/20'
                  : 'border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
              }`}
            >
              <AlertTriangle className={`h-4 w-4 ${divergentItemsCount > 0 ? 'text-red-400' : 'text-slate-400'}`} aria-hidden="true" />
              <span>Divergentes</span>
              {divergentItemsCount > 0 && (
                <span className="inline-flex min-w-[20px] items-center justify-center rounded-full bg-red-500/25 px-1.5 py-0.5 text-xs font-semibold text-red-100 tabular-nums">
                  {divergentItemsCount}
                </span>
              )}
            </Link>
            {children}
            {mobileMenuChildren && (
              <button
                type="button"
                onClick={() => setMenuOpen(!menuOpen)}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-slate-300 transition hover:bg-white/[0.08] hover:text-white active:scale-95 sm:hidden"
                aria-label={menuOpen ? 'Fechar menu' : 'Abrir menu'}
                aria-expanded={menuOpen}
              >
                {menuOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
              </button>
            )}
          </div>
        </div>
      </div>

      {menuOpen && mobileMenuChildren && (
        <div className="border-t border-white/10 bg-slate-950/95 backdrop-blur-xl sm:hidden">
          <div className="space-y-1 px-3 pb-3 pt-2" onClick={() => setMenuOpen(false)}>
            {mobileMenuChildren}
          </div>
        </div>
      )}
    </nav>
  );
}

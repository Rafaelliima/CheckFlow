import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../lib/db';
import { AnalysisItem } from '../types';
import { useDivergentItems, DivergentItem } from '../hooks/useDivergentItems';
import { normalizeSearchValue } from '../lib/search';
import { Header } from '../components/Header';
import { BottomNav } from '../components/BottomNav';
import { OfflineIndicator } from '../components/OfflineIndicator';
import { Search, X, AlertTriangle, CheckCircle2, ExternalLink } from 'lucide-react';
import toast from 'react-hot-toast';

export default function DivergentSearch() {
  const divergentItems = useDivergentItems();
  const analyses = useLiveQuery(() => db.analyses.toArray(), []) || [];
  const [searchQuery, setSearchQuery] = useState('');
  const [resolvingItem, setResolvingItem] = useState<DivergentItem | null>(null);
  const [resolveAnalysisId, setResolveAnalysisId] = useState('');
  const [resolving, setResolving] = useState(false);

  const filteredItems = divergentItems
    .filter((item) => {
      const q = normalizeSearchValue(searchQuery);
      if (!q) return true;
      return (
        normalizeSearchValue(item.tag).includes(q) ||
        normalizeSearchValue(item.descricao).includes(q) ||
        normalizeSearchValue(item.patrimonio).includes(q) ||
        normalizeSearchValue(item.numero_serie).includes(q) ||
        normalizeSearchValue(item.analysis_file_name).includes(q)
      );
    })
    .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());

  const openResolveDialog = (item: DivergentItem) => {
    setResolvingItem(item);
    setResolveAnalysisId(item.analysis_id);
  };

  const closeResolveDialog = () => {
    if (resolving) return;
    setResolvingItem(null);
    setResolveAnalysisId('');
  };

  const handleConfirmResolve = async () => {
    if (!resolvingItem) return;
    setResolving(true);
    try {
      const targetAnalysis = analyses.find((a) => a.id === resolveAnalysisId);
      const { analysis_file_name: _derivedName, ...baseItem } = resolvingItem;
      const updatedItem: AnalysisItem = {
        ...baseItem,
        found_in_analysis_id: resolveAnalysisId || resolvingItem.analysis_id,
        found_in_analysis_name: targetAnalysis?.file_name || resolvingItem.analysis_file_name,
        found_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      await db.analysis_items.put(updatedItem);
      toast.success('Divergência marcada como resolvida.');
      setResolvingItem(null);
      setResolveAnalysisId('');
    } catch (error) {
      console.error('Error resolving divergent item:', error);
      toast.error('Erro ao marcar divergência como resolvida.');
    } finally {
      setResolving(false);
    }
  };

  return (
    <div className="min-h-dvh pb-bottom-nav text-slate-100 sm:pb-12">
      <OfflineIndicator />
      <Header title="Divergências" showBackButton />

      <main className="mx-auto max-w-5xl px-4 py-5 sm:px-6 sm:py-6 lg:px-8">
        <div className="mb-5 flex items-start gap-3 rounded-2xl border border-red-500/20 bg-red-500/[0.07] p-4 backdrop-blur-sm sm:mb-6">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" aria-hidden="true" />
          <div>
            <h1 className="text-base font-semibold text-slate-100 sm:text-lg">Itens divergentes</h1>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-300 sm:text-sm">
              Lista global de itens marcados como Divergência em qualquer ronda. Eles saem daqui ao mudar o status ou ao marcar como resolvido abaixo.
            </p>
          </div>
        </div>

        {/* Search Bar */}
        <div className="mb-5 sm:mb-6">
          <div className="relative">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5">
              <Search className="h-4 w-4 text-slate-500" aria-hidden="true" />
            </div>
            <input
              type="text"
              placeholder="Buscar por tag, descrição, patrimônio, nº série ou ronda..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="min-h-[44px] block w-full rounded-xl border border-white/10 bg-white/[0.04] py-2.5 pl-10 pr-11 text-sm text-slate-100 placeholder-slate-500 shadow-sm outline-none transition focus:border-indigo-400/60 focus:ring-2 focus:ring-indigo-500/20"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Limpar busca"
                className="absolute inset-y-0 right-0 flex min-w-[44px] items-center justify-center text-slate-400 hover:text-slate-200"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
          <p className="mt-2 text-xs text-slate-400 tabular-nums sm:text-sm">
            {filteredItems.length} divergência{filteredItems.length !== 1 ? 's' : ''} em aberto
          </p>
        </div>

        <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] shadow-xl shadow-black/20 backdrop-blur-sm">
          {/* Desktop Table View */}
          <div className="hidden overflow-x-auto md:block">
            <table className="min-w-full divide-y divide-white/5">
              <thead className="bg-black/20">
                <tr>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-400">Tag</th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-400">Descrição</th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-400">Nº Série</th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-400">Ronda</th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-400">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredItems.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center text-slate-400">
                      {searchQuery
                        ? 'Nenhuma divergência encontrada para a busca.'
                        : 'Nenhuma divergência em aberto no momento.'}
                    </td>
                  </tr>
                ) : (
                  filteredItems.map((item) => (
                    <tr key={item.id} className="bg-white/[0.02]">
                      <td className="whitespace-nowrap px-6 py-4 font-mono text-sm font-semibold text-slate-100">{item.tag || 'Sem tag'}</td>
                      <td className="px-6 py-4 text-sm text-slate-300">{item.descricao || 'Sem descrição'}</td>
                      <td className="whitespace-nowrap px-6 py-4 font-mono text-xs text-slate-300">{item.numero_serie || 'N/A'}</td>
                      <td className="whitespace-nowrap px-6 py-4 text-sm">
                        <Link to={`/analysis/${item.analysis_id}`} className="inline-flex items-center gap-1 text-indigo-400 hover:text-indigo-300">
                          {item.analysis_file_name}
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 text-sm">
                        <button
                          type="button"
                          onClick={() => openResolveDialog(item)}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/20"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Marcar resolvida
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile Card View */}
          <div className="divide-y divide-white/5 md:hidden">
            {filteredItems.length === 0 ? (
              <div className="px-4 py-12 text-center text-sm text-slate-400">
                {searchQuery
                  ? 'Nenhuma divergência encontrada para a busca.'
                  : 'Nenhuma divergência em aberto no momento.'}
              </div>
            ) : (
              filteredItems.map((item) => (
                <div key={item.id} className="border-l-[4px] border-l-red-500 bg-white/[0.02] px-4 py-4">
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span className="font-mono text-sm font-bold text-slate-50">{item.tag || 'Sem tag'}</span>
                    <span className="inline-flex items-center rounded-full bg-red-500/15 px-2.5 py-0.5 text-xs font-semibold text-red-300">
                      Divergência
                    </span>
                  </div>
                  <p className="mb-3 text-sm leading-snug text-slate-200">{item.descricao || 'Sem descrição'}</p>
                  <div className="mb-3.5 grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-black/25 p-2.5 text-xs text-slate-300">
                    <div className="truncate"><span className="text-slate-500">Mod:</span> {item.modelo || 'N/A'}</div>
                    <div className="truncate"><span className="text-slate-500">Pat:</span> {item.patrimonio || 'N/A'}</div>
                    <div className="col-span-2 truncate font-mono text-[11px]"><span className="font-sans text-slate-500">NS:</span> {item.numero_serie || 'N/A'}</div>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      to={`/analysis/${item.analysis_id}`}
                      className="inline-flex min-h-[44px] min-w-0 items-center gap-1.5 text-sm font-medium text-indigo-300 hover:text-indigo-200"
                    >
                      <span className="truncate">{item.analysis_file_name}</span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => openResolveDialog(item)}
                      className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-2 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/20 active:scale-95"
                    >
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      Resolvida
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </main>

      {resolvingItem && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-t-3xl border border-white/10 bg-slate-900/95 p-5 pb-safe shadow-2xl shadow-black/60 backdrop-blur-xl sm:rounded-2xl sm:p-6">
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/15 sm:hidden" aria-hidden="true" />
            <h3 className="text-base font-semibold text-slate-100">Marcar divergência como resolvida</h3>
            <p className="mt-2 text-sm text-slate-300">
              O item <span className="font-semibold text-slate-100">{resolvingItem.tag || resolvingItem.descricao}</span> (Nº
              Série {resolvingItem.numero_serie || 'N/A'}) continuará marcado como "Divergência" na ronda de
              origem, mas sairá desta lista global. Indique em qual ronda ele foi encontrado/confirmado:
            </p>
            <select
              value={resolveAnalysisId}
              onChange={(e) => setResolveAnalysisId(e.target.value)}
              className="mt-3 min-h-[44px] block w-full rounded-xl border border-white/10 bg-slate-800 px-3 py-2 text-sm text-slate-100 shadow-sm outline-none focus:border-indigo-400/60 focus:ring-2 focus:ring-indigo-500/20"
            >
              {analyses.map((a) => (
                <option key={a.id} value={a.id} className="bg-slate-900 text-slate-100">
                  {a.file_name || 'Ronda sem nome'}
                </option>
              ))}
            </select>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={closeResolveDialog}
                disabled={resolving}
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-white/[0.08] disabled:opacity-50 sm:min-h-[44px]"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmResolve}
                disabled={resolving}
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/15 px-4 py-2.5 text-sm font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-50 sm:min-h-[44px]"
              >
                {resolving ? 'Salvando...' : 'Confirmar'}
              </button>
            </div>
          </div>
        </div>
      )}

      <BottomNav />
    </div>
  );
}

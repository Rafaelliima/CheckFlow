import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, useBeforeUnload, useBlocker } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { AnalysisItem } from '../types';
import { db, deleteAnalysisWithItems } from '../lib/db';
import { PDFDownloadLink } from '@react-pdf/renderer';
import { AnalysisPDF } from '../components/AnalysisPDF';
import { Header } from '../components/Header';
import { BottomNav } from '../components/BottomNav';
import { OfflineIndicator } from '../components/OfflineIndicator';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Edit2,
  FileDown,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { addDebugLog } from '../lib/debug';
import toast from 'react-hot-toast';

type StatusFilter = 'Todos' | 'Pendente' | 'OK' | 'Divergência';

function normalizeSearchValue(value: string | null | undefined) {
  return (value ?? '').toLowerCase();
}

export function sortAnalysisItems<T extends Pick<AnalysisItem, 'status' | 'created_at'>>(items: T[]) {
  const statusPriority = { Pendente: 0, OK: 1, Divergência: 2 } as const;

  return [...items].sort((a, b) => {
    const priorityDiff =
      statusPriority[a.status as keyof typeof statusPriority] -
      statusPriority[b.status as keyof typeof statusPriority];

    if (priorityDiff !== 0) return priorityDiff;
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });
}

function statusBorderClass(status: string) {
  if (status === 'OK') return 'border-l-emerald-500';
  if (status === 'Divergência') return 'border-l-red-500';
  return 'border-l-amber-500';
}

function statusToggleClass(buttonStatus: string, currentStatus: string) {
  if (buttonStatus === currentStatus) {
    if (buttonStatus === 'Pendente') {
      return 'bg-amber-500/20 text-amber-200 ring-1 ring-inset ring-amber-400/40';
    }
    if (buttonStatus === 'OK') {
      return 'bg-emerald-500/20 text-emerald-200 ring-1 ring-inset ring-emerald-400/40';
    }
    return 'bg-red-500/20 text-red-200 ring-1 ring-inset ring-red-400/40';
  }
  return 'bg-transparent text-slate-400 hover:bg-white/[0.04] hover:text-slate-200';
}

function StatusIcon({ status }: { status: 'Pendente' | 'OK' | 'Divergência' }) {
  if (status === 'OK') return <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
  if (status === 'Divergência') return <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
  return <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
}

export default function AnalysisDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const analysis = useLiveQuery(async () => (id ? (await db.analyses.get(id)) ?? null : null), [id]);
  const items =
    useLiveQuery(
      () => (id ? db.analysis_items.where('analysis_id').equals(id).reverse().sortBy('created_at') : []),
      [id]
    ) || [];

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('Todos');
  const [deletingAnalysis, setDeletingAnalysis] = useState(false);
  const [analysisToDeleteId, setAnalysisToDeleteId] = useState<string | null>(null);

  // Notes state
  const [notes, setNotes] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);
  const [loadedNotesAnalysisId, setLoadedNotesAnalysisId] = useState<string | null>(null);

  // Edit state
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<AnalysisItem>>({});
  const [savingEdit, setSavingEdit] = useState(false);

  const hasUnsavedNotes =
    analysis !== undefined && analysis !== null && notes !== (analysis.notes || '');
  const hasUnsavedChanges = editingItemId !== null || hasUnsavedNotes;
  const navigationBlocker = useBlocker(hasUnsavedChanges);

  useEffect(() => {
    if (analysis && loadedNotesAnalysisId !== analysis.id) {
      setNotes(analysis.notes || '');
      setLoadedNotesAnalysisId(analysis.id);
    }
  }, [analysis, loadedNotesAnalysisId]);

  useEffect(() => {
    addDebugLog('info', 'Renderizando análise', { analysisId: id, hasAnalysis: Boolean(analysis) });
  }, [id, analysis]);

  useEffect(() => {
    if (!analysis?.id) return;
    addDebugLog('info', 'Renderizando botão PDF', { analysisId: analysis.id });
  }, [analysis?.id]);

  const confirmDeleteAnalysis = () => {
    if (!id) return;
    setAnalysisToDeleteId(id);
  };

  const handleDeleteAnalysis = async () => {
    if (!id || !analysisToDeleteId) return;
    setDeletingAnalysis(true);
    try {
      await deleteAnalysisWithItems(id);
      setAnalysisToDeleteId(null);
      navigate('/');
    } catch (error) {
      console.error('Error deleting analysis:', error);
      toast.error('Erro ao apagar análise.');
    } finally {
      setDeletingAnalysis(false);
    }
  };

  const handleUpdateStatus = async (itemId: string, newStatus: string) => {
    try {
      const item = items.find((i) => i.id === itemId);
      if (!item) return;

      const updatedItem: AnalysisItem = {
        ...item,
        status: newStatus,
        updated_at: new Date().toISOString(),
      };
      await db.analysis_items.put(updatedItem);
    } catch (error) {
      console.error('Error updating status:', error);
      toast.error('Erro ao atualizar status.');
    }
  };

  const handleSaveNotes = async () => {
    if (!id || !analysis) return;
    setSavingNotes(true);
    try {
      const updatedAnalysis = { ...analysis, notes, updated_at: new Date().toISOString() };
      await db.analyses.put(updatedAnalysis);
      toast.success('Notas salvas.');
    } catch (error) {
      console.error('Error saving notes:', error);
      toast.error('Erro ao salvar notas.');
    } finally {
      setSavingNotes(false);
    }
  };

  const startEditing = (item: AnalysisItem) => {
    setEditingItemId(item.id);
    setEditForm(item);
  };

  const handleSaveEdit = async () => {
    if (!editingItemId) return;
    setSavingEdit(true);
    try {
      const item = items.find((i) => i.id === editingItemId);
      if (!item) return;

      const updatedItem: AnalysisItem = {
        ...item,
        ...editForm,
        updated_at: new Date().toISOString(),
      };
      await db.analysis_items.put(updatedItem);

      setEditingItemId(null);
    } catch (error) {
      console.error('Error updating item:', error);
      toast.error('Erro ao atualizar item.');
    } finally {
      setSavingEdit(false);
    }
  };

  useBeforeUnload((event) => {
    if (!hasUnsavedChanges) return;
    event.preventDefault();
    event.returnValue = '';
  });

  if (analysis === undefined) {
    return <div className="flex min-h-dvh items-center justify-center text-slate-300">Carregando...</div>;
  }

  if (analysis === null) {
    return <div className="flex min-h-dvh items-center justify-center text-slate-300">Análise não encontrada.</div>;
  }

  const totalItems = items.length;
  const pendingCount = items.filter((i) => i.status === 'Pendente').length;
  const okCount = items.filter((i) => i.status === 'OK').length;
  const divergentCount = items.filter((i) => i.status === 'Divergência').length;
  const completedItems = okCount + divergentCount;
  const progressPercent = totalItems === 0 ? 0 : Math.round((completedItems / totalItems) * 100);
  const okPercent = totalItems === 0 ? 0 : (okCount / totalItems) * 100;
  const divPercent = totalItems === 0 ? 0 : (divergentCount / totalItems) * 100;

  const filteredItems = sortAnalysisItems(
    items.filter((item) => {
      if (statusFilter !== 'Todos' && item.status !== statusFilter) return false;
      const q = searchQuery.toLowerCase();
      if (!q) return true;
      return (
        normalizeSearchValue(item.tag).includes(q) ||
        normalizeSearchValue(item.descricao).includes(q) ||
        normalizeSearchValue(item.patrimonio).includes(q) ||
        normalizeSearchValue(item.numero_serie).includes(q)
      );
    })
  );

  const filterChips: { value: StatusFilter; label: string; count: number; activeClass: string }[] = [
    { value: 'Todos', label: 'Todos', count: totalItems, activeClass: 'border-indigo-400/50 bg-indigo-500/20 text-indigo-100' },
    { value: 'Pendente', label: 'Pendentes', count: pendingCount, activeClass: 'border-amber-400/50 bg-amber-500/20 text-amber-100' },
    { value: 'OK', label: 'OK', count: okCount, activeClass: 'border-emerald-400/50 bg-emerald-500/20 text-emerald-100' },
    { value: 'Divergência', label: 'Divergência', count: divergentCount, activeClass: 'border-red-400/50 bg-red-500/20 text-red-100' },
  ];

  return (
    <div className="min-h-dvh pb-bottom-nav text-slate-100 sm:pb-12">
      <OfflineIndicator />
      <Header
        title={analysis.file_name || 'Análise'}
        showBackButton
        mobileMenuChildren={(
          <>
            <PDFDownloadLink
              document={<AnalysisPDF analysis={analysis} items={items} />}
              fileName={`relatorio-${analysis.id}.pdf`}
              className="flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-slate-100 transition hover:bg-white/[0.06] hover:text-indigo-300"
            >
              {({ loading }) => (
                <>
                  <FileDown className="h-5 w-5" aria-hidden="true" />
                  {loading ? 'Gerando PDF...' : 'Baixar PDF'}
                </>
              )}
            </PDFDownloadLink>
            <button
              type="button"
              onClick={confirmDeleteAnalysis}
              disabled={deletingAnalysis}
              className="flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-red-300 transition hover:bg-red-950/40 disabled:opacity-50"
            >
              <Trash2 className="h-5 w-5" aria-hidden="true" />
              {deletingAnalysis ? 'Apagando análise...' : 'Apagar análise'}
            </button>
          </>
        )}
      >
        <button
          type="button"
          onClick={confirmDeleteAnalysis}
          disabled={deletingAnalysis}
          className="hidden min-h-[40px] items-center justify-center rounded-full border border-red-900/40 bg-red-500/5 px-4 py-2 text-sm font-medium text-red-300 transition hover:bg-red-500/15 disabled:opacity-50 sm:inline-flex"
        >
          <Trash2 className="mr-2 h-4 w-4" aria-hidden="true" />
          <span>{deletingAnalysis ? 'Apagando...' : 'Apagar análise'}</span>
        </button>
        <PDFDownloadLink
          document={<AnalysisPDF analysis={analysis} items={items} />}
          fileName={`relatorio-${analysis.id}.pdf`}
          className="hidden min-h-[40px] items-center justify-center rounded-full border border-transparent bg-gradient-to-r from-indigo-500 to-violet-600 px-4 py-2 text-sm font-medium text-white shadow-md shadow-indigo-950/30 hover:from-indigo-400 hover:to-violet-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 sm:inline-flex"
        >
          {({ loading }) => (
            <>
              <FileDown className="mr-2 h-4 w-4" aria-hidden="true" />
              <span>{loading ? 'Gerando...' : 'Exportar PDF'}</span>
            </>
          )}
        </PDFDownloadLink>
      </Header>

      <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6 sm:py-6 lg:px-8">
        {/* Progress and Summary */}
        <section
          aria-label="Progresso da análise"
          className="mb-5 rounded-2xl border border-white/10 bg-white/[0.03] p-4 shadow-xl shadow-black/20 backdrop-blur-sm sm:mb-6 sm:p-6"
        >
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <h1 className="text-base font-semibold text-slate-100 sm:text-lg">Progresso da Análise</h1>
              <p className="text-xs text-slate-400 tabular-nums sm:text-sm">
                {completedItems} de {totalItems} itens verificados
              </p>
            </div>
            <span className="bg-gradient-to-r from-indigo-400 to-violet-400 bg-clip-text text-3xl font-bold text-transparent tabular-nums">
              {progressPercent}%
            </span>
          </div>

          <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
            {okPercent > 0 && (
              <div
                className="h-full bg-emerald-500 transition-all duration-500"
                style={{ width: `${okPercent}%` }}
              />
            )}
            {divPercent > 0 && (
              <div
                className="h-full bg-red-500 transition-all duration-500"
                style={{ width: `${divPercent}%` }}
              />
            )}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums">
            <span className="inline-flex items-center gap-1.5 text-amber-300">
              <span className="h-2 w-2 rounded-full bg-amber-400" />
              {pendingCount} pendente{pendingCount !== 1 ? 's' : ''}
            </span>
            <span className="inline-flex items-center gap-1.5 text-emerald-300">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              {okCount} OK
            </span>
            <span className="inline-flex items-center gap-1.5 text-red-300">
              <span className="h-2 w-2 rounded-full bg-red-400" />
              {divergentCount} divergência{divergentCount !== 1 ? 's' : ''}
            </span>
          </div>
        </section>

        {/* Search Bar + Quick Status Filters */}
        <div className="mb-5 space-y-3 sm:mb-6">
          <div className="relative">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5">
              <Search className="h-4 w-4 text-slate-500" aria-hidden="true" />
            </div>
            <input
              type="text"
              placeholder="Buscar por tag, descrição, patrimônio ou nº série..."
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

          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5" role="group" aria-label="Filtrar itens por status">
            {filterChips.map((chip) => {
              const isActive = statusFilter === chip.value;
              return (
                <button
                  key={chip.value}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setStatusFilter(chip.value)}
                  className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition active:scale-95 ${
                    isActive
                      ? chip.activeClass
                      : 'border-white/10 bg-white/[0.03] text-slate-400 hover:bg-white/[0.07] hover:text-slate-200'
                  }`}
                >
                  <span>{chip.label}</span>
                  <span className="rounded-full bg-black/25 px-1.5 py-0.5 text-[11px] tabular-nums">
                    {chip.count}
                  </span>
                </button>
              );
            })}
          </div>

          {searchQuery && (
            <p className="text-xs text-slate-400 sm:text-sm">
              {filteredItems.length} resultado{filteredItems.length !== 1 ? 's' : ''} encontrado{filteredItems.length !== 1 ? 's' : ''}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Notes */}
          <div className="order-2 lg:order-1 lg:col-span-1">
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 shadow-xl shadow-black/20 backdrop-blur-sm sm:p-6">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-slate-100 sm:text-lg">Notas Gerais</h2>
                {hasUnsavedNotes && (
                  <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
                    Não salvo
                  </span>
                )}
              </div>
              <textarea
                rows={4}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="block w-full resize-none rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-sm text-slate-100 shadow-sm outline-none transition focus:border-indigo-400/60 focus:ring-2 focus:ring-indigo-500/20"
                placeholder="Observações gerais sobre esta análise..."
              />
              <button
                type="button"
                onClick={handleSaveNotes}
                disabled={savingNotes}
                className={`mt-3.5 flex min-h-[46px] w-full items-center justify-center rounded-xl px-4 py-2.5 text-sm font-semibold shadow-sm transition active:scale-[0.99] disabled:opacity-50 ${
                  hasUnsavedNotes
                    ? 'bg-gradient-to-r from-indigo-500 to-violet-600 text-white hover:from-indigo-400 hover:to-violet-500'
                    : 'border border-white/10 bg-white/[0.04] text-slate-100 hover:bg-white/[0.08]'
                }`}
              >
                {savingNotes ? 'Salvando...' : 'Salvar Notas'}
              </button>
            </div>
          </div>

          {/* List of items */}
          <div className="order-1 lg:order-2 lg:col-span-2">
            <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] shadow-xl shadow-black/20 backdrop-blur-sm">
              <div className="flex items-center justify-between border-b border-white/5 px-4 py-3.5 sm:px-6 sm:py-4">
                <h2 className="text-base font-semibold text-slate-100 sm:text-lg">Itens da Análise</h2>
                <span className="text-xs font-medium text-slate-400 tabular-nums">
                  {filteredItems.length} {filteredItems.length === 1 ? 'item' : 'itens'}
                </span>
              </div>

              {/* Desktop Table View */}
              <div className="hidden overflow-x-auto md:block">
                <table className="min-w-full divide-y divide-white/5">
                  <thead className="bg-black/20">
                    <tr>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-400">Tag</th>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-400">Descrição</th>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-400">Status</th>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-400">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {filteredItems.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-6 py-12 text-center text-slate-400">
                          {searchQuery || statusFilter !== 'Todos'
                            ? 'Nenhum item encontrado para a busca.'
                            : 'Nenhum item adicionado ainda.'}
                        </td>
                      </tr>
                    ) : (
                      filteredItems.map((item) => (
                        <tr key={item.id} className={item.status === 'Pendente' ? 'bg-transparent' : 'bg-white/[0.02]'}>
                          {editingItemId === item.id ? (
                            <td colSpan={4} className="px-6 py-4">
                              <div className="mb-4 grid grid-cols-2 gap-4">
                                <div>
                                  <label className="block text-xs font-medium text-slate-400">Tag</label>
                                  <input type="text" value={editForm.tag || ''} onChange={(e) => setEditForm({ ...editForm, tag: e.target.value })} className="mt-1 block w-full rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-400/60 focus:ring-2 focus:ring-indigo-500/20" />
                                </div>
                                <div>
                                  <label className="block text-xs font-medium text-slate-400">Descrição</label>
                                  <input type="text" value={editForm.descricao || ''} onChange={(e) => setEditForm({ ...editForm, descricao: e.target.value })} className="mt-1 block w-full rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-400/60 focus:ring-2 focus:ring-indigo-500/20" />
                                </div>
                                <div>
                                  <label className="block text-xs font-medium text-slate-400">Modelo</label>
                                  <input type="text" value={editForm.modelo || ''} onChange={(e) => setEditForm({ ...editForm, modelo: e.target.value })} className="mt-1 block w-full rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-400/60 focus:ring-2 focus:ring-indigo-500/20" />
                                </div>
                                <div>
                                  <label className="block text-xs font-medium text-slate-400">Patrimônio</label>
                                  <input type="text" value={editForm.patrimonio || ''} onChange={(e) => setEditForm({ ...editForm, patrimonio: e.target.value })} className="mt-1 block w-full rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-400/60 focus:ring-2 focus:ring-indigo-500/20" />
                                </div>
                                <div>
                                  <label className="block text-xs font-medium text-slate-400">Nº Série</label>
                                  <input type="text" value={editForm.numero_serie || ''} onChange={(e) => setEditForm({ ...editForm, numero_serie: e.target.value })} className="mt-1 block w-full rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-400/60 focus:ring-2 focus:ring-indigo-500/20" />
                                </div>
                              </div>
                              <div className="flex gap-2">
                                <button type="button" onClick={handleSaveEdit} disabled={savingEdit} className="min-h-[42px] rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 px-4 py-2 text-sm font-semibold text-white hover:from-indigo-400 hover:to-violet-500 disabled:opacity-50">
                                  {savingEdit ? 'Salvando...' : 'Salvar'}
                                </button>
                                <button type="button" onClick={() => setEditingItemId(null)} disabled={savingEdit} className="min-h-[42px] rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2 text-sm font-medium text-slate-200 hover:bg-white/[0.08]">
                                  Cancelar
                                </button>
                              </div>
                            </td>
                          ) : (
                            <>
                              <td className={`whitespace-nowrap border-l-[3px] px-5 py-4 text-sm font-semibold text-slate-100 ${statusBorderClass(item.status)}`}>
                                <div className="flex items-center gap-1.5">
                                  <span className="font-mono">{item.tag}</span>
                                  <button
                                    type="button"
                                    onClick={() => startEditing(item)}
                                    className="rounded-lg p-1.5 text-slate-500 transition hover:bg-white/[0.06] hover:text-indigo-300"
                                    title="Editar"
                                    aria-label={`Editar item ${item.tag || item.id}`}
                                  >
                                    <Edit2 className="h-4 w-4" aria-hidden="true" />
                                  </button>
                                </div>
                              </td>
                              <td className="px-6 py-4 text-sm text-slate-300">
                                {item.descricao || 'Sem descrição'}
                                {(item.modelo !== 'N/A' || item.patrimonio !== 'N/A') && (
                                  <div className="mt-1 text-xs text-slate-500">
                                    Mod: {item.modelo || 'N/A'} | Pat: {item.patrimonio || 'N/A'}
                                  </div>
                                )}
                              </td>
                              <td className="whitespace-nowrap px-6 py-4">
                                <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold leading-5 ${
                                  item.status === 'OK'
                                    ? 'bg-emerald-500/15 text-emerald-300'
                                    : item.status === 'Divergência'
                                    ? 'bg-red-500/15 text-red-300'
                                    : 'bg-amber-500/15 text-amber-300'
                                }`}>
                                  {item.status}
                                </span>
                              </td>
                              <td className="whitespace-nowrap px-6 py-4 text-sm font-medium">
                                <div className="inline-flex overflow-hidden rounded-xl border border-white/10 bg-black/20 p-0.5">
                                  {(['Pendente', 'OK', 'Divergência'] as const).map((statusOption) => (
                                    <button
                                      key={statusOption}
                                      type="button"
                                      aria-pressed={statusOption === item.status}
                                      onClick={() => {
                                        if (statusOption !== item.status) {
                                          handleUpdateStatus(item.id, statusOption);
                                        }
                                      }}
                                      title={`Marcar como ${statusOption}`}
                                      className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg px-3 text-xs font-semibold transition ${statusToggleClass(statusOption, item.status)}`}
                                    >
                                      <StatusIcon status={statusOption} />
                                      <span>{statusOption}</span>
                                    </button>
                                  ))}
                                </div>
                              </td>
                            </>
                          )}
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
                    {searchQuery || statusFilter !== 'Todos'
                      ? 'Nenhum item encontrado para a busca.'
                      : 'Nenhum item adicionado ainda.'}
                  </div>
                ) : (
                  filteredItems.map((item) => (
                    <div
                      key={item.id}
                      className={`border-l-[4px] px-4 py-4 ${statusBorderClass(item.status)} ${
                        item.status === 'Pendente' ? 'bg-transparent' : 'bg-white/[0.02]'
                      }`}
                    >
                      {editingItemId === item.id ? (
                        <div className="space-y-3.5">
                          <div>
                            <label className="block text-xs font-medium text-slate-400">Tag</label>
                            <input type="text" value={editForm.tag || ''} onChange={(e) => setEditForm({ ...editForm, tag: e.target.value })} className="mt-1 min-h-[44px] block w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-400/60 focus:ring-2 focus:ring-indigo-500/20" />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-slate-400">Descrição</label>
                            <input type="text" value={editForm.descricao || ''} onChange={(e) => setEditForm({ ...editForm, descricao: e.target.value })} className="mt-1 min-h-[44px] block w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-400/60 focus:ring-2 focus:ring-indigo-500/20" />
                          </div>
                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label className="block text-xs font-medium text-slate-400">Modelo</label>
                              <input type="text" value={editForm.modelo || ''} onChange={(e) => setEditForm({ ...editForm, modelo: e.target.value })} className="mt-1 min-h-[44px] block w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-400/60 focus:ring-2 focus:ring-indigo-500/20" />
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-slate-400">Patrimônio</label>
                              <input type="text" value={editForm.patrimonio || ''} onChange={(e) => setEditForm({ ...editForm, patrimonio: e.target.value })} className="mt-1 min-h-[44px] block w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-400/60 focus:ring-2 focus:ring-indigo-500/20" />
                            </div>
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-slate-400">Nº Série</label>
                            <input type="text" value={editForm.numero_serie || ''} onChange={(e) => setEditForm({ ...editForm, numero_serie: e.target.value })} className="mt-1 min-h-[44px] block w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-400/60 focus:ring-2 focus:ring-indigo-500/20" />
                          </div>
                          <div className="flex gap-2.5 pt-1">
                            <button type="button" onClick={handleSaveEdit} disabled={savingEdit} className="min-h-[48px] flex-1 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 py-2.5 text-sm font-semibold text-white hover:from-indigo-400 hover:to-violet-500 disabled:opacity-50">
                              {savingEdit ? 'Salvando...' : 'Salvar'}
                            </button>
                            <button type="button" onClick={() => setEditingItemId(null)} disabled={savingEdit} className="min-h-[48px] flex-1 rounded-xl border border-white/10 bg-white/[0.04] py-2.5 text-sm font-medium text-slate-200 hover:bg-white/[0.08]">
                              Cancelar
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div>
                          <div className="mb-1.5 flex items-center justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-1">
                              <span className="truncate font-mono text-sm font-bold text-slate-50">
                                {item.tag || 'Sem tag'}
                              </span>
                              <button
                                type="button"
                                onClick={() => startEditing(item)}
                                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-400 transition hover:bg-white/[0.06] hover:text-indigo-300 active:scale-95"
                                title="Editar"
                                aria-label={`Editar item ${item.tag || item.id}`}
                              >
                                <Edit2 className="h-4 w-4" aria-hidden="true" />
                              </button>
                            </div>
                            <span
                              className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-semibold ${
                                item.status === 'OK'
                                  ? 'bg-emerald-500/15 text-emerald-300'
                                  : item.status === 'Divergência'
                                  ? 'bg-red-500/15 text-red-300'
                                  : 'bg-amber-500/15 text-amber-300'
                              }`}
                            >
                              {item.status}
                            </span>
                          </div>

                          <p className="mb-3 text-sm leading-snug text-slate-200">
                            {item.descricao || 'Sem descrição'}
                          </p>

                          <div className="mb-3.5 grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-black/25 p-2.5 text-xs text-slate-300">
                            <div className="truncate">
                              <span className="text-slate-500">Mod:</span> {item.modelo || 'N/A'}
                            </div>
                            <div className="truncate">
                              <span className="text-slate-500">Pat:</span> {item.patrimonio || 'N/A'}
                            </div>
                            <div className="col-span-2 truncate font-mono text-[11px]">
                              <span className="font-sans text-slate-500">NS:</span> {item.numero_serie || 'N/A'}
                            </div>
                          </div>

                          <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-white/10 bg-black/25 p-1">
                            {(['Pendente', 'OK', 'Divergência'] as const).map((statusOption) => (
                              <button
                                key={statusOption}
                                type="button"
                                aria-pressed={statusOption === item.status}
                                onClick={() => {
                                  if (statusOption !== item.status) {
                                    handleUpdateStatus(item.id, statusOption);
                                  }
                                }}
                                title={`Marcar como ${statusOption}`}
                                className={`inline-flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold transition active:scale-[0.97] ${statusToggleClass(statusOption, item.status)}`}
                              >
                                <StatusIcon status={statusOption} />
                                <span>{statusOption}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </main>

      {navigationBlocker.state === 'blocked' && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-t-3xl border border-white/10 bg-slate-900/95 p-5 pb-safe shadow-2xl shadow-black/60 backdrop-blur-xl sm:rounded-2xl sm:p-6">
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/15 sm:hidden" aria-hidden="true" />
            <h3 className="text-base font-semibold text-slate-100">Sair sem salvar?</h3>
            <p className="mt-2 text-sm text-slate-300">
              Você tem edições não salvas. Se sair agora, as alterações em andamento podem ser perdidas.
            </p>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => navigationBlocker.reset()}
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-white/[0.08] sm:min-h-[44px]"
              >
                Continuar editando
              </button>
              <button
                type="button"
                onClick={() => navigationBlocker.proceed()}
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/15 px-4 py-2.5 text-sm font-semibold text-rose-200 hover:bg-rose-500/25 sm:min-h-[44px]"
              >
                Sair sem salvar
              </button>
            </div>
          </div>
        </div>
      )}

      {analysisToDeleteId && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-t-3xl border border-white/10 bg-slate-900/95 p-5 pb-safe shadow-2xl shadow-black/60 backdrop-blur-xl sm:rounded-2xl sm:p-6">
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/15 sm:hidden" aria-hidden="true" />
            <h3 className="text-base font-semibold text-slate-100">Confirmar exclusão</h3>
            <p className="mt-2 text-sm text-slate-300">
              Deseja apagar esta análise e todos os itens vinculados?
            </p>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setAnalysisToDeleteId(null)}
                disabled={deletingAnalysis}
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-white/[0.08] disabled:opacity-50 sm:min-h-[44px]"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleDeleteAnalysis}
                disabled={deletingAnalysis}
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-red-500/30 bg-red-500/15 px-4 py-2.5 text-sm font-semibold text-red-200 hover:bg-red-500/25 disabled:opacity-50 sm:min-h-[44px]"
              >
                {deletingAnalysis ? 'Apagando...' : 'Confirmar exclusão'}
              </button>
            </div>
          </div>
        </div>
      )}

      <BottomNav />
    </div>
  );
}

import React, { useState, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Analysis, AnalysisItem } from '../types';
import { extractTextFromPDF } from '../lib/pdf';
import { decodeHtmlEntities, extractEquipmentFromText } from '../lib/gemini';
import { db, deleteAnalysisWithItems, saveAnalysisWithItems } from '../lib/db';
import { Header } from '../components/Header';
import { BottomNav } from '../components/BottomNav';
import { OfflineIndicator } from '../components/OfflineIndicator';
import { useDivergentItems } from '../hooks/useDivergentItems';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Clock,
  FilePlus,
  FileText,
  Loader2,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';

export function normalizeImportedItem(item: {
  tag?: string;
  descricao?: string;
  modelo?: string;
  patrimonio?: string;
  numero_serie?: string;
}) {
  const tag = decodeHtmlEntities(item.tag || 'N/A');
  const descricao = decodeHtmlEntities(item.descricao || 'N/A');
  const modelo = decodeHtmlEntities(item.modelo || 'N/A');
  const patrimonio = decodeHtmlEntities(item.patrimonio || 'N/A');
  const numeroSerie = decodeHtmlEntities(item.numero_serie || 'N/A');

  return {
    tag,
    descricao,
    modelo,
    patrimonio,
    numero_serie: numeroSerie,
  };
}

type DashboardAnalysis = Analysis & { analysis_items: AnalysisItem[] };

export default function Dashboard() {
  const navigate = useNavigate();
  const [deletingAnalysisId, setDeletingAnalysisId] = useState<string | null>(null);
  const [uploadStep, setUploadStep] = useState<'pdf' | 'ai' | 'saving' | 'done' | ''>('');
  const [uploadFileName, setUploadFileName] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [analysisToDeleteId, setAnalysisToDeleteId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const divergentCount = useDivergentItems().length;

  const analyses = useLiveQuery(async (): Promise<DashboardAnalysis[]> => {
    const ans = await db.analyses.orderBy('created_at').reverse().toArray();
    const items = await db.analysis_items.toArray();
    return ans.map((a) => ({
      ...a,
      analysis_items: items.filter((i) => i.analysis_id === a.id),
    }));
  }, []) || [];

  const triggerUpload = () => {
    fileInputRef.current?.click();
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadFileName(file.name);
    setUploadStep('pdf');
    try {
      // 1. Extract text
      const text = await extractTextFromPDF(file);

      // 2. Send to Gemini
      setUploadStep('ai');
      const items = await extractEquipmentFromText(text);

      // 3. Create Analysis and Items locally
      setUploadStep('saving');
      const analysisId = crypto.randomUUID();
      const fileName = `Análise PDF - ${file.name}`;
      const now = new Date().toISOString();

      const newAnalysis: Analysis = {
        id: analysisId,
        file_name: fileName,
        created_at: now,
        updated_at: now,
      };

      const newItems: AnalysisItem[] = items.map((item) => ({
        id: crypto.randomUUID(),
        analysis_id: analysisId,
        ...normalizeImportedItem(item),
        status: 'Pendente',
        created_at: now,
        updated_at: now,
      }));

      await saveAnalysisWithItems(newAnalysis, newItems);

      // 4. Show done state briefly and redirect
      setUploadStep('done');
      await new Promise((resolve) => setTimeout(resolve, 700));
      navigate(`/analysis/${analysisId}`);
    } catch (error) {
      console.error('Error processing PDF:', error);
      toast.error(error instanceof Error ? error.message : 'Erro ao processar o PDF. Tente novamente.');
    } finally {
      setUploadStep('');
      setUploadFileName('');
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const confirmDeleteAnalysis = (analysisId: string) => {
    setAnalysisToDeleteId(analysisId);
  };

  const handleDeleteAnalysis = async () => {
    if (!analysisToDeleteId) return;
    setDeletingAnalysisId(analysisToDeleteId);
    try {
      await deleteAnalysisWithItems(analysisToDeleteId);
    } catch (error) {
      console.error('Error deleting analysis:', error);
      toast.error('Erro ao apagar análise.');
    } finally {
      setDeletingAnalysisId(null);
      setAnalysisToDeleteId(null);
    }
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredAnalyses = analyses.filter((analysis) =>
    (analysis.file_name || '').toLowerCase().includes(normalizedQuery)
  );

  const totalItemsAll = analyses.reduce((acc, a) => acc + (a.analysis_items?.length || 0), 0);
  const completedItemsAll = analyses.reduce(
    (acc, a) => acc + (a.analysis_items?.filter((i) => i.status !== 'Pendente').length || 0),
    0
  );
  const globalPercent = totalItemsAll === 0 ? 0 : Math.round((completedItemsAll / totalItemsAll) * 100);

  return (
    <div className="min-h-dvh pb-bottom-nav text-slate-100 sm:pb-12">
      <input
        type="file"
        accept="application/pdf"
        className="hidden"
        ref={fileInputRef}
        onChange={handleFileUpload}
      />

      {uploadStep && (
        <div
          className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-950/80 backdrop-blur-sm sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Processando upload de PDF"
        >
          <div className="w-full max-w-md rounded-t-3xl border border-white/10 bg-slate-900/95 p-5 pb-safe shadow-2xl shadow-black/60 backdrop-blur-xl sm:rounded-2xl sm:p-6">
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/15 sm:hidden" aria-hidden="true" />
            <div className="mb-4 flex items-center gap-3">
              {uploadStep === 'done' ? (
                <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-400" />
              ) : (
                <Loader2 className="h-6 w-6 shrink-0 animate-spin text-indigo-300" />
              )}
              <div className="min-w-0">
                <h3 className="text-base font-semibold text-slate-100">
                  {uploadStep === 'done' ? 'Checklist pronto!' : 'Processando PDF'}
                </h3>
                <p className="truncate text-xs text-slate-400">{uploadFileName}</p>
              </div>
            </div>

            <div className="mb-5 h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className={`h-2 rounded-full transition-all duration-500 ${uploadStep === 'done' ? 'bg-emerald-400' : 'bg-gradient-to-r from-indigo-500 to-violet-500'}`}
                style={{ width: `${uploadStep === 'pdf' ? 33 : uploadStep === 'ai' ? 66 : uploadStep === 'saving' ? 90 : 100}%` }}
              />
            </div>

            <div className="space-y-3">
              {[
                { key: 'pdf', label: 'Lendo PDF' },
                { key: 'ai', label: 'Analisando com IA' },
                { key: 'saving', label: 'Salvando dados localmente' },
              ].map((step, index) => {
                const order = { pdf: 1, ai: 2, saving: 3, done: 4 } as const;
                const currentOrder = order[uploadStep];
                const stepOrder = index + 1;
                const isComplete = currentOrder > stepOrder;
                const isCurrent = currentOrder === stepOrder;

                return (
                  <div key={step.key} className="flex items-center gap-3">
                    <span
                      className={`inline-flex h-2.5 w-2.5 rounded-full ${
                        isComplete ? 'bg-emerald-400' : isCurrent ? 'bg-indigo-400 animate-pulse' : 'bg-slate-600'
                      }`}
                    />
                    <p className={`text-sm ${isComplete ? 'text-emerald-300' : isCurrent ? 'font-medium text-slate-100' : 'text-slate-500'}`}>
                      {step.label}
                    </p>
                  </div>
                );
              })}
              {uploadStep === 'done' && (
                <p className="pt-1 text-sm font-medium text-emerald-300">Dados salvos localmente com sucesso.</p>
              )}
            </div>
          </div>
        </div>
      )}

      <OfflineIndicator />
      <Header title="Dashboard">
        <button
          type="button"
          onClick={triggerUpload}
          disabled={!!uploadStep || !!deletingAnalysisId}
          className="hidden min-h-[40px] items-center justify-center gap-2 rounded-full bg-gradient-to-r from-indigo-500 to-violet-600 px-4 py-2 text-sm font-semibold text-white shadow-md shadow-indigo-950/40 transition hover:from-indigo-400 hover:to-violet-500 active:scale-95 disabled:opacity-50 sm:inline-flex"
        >
          <Upload className="h-4 w-4" aria-hidden="true" />
          <span>Upload PDF</span>
        </button>
      </Header>

      <main className="mx-auto max-w-5xl px-4 py-5 sm:px-6 sm:py-6 lg:px-8">
        {/* Quick KPI Strip */}
        <section aria-label="Resumo geral" className="mb-5 grid grid-cols-3 gap-2.5 sm:mb-6 sm:gap-4">
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3.5 backdrop-blur-sm sm:p-4">
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">Rondas</p>
            <p className="mt-1 text-2xl font-bold text-slate-50 tabular-nums">{analyses.length}</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3.5 backdrop-blur-sm sm:p-4">
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">Verificados</p>
            <p className="mt-1 text-2xl font-bold text-indigo-300 tabular-nums">{globalPercent}%</p>
          </div>
          <Link
            to="/divergentes"
            className={`rounded-2xl border p-3.5 transition active:scale-[0.98] sm:p-4 ${
              divergentCount > 0
                ? 'border-red-500/30 bg-red-500/[0.08] hover:bg-red-500/[0.12]'
                : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.06]'
            }`}
          >
            <p className="flex items-center gap-1 text-[11px] font-medium uppercase tracking-wider text-slate-400">
              <AlertTriangle className={`h-3 w-3 ${divergentCount > 0 ? 'text-red-400' : 'text-slate-500'}`} aria-hidden="true" />
              <span>Diverg.</span>
            </p>
            <p className={`mt-1 text-2xl font-bold tabular-nums ${divergentCount > 0 ? 'text-red-300' : 'text-slate-200'}`}>
              {divergentCount}
            </p>
          </Link>
        </section>

        {/* Header + Search */}
        <div className="mb-4 flex flex-col gap-3 sm:mb-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-lg font-semibold text-slate-50 sm:text-xl">Minhas Análises</h1>
            <p className="text-xs text-slate-400 sm:text-sm">Suas rondas e checklists salvos localmente</p>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
            <input
              type="text"
              placeholder="Buscar análise..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-white/10 bg-white/[0.04] py-2.5 pl-10 pr-10 text-sm text-slate-100 shadow-sm outline-none transition placeholder:text-slate-500 focus:border-indigo-400/60 focus:ring-2 focus:ring-indigo-500/20"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Limpar busca"
                className="absolute right-1 top-1/2 inline-flex min-h-[40px] min-w-[40px] -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:text-slate-200"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Analyses List */}
        {filteredAnalyses.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.02] px-4 py-14 text-center">
            <div className="mx-auto flex max-w-xs flex-col items-center gap-3">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-500/10 ring-1 ring-indigo-500/20">
                <FilePlus className="h-7 w-7 text-indigo-300" aria-hidden="true" />
              </div>
              {normalizedQuery.length > 0 ? (
                <>
                  <p className="text-sm font-medium text-slate-200">Nenhuma análise encontrada para essa busca</p>
                  <p className="text-xs text-slate-400">Tente outro termo ou limpe o filtro acima</p>
                </>
              ) : (
                <>
                  <p className="text-base font-semibold text-slate-100">Nenhuma análise ainda</p>
                  <p className="text-xs text-slate-400">
                    Envie um PDF de equipamentos para gerar automaticamente seu checklist marcável.
                  </p>
                  <button
                    type="button"
                    onClick={triggerUpload}
                    disabled={!!uploadStep}
                    className="mt-2 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-gradient-to-r from-indigo-500 to-violet-600 px-6 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-950/40 transition hover:from-indigo-400 hover:to-violet-500 active:scale-95"
                  >
                    <Upload className="h-4 w-4" aria-hidden="true" />
                    <span>Fazer Upload de PDF</span>
                  </button>
                </>
              )}
            </div>
          </div>
        ) : (
          <ul className="space-y-3">
            {filteredAnalyses.map((analysis) => {
              const items = analysis.analysis_items || [];
              const totalItems = items.length;
              const okCount = items.filter((i) => i.status === 'OK').length;
              const divergentItemCount = items.filter((i) => i.status === 'Divergência').length;
              const completedItems = okCount + divergentItemCount;
              const progressPercent = totalItems === 0 ? 0 : Math.round((completedItems / totalItems) * 100);
              const okPercent = totalItems === 0 ? 0 : (okCount / totalItems) * 100;
              const divPercent = totalItems === 0 ? 0 : (divergentItemCount / totalItems) * 100;

              return (
                <li
                  key={analysis.id}
                  className="rounded-2xl border border-white/10 bg-white/[0.03] shadow-lg shadow-black/20 backdrop-blur-sm transition hover:border-white/20 hover:bg-white/[0.05]"
                >
                  <div className="flex items-stretch gap-2 p-3.5 sm:p-5">
                    <Link
                      to={`/analysis/${analysis.id}`}
                      className="group flex min-w-0 flex-1 flex-col gap-2.5 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ring-1 ${
                              progressPercent === 100
                                ? 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/25'
                                : 'bg-indigo-500/15 text-indigo-300 ring-indigo-500/25'
                            }`}
                          >
                            <FileText className="h-4 w-4" aria-hidden="true" />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-100 group-hover:text-white sm:text-base">
                              {analysis.file_name || 'Análise sem nome'}
                            </p>
                            <p className="mt-0.5 flex items-center text-xs text-slate-400">
                              <Clock className="mr-1 h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
                              {new Date(analysis.created_at).toLocaleDateString('pt-BR')} às{' '}
                              {new Date(analysis.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold tabular-nums ${
                              progressPercent === 100
                                ? 'bg-emerald-500/15 text-emerald-300'
                                : 'bg-indigo-500/15 text-indigo-200'
                            }`}
                          >
                            {progressPercent}%
                          </span>
                          <ChevronRight className="h-4 w-4 text-slate-500 transition group-hover:translate-x-0.5 group-hover:text-slate-300" aria-hidden="true" />
                        </div>
                      </div>

                      {/* Segmented progress bar */}
                      <div className="flex h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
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

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                        <span className="tabular-nums">
                          {completedItems} de {totalItems} itens verificados
                        </span>
                        <div className="flex items-center gap-2 tabular-nums">
                          {okCount > 0 && (
                            <span className="text-emerald-300">{okCount} OK</span>
                          )}
                          {divergentItemCount > 0 && (
                            <span className="text-red-300">{divergentItemCount} Div.</span>
                          )}
                        </div>
                      </div>
                    </Link>

                    <div className="flex items-start">
                      <button
                        type="button"
                        onClick={() => confirmDeleteAnalysis(analysis.id)}
                        disabled={deletingAnalysisId === analysis.id}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-red-900/40 bg-red-500/[0.06] text-red-300 transition hover:bg-red-500/15 active:scale-95 disabled:opacity-50"
                        aria-label={`Apagar análise ${analysis.file_name || analysis.id}`}
                        title="Apagar análise"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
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
                Deseja apagar esta análise e todos os itens vinculados? Essa ação não pode ser desfeita.
              </p>
              <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setAnalysisToDeleteId(null)}
                  disabled={!!deletingAnalysisId}
                  className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-white/[0.08] disabled:opacity-50 sm:min-h-[44px]"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleDeleteAnalysis}
                  disabled={!!deletingAnalysisId}
                  className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-red-500/30 bg-red-500/15 px-4 py-2.5 text-sm font-semibold text-red-200 hover:bg-red-500/25 disabled:opacity-50 sm:min-h-[44px]"
                >
                  {deletingAnalysisId ? 'Apagando...' : 'Confirmar exclusão'}
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      <BottomNav onUploadClick={triggerUpload} uploadDisabled={!!uploadStep || !!deletingAnalysisId} />
    </div>
  );
}

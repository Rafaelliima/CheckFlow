import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import AnalysisDetail, { sortAnalysisItems } from '../../src/pages/AnalysisDetail';
import { db } from '../../src/lib/db';

let blockerState: 'unblocked' | 'blocked' = 'unblocked';
const proceedMock = vi.fn();
const resetMock = vi.fn();
const beforeUnloadHandlers: ((event: BeforeUnloadEvent) => void)[] = [];

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...(actual as any),
    useParams: () => ({ id: '1' }),
    useBeforeUnload: vi.fn((handler: (event: BeforeUnloadEvent) => void) => {
      beforeUnloadHandlers.push(handler);
    }),
    useBlocker: vi.fn(() => ({
      state: blockerState,
      proceed: proceedMock,
      reset: resetMock,
    })),
  };
});

vi.mock('react-hot-toast', () => ({
  default: Object.assign(vi.fn(), {
    error: vi.fn(),
    success: vi.fn(),
  }),
}));

vi.mock('@react-pdf/renderer', () => ({
  PDFDownloadLink: ({ children }: any) => <div>{children({ loading: false })}</div>,
  Document: () => <div />,
  Page: () => <div />,
  Text: () => <div />,
  View: () => <div />,
  StyleSheet: { create: () => ({}) },
}));

describe('AnalysisDetail', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    blockerState = 'unblocked';
    beforeUnloadHandlers.length = 0;

    await db.analyses.clear();
    await db.analysis_items.clear();

    await db.analyses.add({
      id: '1',
      file_name: 'Análise 1',
      notes: 'Notas iniciais',
      created_at: '2026-03-21T10:00:00.000Z',
      updated_at: '2026-03-21T10:00:00.000Z',
    });

    await db.analysis_items.bulkAdd([
      {
        id: 'i2',
        analysis_id: '1',
        tag: 'T-02',
        descricao: 'Conferido',
        modelo: 'M2',
        patrimonio: 'P2',
        numero_serie: 'S2',
        status: 'OK',
        created_at: '2026-03-21T10:10:00.000Z',
        updated_at: '2026-03-21T10:10:00.000Z',
      },
      {
        id: 'i1',
        analysis_id: '1',
        tag: 'T-01',
        descricao: 'Desc',
        modelo: 'M1',
        patrimonio: 'P1',
        numero_serie: 'S1',
        status: 'Pendente',
        created_at: '2026-03-21T10:00:00.000Z',
        updated_at: '2026-03-21T10:00:00.000Z',
      },
      {
        id: 'i3',
        analysis_id: '1',
        tag: 'T-03',
        descricao: 'Problema',
        modelo: 'M3',
        patrimonio: 'P3',
        numero_serie: 'S3',
        status: 'Divergência',
        created_at: '2026-03-21T10:20:00.000Z',
        updated_at: '2026-03-21T10:20:00.000Z',
      },
    ]);
  });

  it('renderiza itens locais sem indicador de realtime', async () => {
    render(
      <BrowserRouter>
        <AnalysisDetail />
      </BrowserRouter>
    );

    const tagElements = await screen.findAllByText('T-01');
    expect(tagElements[0]).toBeInTheDocument();

    const descElements = await screen.findAllByText('Desc');
    expect(descElements[0]).toBeInTheDocument();

    expect(screen.queryByTestId('realtime-status-button')).not.toBeInTheDocument();
  });

  it('botão de editar status salva diretamente no IndexedDB local', async () => {
    render(
      <BrowserRouter>
        <AnalysisDetail />
      </BrowserRouter>
    );

    const okButtons = await screen.findAllByTitle('Marcar como OK');
    fireEvent.click(okButtons[0]);

    await waitFor(async () => {
      const updated = await db.analysis_items.get('i1');
      expect(updated?.status).toBe('OK');
    });
  });

  it('botão Exportar PDF está visível', async () => {
    render(
      <BrowserRouter>
        <AnalysisDetail />
      </BrowserRouter>
    );

    expect(await screen.findByText('Exportar PDF')).toBeInTheDocument();
  });

  it('campo notas gerais salva localmente ao clicar no botão', async () => {
    render(
      <BrowserRouter>
        <AnalysisDetail />
      </BrowserRouter>
    );

    const textarea = await screen.findByPlaceholderText('Observações gerais sobre esta análise...');
    fireEvent.change(textarea, { target: { value: 'Novas notas' } });

    const saveBtn = await screen.findByText('Salvar Notas');
    fireEvent.click(saveBtn);

    await waitFor(async () => {
      const updated = await db.analyses.get('1');
      expect(updated?.notes).toBe('Novas notas');
    });
  });

  it('filtra itens na barra de pesquisa', async () => {
    render(
      <BrowserRouter>
        <AnalysisDetail />
      </BrowserRouter>
    );

    const searchInput = await screen.findByPlaceholderText(/Buscar por tag/i);
    fireEvent.change(searchInput, { target: { value: 'Inexistente' } });

    const notFoundElements = await screen.findAllByText('Nenhum item encontrado para a busca.');
    expect(notFoundElements[0]).toBeInTheDocument();

    fireEvent.change(searchInput, { target: { value: 'T-01' } });
    const foundElements = await screen.findAllByText('T-01');
    expect(foundElements[0]).toBeInTheDocument();
  });

  it('bloqueia navegação com modal quando há edição não salva', async () => {
    blockerState = 'blocked';
    render(
      <BrowserRouter>
        <AnalysisDetail />
      </BrowserRouter>
    );

    expect(await screen.findByText('Sair sem salvar?')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Continuar editando' }));
    expect(resetMock).toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Sair sem salvar' }));
    expect(proceedMock).toHaveBeenCalled();
  });

  it('registra proteção beforeunload quando há alterações não salvas', async () => {
    render(
      <BrowserRouter>
        <AnalysisDetail />
      </BrowserRouter>
    );

    const textarea = await screen.findByPlaceholderText('Observações gerais sobre esta análise...');
    fireEvent.change(textarea, { target: { value: 'Alteração local não salva' } });

    const event = { preventDefault: vi.fn(), returnValue: undefined as string | undefined } as unknown as BeforeUnloadEvent;
    beforeUnloadHandlers[beforeUnloadHandlers.length - 1]?.(event);

    expect(event.preventDefault).toHaveBeenCalled();
    expect(event.returnValue).toBe('');
  });

  it('ordena itens com pendentes no topo e divergências por último', async () => {
    render(
      <BrowserRouter>
        <AnalysisDetail />
      </BrowserRouter>
    );

    await screen.findAllByText('T-01');
    const desktopRows = document.querySelectorAll('tbody tr');
    expect(within(desktopRows[0] as HTMLElement).getByText('T-01')).toBeInTheDocument();
    expect(within(desktopRows[1] as HTMLElement).getByText('T-02')).toBeInTheDocument();
    expect(within(desktopRows[2] as HTMLElement).getByText('T-03')).toBeInTheDocument();
  });

  it('reordena itens quando o status muda', () => {
    const reordered = sortAnalysisItems([
      { id: '1', analysis_id: 'a1', tag: 'T-01', descricao: 'A', patrimonio: 'P1', numero_serie: 'S1', status: 'OK', created_at: '2026-03-21T10:00:00.000Z', updated_at: '2026-03-21T10:00:00.000Z' },
      { id: '2', analysis_id: 'a1', tag: 'T-02', descricao: 'B', patrimonio: 'P2', numero_serie: 'S2', status: 'Pendente', created_at: '2026-03-21T09:00:00.000Z', updated_at: '2026-03-21T09:00:00.000Z' },
    ]);

    expect(reordered.map((item) => item.tag)).toEqual(['T-02', 'T-01']);

    const afterStatusChange = sortAnalysisItems(
      reordered.map((item) => (item.id === '1' ? { ...item, status: 'Pendente', updated_at: '2026-03-21T11:00:00.000Z' } : item))
    );

    expect(afterStatusChange.map((item) => item.tag)).toEqual(['T-01', 'T-02']);
  });

  it('expõe ações no menu mobile', async () => {
    render(
      <BrowserRouter>
        <AnalysisDetail />
      </BrowserRouter>
    );

    const menuButton = await screen.findByLabelText('Abrir menu');
    fireEvent.click(menuButton);

    expect(await screen.findByText('Baixar PDF')).toBeInTheDocument();
    const deleteLabels = await screen.findAllByText('Apagar análise');
    expect(deleteLabels[0]).toBeInTheDocument();
  });

  it('filtra itens pelos chips de status rápidos', async () => {
    render(
      <BrowserRouter>
        <AnalysisDetail />
      </BrowserRouter>
    );

    await screen.findAllByText('T-01');
    const filterGroup = screen.getByRole('group', { name: 'Filtrar itens por status' });
    fireEvent.click(within(filterGroup).getByRole('button', { name: /Divergência/i }));

    expect(screen.queryByText('T-01')).not.toBeInTheDocument();
    expect(screen.queryByText('T-02')).not.toBeInTheDocument();
    expect((await screen.findAllByText('T-03')).length).toBeGreaterThan(0);
  });
});

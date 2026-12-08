import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import Dashboard, { normalizeImportedItem } from '../../src/pages/Dashboard';
import { db } from '../../src/lib/db';
import { extractTextFromPDF } from '../../src/lib/pdf';
import { extractEquipmentFromText } from '../../src/lib/gemini';

vi.mock('../../src/lib/pdf', () => ({
  extractTextFromPDF: vi.fn(),
}));

vi.mock('../../src/lib/gemini', () => ({
  extractEquipmentFromText: vi.fn(),
  decodeHtmlEntities: (text: string) => {
    const doc = new DOMParser().parseFromString(text, 'text/html');
    return doc.documentElement.textContent ?? text;
  },
}));

describe('DashboardPage', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await db.analyses.clear();
    await db.analysis_items.clear();
    await db.analyses.add({
      id: '1',
      file_name: 'Análise 1',
      created_at: '2026-03-21T10:00:00.000Z',
      updated_at: '2026-03-21T10:00:00.000Z',
    });
  });

  it('lista análises locais sem exigir login', async () => {
    render(
      <BrowserRouter>
        <Dashboard />
      </BrowserRouter>
    );

    expect(await screen.findByText('Análise 1')).toBeInTheDocument();
    expect(screen.queryByText('Sair')).not.toBeInTheDocument();
  });

  it('navega para AnalysisDetail ao clicar', async () => {
    render(
      <BrowserRouter>
        <Dashboard />
      </BrowserRouter>
    );

    const link = await screen.findByText('Análise 1');
    expect(link.closest('a')).toHaveAttribute('href', '/analysis/1');
  });

  it('permite apagar uma análise existente e seus itens vinculados', async () => {
    await db.analysis_items.add({
      id: 'item-1',
      analysis_id: '1',
      tag: 'T-01',
      descricao: 'Monitor',
      modelo: 'M-1',
      patrimonio: 'P-1',
      numero_serie: 'NS-1',
      status: 'Pendente',
      created_at: '2026-03-21T10:00:00.000Z',
      updated_at: '2026-03-21T10:00:00.000Z',
    });

    render(
      <BrowserRouter>
        <Dashboard />
      </BrowserRouter>
    );

    const deleteButton = await screen.findByTitle('Apagar análise');
    fireEvent.click(deleteButton);
    fireEvent.click(await screen.findByRole('button', { name: 'Confirmar exclusão' }));

    await waitFor(async () => {
      expect(await db.analyses.get('1')).toBeUndefined();
      expect(await db.analysis_items.where('analysis_id').equals('1').count()).toBe(0);
    });
  });

  it('filtra análises localmente pela busca', async () => {
    await db.analyses.add({
      id: '2',
      file_name: 'Relatório Bloco B',
      created_at: '2026-03-21T11:00:00.000Z',
      updated_at: '2026-03-21T11:00:00.000Z',
    });

    render(
      <BrowserRouter>
        <Dashboard />
      </BrowserRouter>
    );

    expect(await screen.findByText('Relatório Bloco B')).toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText('Buscar análise...'), { target: { value: 'Bloco B' } });

    await waitFor(() => {
      expect(screen.getByText('Relatório Bloco B')).toBeInTheDocument();
      expect(screen.queryByText('Análise 1')).not.toBeInTheDocument();
    });
  });

  it('processa upload de PDF, extrai via IA e salva checklist localmente', async () => {
    vi.mocked(extractTextFromPDF).mockResolvedValue('Texto extraído do PDF');
    vi.mocked(extractEquipmentFromText).mockResolvedValue([
      {
        tag: 'TAG-99',
        descricao: 'Bomba de Infusão',
        modelo: 'BI-10',
        patrimonio: 'PAT-99',
        numero_serie: 'NS-99',
        status: 'Pendente',
      },
    ]);

    render(
      <BrowserRouter>
        <Dashboard />
      </BrowserRouter>
    );

    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    const pdfFile = new File(['%PDF-1.4'], 'ronda-uti.pdf', { type: 'application/pdf' });
    fireEvent.change(fileInput, { target: { files: [pdfFile] } });

    await waitFor(async () => {
      const analyses = await db.analyses.toArray();
      expect(analyses.some((a) => a.file_name === 'Análise PDF - ronda-uti.pdf')).toBe(true);
      const items = await db.analysis_items.toArray();
      expect(items).toHaveLength(1);
      expect(items[0]).toMatchObject({
        tag: 'TAG-99',
        descricao: 'Bomba de Infusão',
        status: 'Pendente',
      });
    }, { timeout: 3000 });
  });
});

it('normaliza importação mantendo patrimônio e número de série corretos', () => {
  expect(
    normalizeImportedItem({
      tag: 'T-01',
      descricao: 'Equipamento',
      modelo: 'M-01',
      patrimonio: 'NS-123',
      numero_serie: 'PAT-999',
    })
  ).toEqual({
    tag: 'T-01',
    descricao: 'Equipamento',
    modelo: 'M-01',
    patrimonio: 'NS-123',
    numero_serie: 'PAT-999',
  });
});

it('normaliza importação decodificando entidades HTML', () => {
  expect(
    normalizeImportedItem({
      tag: 'INFUS&Atilde;O',
      descricao: 'OTOSC&Oacute;PIO',
      modelo: 'TERMOHIGR&Ocirc;METRO',
      patrimonio: 'S&Eacute;RIE-02',
      numero_serie: 'PATRIM&Ocirc;NIO-01',
    })
  ).toEqual({
    tag: 'INFUSÃO',
    descricao: 'OTOSCÓPIO',
    modelo: 'TERMOHIGRÔMETRO',
    patrimonio: 'SÉRIE-02',
    numero_serie: 'PATRIMÔNIO-01',
  });
});

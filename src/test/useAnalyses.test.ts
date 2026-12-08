import { describe, it, expect, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { useAnalyses } from '../../src/hooks/useAnalyses';
import { db } from '../../src/lib/db';

describe('useAnalyses', () => {
  beforeEach(async () => {
    await db.analyses.clear();
    await db.analysis_items.clear();
  });

  it('carrega lista de análises locais', async () => {
    await db.analyses.add({
      id: '1',
      file_name: 'Test',
      created_at: '2026-03-21T10:00:00.000Z',
      updated_at: '2026-03-21T10:00:00.000Z',
    });

    const { result } = renderHook(() => useAnalyses());

    await waitFor(() => {
      expect(result.current.analyses.length).toBe(1);
    });
    expect(result.current.analyses[0].file_name).toBe('Test');
  });

  it('cria nova análise diretamente no IndexedDB', async () => {
    const { result } = renderHook(() => useAnalyses());

    const newAnalysis = await result.current.createAnalysis('New File');

    expect(newAnalysis).toBeDefined();
    expect(newAnalysis.file_name).toBe('New File');

    const stored = await db.analyses.get(newAnalysis.id);
    expect(stored?.file_name).toBe('New File');
  });

  it('atualiza análise diretamente no IndexedDB', async () => {
    await db.analyses.add({
      id: '1',
      file_name: 'Test',
      created_at: '2026-03-21T10:00:00.000Z',
      updated_at: '2026-03-21T10:00:00.000Z',
    });

    const { result } = renderHook(() => useAnalyses());

    await result.current.updateAnalysis('1', { file_name: 'Updated File' });

    const stored = await db.analyses.get('1');
    expect(stored?.file_name).toBe('Updated File');
  });

  it('deleta análise e seus itens no IndexedDB', async () => {
    await db.analyses.add({
      id: '1',
      file_name: 'Test',
      created_at: '2026-03-21T10:00:00.000Z',
      updated_at: '2026-03-21T10:00:00.000Z',
    });
    await db.analysis_items.add({
      id: 'item-1',
      analysis_id: '1',
      tag: 'T-1',
      descricao: 'Desc',
      modelo: 'M',
      patrimonio: 'P',
      numero_serie: 'NS',
      status: 'Pendente',
      created_at: '2026-03-21T10:00:00.000Z',
      updated_at: '2026-03-21T10:00:00.000Z',
    });

    const { result } = renderHook(() => useAnalyses());

    await result.current.deleteAnalysis('1');

    expect(await db.analyses.get('1')).toBeUndefined();
    expect(await db.analysis_items.where('analysis_id').equals('1').count()).toBe(0);
  });
});

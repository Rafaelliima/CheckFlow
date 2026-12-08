import { useLiveQuery } from 'dexie-react-hooks';
import { db, deleteAnalysisWithItems } from '../lib/db';
import { Analysis } from '../types';
import { addDebugLog } from '../lib/debug';

export function useAnalyses() {
  const analyses = useLiveQuery(async () => {
    addDebugLog('info', 'Carregando análises locais');

    try {
      const ans = await db.analyses.orderBy('created_at').reverse().toArray();
      const items = await db.analysis_items.toArray();
      return ans.map((a) => ({
        ...a,
        analysis_items: items.filter((i) => i.analysis_id === a.id),
      }));
    } catch (error) {
      addDebugLog('error', 'Falha ao carregar análises no IndexedDB', error);
      return [];
    }
  }, []) || [];

  const createAnalysis = async (fileName: string) => {
    const analysisId = crypto.randomUUID();
    const now = new Date().toISOString();

    const newAnalysis: Analysis = {
      id: analysisId,
      file_name: fileName,
      created_at: now,
      updated_at: now,
    };

    try {
      await db.analyses.put(newAnalysis);
      return newAnalysis;
    } catch (error) {
      addDebugLog('error', 'Falha ao criar análise', error);
      throw error;
    }
  };

  const updateAnalysis = async (id: string, updates: Partial<Analysis>) => {
    try {
      const analysis = await db.analyses.get(id);
      if (!analysis) return;

      const updatedAnalysis: Analysis = {
        ...analysis,
        ...updates,
        updated_at: new Date().toISOString(),
      };
      await db.analyses.put(updatedAnalysis);
    } catch (error) {
      addDebugLog('error', 'Falha ao atualizar análise', error);
      throw error;
    }
  };

  const deleteAnalysis = async (id: string) => {
    try {
      await deleteAnalysisWithItems(id);
    } catch (error) {
      addDebugLog('error', 'Falha ao excluir análise', error);
      throw error;
    }
  };

  return {
    analyses,
    createAnalysis,
    updateAnalysis,
    deleteAnalysis,
  };
}

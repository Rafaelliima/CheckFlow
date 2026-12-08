import Dexie, { Table } from 'dexie';
import { Analysis, AnalysisItem } from '../types';

export class RondaDB extends Dexie {
  analyses!: Table<Analysis, string>;
  analysis_items!: Table<AnalysisItem, string>;

  constructor() {
    super('RondaDB');
    this.version(1).stores({
      analyses: 'id, user_id, created_at',
      analysis_items: 'id, analysis_id, created_at',
      sync_queue: '++id, timestamp',
    });
    this.version(2).stores({
      analyses: 'id, user_id, created_at',
      analysis_items: 'id, analysis_id, created_at',
      sync_queue: '++id, timestamp',
      failed_operations: '++id, failedAt, table, recordId',
    });
    this.version(3).stores({
      analyses: 'id, user_id, created_at',
      analysis_items: 'id, analysis_id, status, created_at',
      sync_queue: '++id, timestamp',
      failed_operations: '++id, failedAt, table, recordId',
    });
    this.version(4).stores({
      analyses: 'id, user_id, created_at',
      analysis_items: 'id, analysis_id, status, created_at, found_in_analysis_id',
      sync_queue: '++id, timestamp',
      failed_operations: '++id, failedAt, table, recordId',
    });
    this.version(5).stores({
      analyses: 'id, created_at',
      analysis_items: 'id, analysis_id, status, created_at, found_in_analysis_id',
      sync_queue: null,
      failed_operations: null,
    });
  }
}

export const db = new RondaDB();

export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) {
    return false;
  }
  try {
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

export async function saveAnalysisWithItems(analysis: Analysis, items: AnalysisItem[]): Promise<void> {
  await db.transaction('rw', db.analyses, db.analysis_items, async () => {
    await db.analyses.put(analysis);
    if (items.length > 0) {
      await db.analysis_items.bulkPut(items);
    }
  });
}

export async function deleteAnalysisWithItems(analysisId: string): Promise<void> {
  await db.transaction('rw', db.analyses, db.analysis_items, async () => {
    await db.analysis_items.where('analysis_id').equals(analysisId).delete();
    await db.analyses.delete(analysisId);
  });
}

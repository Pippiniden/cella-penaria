import type { CellaDB } from '../data/db';
import { DATA_SCHEMA_VERSION, upgradeRecord } from '../data/migrations';
import { getDeviceId } from '../data/repos/settings';
import { SYNCED_STORES, type SyncedStore, type SyncMeta } from '../data/types';
import { mergeRecords } from './merge';

// JSON エクスポートとインポート。docs/spec.md > 同期仕様 > JSONエクスポートとインポート
// 形式は Drive に置く data.json と同じ（画像の本体は含まない）。

export interface DataFile {
  schemaVersion: number;
  writtenAt: number;
  writtenBy: string;
  records: Record<SyncedStore, SyncMeta[]>;
}

export async function exportData(db: CellaDB, now: number = Date.now()): Promise<DataFile> {
  const writtenBy = await getDeviceId(db);
  const records = {} as DataFile['records'];
  await db.transaction('r', [...SYNCED_STORES], async () => {
    for (const store of SYNCED_STORES) records[store] = await db.table<SyncMeta>(store).toArray();
  });
  return { schemaVersion: DATA_SCHEMA_VERSION, writtenAt: now, writtenBy, records };
}

const isRecord = (v: unknown): v is SyncMeta => {
  if (typeof v !== 'object' || v === null) return false;
  const r = v as Record<string, unknown>;
  return (
    typeof r.id === 'string' &&
    typeof r.updatedAt === 'number' &&
    typeof r.deviceId === 'string' &&
    (r.deletedAt === null || typeof r.deletedAt === 'number')
  );
};

/** ファイルの中身を確かめ、今の形式に揃える。使えないファイルなら理由つきのエラーを投げる */
export function parseDataFile(text: string): DataFile {
  let raw: Partial<DataFile> | null;
  try {
    raw = JSON.parse(text) as Partial<DataFile> | null;
  } catch {
    throw new Error('ファイルを読めませんでした。このアプリで書き出した JSON を選んでください');
  }
  if (typeof raw?.schemaVersion !== 'number' || typeof raw.records !== 'object' || raw.records === null) {
    throw new Error('このアプリで書き出したファイルではないようです');
  }
  if (raw.schemaVersion > DATA_SCHEMA_VERSION) {
    throw new Error('新しいバージョンのアプリで書き出したファイルです。アプリを更新してから取り込んでください');
  }
  const from = raw.schemaVersion;
  const records = {} as DataFile['records'];
  for (const store of SYNCED_STORES) {
    const rows: unknown = raw.records[store] ?? [];
    if (!Array.isArray(rows) || !rows.every(isRecord)) {
      throw new Error(`ファイルの中身が壊れています（${store}）`);
    }
    records[store] = rows.map((r) => upgradeRecord(store, { ...r }, from) as unknown as SyncMeta);
  }
  return {
    schemaVersion: DATA_SCHEMA_VERSION,
    writtenAt: raw.writtenAt ?? 0,
    writtenBy: raw.writtenBy ?? '',
    records,
  };
}

/** 既存のデータとマージする（上書きではない）。変わったレコードの数を返す */
export async function importData(db: CellaDB, file: DataFile): Promise<number> {
  let changed = 0;
  await db.transaction('rw', [...SYNCED_STORES], async () => {
    for (const store of SYNCED_STORES) {
      const table = db.table<SyncMeta>(store);
      const local = await table.toArray();
      const before = new Set(local);
      const updates = mergeRecords(local, file.records[store]).filter((r) => !before.has(r));
      changed += updates.length;
      await table.bulkPut(updates);
    }
  });
  return changed;
}

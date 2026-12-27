import type { ID, SyncMeta } from '../data/types';

// マージ規則。docs/spec.md > 同期仕様 > マージ規則
// 同期（フェーズ4）と JSON インポートの両方で使う。

/** 2つの同じレコードのうち、残す方。更新日時が新しい方、同じなら deviceId の大きい方 */
export function newer<T extends SyncMeta>(a: T, b: T): T {
  if (a.updatedAt !== b.updatedAt) return a.updatedAt > b.updatedAt ? a : b;
  return a.deviceId >= b.deviceId ? a : b;
}

/** レコード単位でマージする。片方にしかないものはそのまま採用する。論理削除も同じ規則で扱う */
export function mergeRecords<T extends SyncMeta>(local: T[], incoming: T[]): T[] {
  const result = new Map<ID, T>(local.map((r) => [r.id, r]));
  for (const r of incoming) {
    const mine = result.get(r.id);
    result.set(r.id, mine ? newer(mine, r) : r);
  }
  return [...result.values()];
}

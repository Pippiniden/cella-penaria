import { describe, expect, it } from 'vitest';
import type { SyncMeta } from '../../src/data/types';
import { mergeRecords } from '../../src/sync/merge';

const rec = (id: string, updatedAt: number, deviceId = 'a', deletedAt: number | null = null): SyncMeta => ({
  id,
  updatedAt,
  deviceId,
  deletedAt,
});

describe('mergeRecords', () => {
  it('更新日時の新しい方を採用し、片方にしかないものは残す', () => {
    const merged = mergeRecords([rec('x', 1), rec('mine', 1)], [rec('x', 2, 'b'), rec('theirs', 1)]);
    expect(merged.map((r) => [r.id, r.deviceId, r.updatedAt])).toEqual([
      ['x', 'b', 2],
      ['mine', 'a', 1],
      ['theirs', 'a', 1],
    ]);
  });

  it('同じ日時なら deviceId の大きい方。どちらから見ても結果は同じ', () => {
    const a = rec('x', 5, 'a');
    const b = rec('x', 5, 'b');
    expect(mergeRecords([a], [b])).toEqual([b]);
    expect(mergeRecords([b], [a])).toEqual([b]);
  });

  it('削除も新しければ伝わり、削除のあとに編集されていれば復活する', () => {
    expect(mergeRecords([rec('x', 1)], [rec('x', 2, 'b', 2)])[0]?.deletedAt).toBe(2);
    expect(mergeRecords([rec('x', 3)], [rec('x', 2, 'b', 2)])[0]?.deletedAt).toBeNull();
  });
});

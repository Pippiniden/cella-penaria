import { describe, expect, it } from 'vitest';
import { phrases } from '../../src/domain/phrases';

describe('見出しの区切り', () => {
  it('語の途中では区切らず、1文字の語は前につなぐ', () => {
    expect(phrases('鶏とほうれん草のクリーム煮')).toEqual(['鶏と', 'ほうれん草の', 'クリーム煮']);
  });
  it('つなげると元の文字に戻る', () => {
    for (const t of ['豚こまの生姜焼き', 'BLTサンド（全粒粉）', '麻婆豆腐', '']) expect(phrases(t).join('')).toBe(t);
  });
});

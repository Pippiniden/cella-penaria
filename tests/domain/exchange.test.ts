import { describe, expect, it } from 'vitest';
import { parseExchange } from '../../src/domain/exchange';

const stage = (over: object = {}) => ({
  title: '炒める',
  steps: [1],
  happening: '油に溶ける',
  effect: '',
  ifSkipped: '',
  confidence: 'high',
  confidenceNote: '',
  priority: null,
  shortcut: '',
  ...over,
});
const science = (over: object = {}) => ({
  conclusion: '',
  cautions: [],
  stages: [stage()],
  orderNote: '',
  sources: [],
  ...over,
});
const wrap = (o: object) => JSON.stringify({ format: 'cella-penaria', version: 1, ...o });
const recipe = (over: object = {}) => ({
  name: '炒めもの',
  servings: 2,
  steps: [{ text: '炒める', minutes: null }],
  ...over,
});

describe('parseExchange', () => {
  it('コードブロックや前後の説明文がついていても読める', () => {
    const json = wrap({ type: 'science', name: '炒めもの', science: science() });
    for (const text of [json, `分析しました。\n\n\`\`\`json\n${json}\n\`\`\`\n火加減が要です。`, `結果 ${json} 以上`]) {
      expect(parseExchange(text).ok).toBe(true);
    }
  });

  it('途中で切れた JSON や別の形式は、理由を返す', () => {
    const json = wrap({ type: 'recipe', recipe: recipe() });
    expect(parseExchange(json.slice(0, -5))).toMatchObject({ ok: false });
    expect(parseExchange('{"a":1}')).toMatchObject({ ok: false, errors: [expect.stringContaining('形式')] });
    expect(parseExchange('こんにちは')).toMatchObject({ ok: false });
  });

  it('新しい版の形式は、アプリの更新を促す', () => {
    const r = parseExchange(JSON.stringify({ format: 'cella-penaria', version: 2, type: 'recipe' }));
    expect(r).toMatchObject({ ok: false, errors: [expect.stringContaining('更新')] });
  });

  it('存在しない手順を指す工程はエラーにする', () => {
    const r = parseExchange(
      wrap({ type: 'recipe', recipe: recipe({ science: science({ stages: [stage({ steps: [1, 3] })] }) }) }),
    );
    expect(r).toMatchObject({ ok: false, errors: [expect.stringContaining('手順（3）')] });
  });

  it('必要な項目が抜けていたら、どこかを伝える', () => {
    const r = parseExchange(
      wrap({ type: 'science', name: 'x', science: science({ stages: [stage({ title: '', confidence: '?' })] }) }),
    );
    if (r.ok) throw new Error('エラーになるはず');
    expect(r.errors).toHaveLength(2);
    expect(r.errors[0]).toContain('工程1の title');
    expect(r.errors[1]).toContain('confidence');
  });

  it('確度は日本語でもよく、出典は http(s) のリンクだけを残す', () => {
    const r = parseExchange(
      wrap({
        type: 'science',
        name: 'x',
        science: science({
          stages: [stage({ confidence: '中' })],
          sources: [
            { title: '論文', url: 'https://example.com/a' },
            { title: '怪しい', url: 'javascript:alert(1)' },
          ],
        }),
      }),
    );
    if (!r.ok || r.data.type !== 'science') throw new Error('読めるはず');
    expect(r.data.science?.stages[0]?.confidence).toBe('medium');
    expect(r.data.science?.sources).toEqual([
      { title: '論文', url: 'https://example.com/a' },
      { title: '怪しい', url: '' },
    ]);
  });
});

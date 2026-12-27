import { describe, expect, it } from 'vitest';
import type { StockItem } from '../../src/data/types';
import { applyDeductions, planDeductions } from '../../src/domain/deduction';
import { buildKitchen } from '../../src/domain/kitchen';
import { byId, ingredient, line, part, recipe, slot, stock } from '../helpers/fixtures';

const today = '2026-12-27';
const master = [
  ingredient('卵'),
  ingredient('鶏肉'),
  ingredient('キャベツ'),
  ingredient('醤油', { tracking: 'quantity' }),
  ingredient('塩', { tracking: 'quantity' }),
  ingredient('生クリーム', { substitutes: [{ id: 'x', items: [{ ingredientId: '牛乳', amountText: '' }], note: '' }] }),
  ingredient('牛乳'),
];

function plan(rows: StockItem[], r = recipe('r'), k = 1, parts = byId([part('p', [])]), selection = {}) {
  return planDeductions({
    recipe: r,
    parts,
    selection,
    k,
    kitchen: buildKitchen(rows, master, today),
    stock: rows,
    trackingOf: (id) => master.find((i) => i.id === id)?.tracking ?? 'expiry',
  });
}

describe('planDeductions', () => {
  it('個数の在庫は、人数で換算した数を切り上げて初期値にする', () => {
    const r = recipe('r', { ingredients: [line('卵', { amount: 1, unit: '個' })] });
    expect(plan([stock('卵', { count: 6 })], r, 1.5)).toMatchObject([{ kind: 'count', used: 2, max: 6 }]);
    expect(plan([stock('卵', { count: 1 })], r, 3)).toMatchObject([{ used: 1, max: 1 }]);
  });

  it('個数で数えない単位なら1を初期値にし、状態で持つ在庫は「使い切った」にする', () => {
    const r = recipe('r', { ingredients: [line('卵', { amount: 100, unit: 'g' }), line('鶏肉', { amount: 300, unit: 'g' })] });
    expect(plan([stock('卵', { count: 6 }), stock('鶏肉')], r)).toMatchObject([
      { kind: 'count', used: 1 },
      { kind: 'level', after: 'used' },
    ]);
  });

  it('在庫に入れていない調味料は出さず、入れてあるものは今の残量から始める', () => {
    const r = recipe('r', { ingredients: [line('醤油'), line('塩')] });
    expect(plan([stock('醤油', { level: 'low' })], r)).toMatchObject([{ kind: 'quantity', ingredientId: '醤油', after: 'low' }]);
  });

  it('代用したときは、代わりに使った食材を減らす', () => {
    const r = recipe('r', { ingredients: [line('生クリーム')] });
    expect(plan([stock('牛乳')], r).map((d) => d.ingredientId)).toEqual(['牛乳']);
  });

  it('選んでいるパーツの食材も含める', () => {
    const r = recipe('r', { slots: [slot('s', ['p1', 'p2'])] });
    const parts = byId([part('p1', [line('卵')]), part('p2', [line('キャベツ')])]);
    expect(plan([stock('卵'), stock('キャベツ')], r, 1, parts, { s: 'p2' }).map((d) => d.ingredientId)).toEqual(['キャベツ']);
  });
});

describe('applyDeductions', () => {
  it('期限の早い在庫から順に減らし、0になったものは使い切りにする', () => {
    const rows = [
      stock('卵', { id: '新しい', count: 6, expiresOn: '2027-01-10' }),
      stock('卵', { id: '古い', count: 2, expiresOn: '2026-12-28' }),
    ];
    const [d] = plan(rows, recipe('r', { ingredients: [line('卵', { amount: 3, unit: '個' })] }));
    if (!d) throw new Error();
    expect(applyDeductions([d])).toMatchObject({ update: [{ id: '新しい', count: 5 }], finish: ['古い'] });
  });

  it('調味料を「少ない・ない」にしたら買い物リストへ。変わらなければ何もしない', () => {
    const item = stock('醤油');
    const q = (after: 'enough' | 'low' | 'none') =>
      applyDeductions([{ kind: 'quantity', ingredientId: '醤油', items: [item], after }]);
    expect(q('low')).toMatchObject({ update: [{ level: 'low' }], toShop: ['醤油'] });
    expect(q('enough')).toEqual({ update: [], finish: [], toShop: [] });
  });
});

import { describe, expect, it } from 'vitest';
import type { Substitute } from '../../src/data/types';
import { expandSelections, needsOf } from '../../src/domain/combinations';
import { buildKitchen } from '../../src/domain/kitchen';
import { judgeIngredient, matchRecipe } from '../../src/domain/matching';
import { lastCookedOn, sortRecipes, type Ranked } from '../../src/domain/ranking';
import { byId, ingredient, line, part, recipe, slot, stock } from '../helpers/fixtures';

const today = '2026-12-27';
const need = (ingredientId: string, optional = false) => ({ ingredientId, optional });
const sub = (id: string, ...items: string[]): Substitute => ({
  id,
  items: items.map((ingredientId) => ({ ingredientId, amountText: '' })),
  note: '',
});

describe('在庫の有無', () => {
  const master = [ingredient('卵'), ingredient('牛乳'), ingredient('醤油', { tracking: 'quantity' }), ingredient('塩', { tracking: 'quantity' })];
  const has = (rows: Parameters<typeof buildKitchen>[0]) => buildKitchen(rows, master, today).has;

  it('期限管理は、在庫が1つでもあれば「あり」。期限切れも含む', () => {
    expect(has([])('卵')).toBe(false);
    expect(has([stock('卵', { count: 0 }), stock('卵', { count: 2 })])('卵')).toBe(true);
    expect(has([stock('牛乳', { expiresOn: '2026-12-01' })])('牛乳')).toBe(true);
  });

  it('残量管理は、「ない」と明示されたときだけ「なし」', () => {
    expect(has([])('塩')).toBe(true);
    expect(has([stock('醤油', { level: 'low' })])('醤油')).toBe(true);
    expect(has([stock('醤油', { level: 'none' })])('醤油')).toBe(false);
  });

  it('作り置きは数えず、期限が近い食材を拾う', () => {
    const k = buildKitchen(
      [stock('卵', { kind: 'leftover', ingredientId: null, label: '卵焼き' }), stock('牛乳', { expiresOn: '2026-12-28' })],
      master,
      today,
    );
    expect(k.has('卵')).toBe(false);
    expect([...k.expiring]).toEqual(['牛乳']);
  });
});

describe('組み合わせの展開', () => {
  const r = recipe('r', {
    slots: [slot('a', ['a1', 'a2']), slot('b', ['b1', 'b2'], { defaultPartId: 'b2', allowNone: true })],
  });

  it('全スロットの組み合わせを、既定に近い順に並べる', () => {
    const all = expandSelections(r);
    expect(all).toHaveLength(6);
    expect(all[0]).toEqual({ a: 'a1', b: 'b2' });
    expect(all.at(-1)).toMatchObject({ a: 'a2' });
  });

  it('上限を超えたら、既定から遠いものを切る', () => {
    const cut = expandSelections(r, 4);
    expect(cut).toHaveLength(4);
    expect(cut[0]).toEqual({ a: 'a1', b: 'b2' });
  });

  it('同じ食材は1つにまとめ、どこかで必須なら必須', () => {
    const parts = byId([part('a1', [line('塩', { optional: true }), line('酢')])]);
    const x = recipe('x', { ingredients: [line('塩')], slots: [slot('a', ['a1'])] });
    expect(needsOf(x, parts, { a: 'a1' })).toEqual([need('塩'), need('酢')]);
  });
});

describe('在庫照合', () => {
  const master = [
    ingredient('生クリーム', { substitutes: [sub('1', '豆乳'), sub('2', '牛乳', 'バター')] }),
    ingredient('牛乳'),
    ingredient('バター'),
    ingredient('豆乳'),
    ingredient('鶏肉'),
  ];
  const kitchen = buildKitchen([stock('牛乳'), stock('バター'), stock('鶏肉')], master, today);
  const judge = (over: Parameters<typeof recipe>[1], n = need('生クリーム')) => judgeIngredient(n, recipe('r', over), kitchen);

  it('代用は、必要な食材が全部そろうルールだけを使う', () => {
    expect(judge({})).toMatchObject({ state: 'substitute', substitute: { id: '2' } });
  });

  it('レシピの上書きが、マスタの代用より優先される', () => {
    expect(judge({ overrides: [{ ingredientId: '生クリーム', rule: 'noSubstitute' }] }).state).toBe('missing');
    expect(judge({ overrides: [{ ingredientId: '生クリーム', rule: 'omittable' }] }).state).toBe('omittable');
    expect(
      judge({ overrides: [{ ingredientId: '生クリーム', rule: 'substitute', substitute: sub('x', '豆乳') }] }).state,
    ).toBe('missing');
    expect(judge({}, need('生クリーム', true)).state).toBe('omittable');
  });

  it('最も良い組み合わせを選び、作れる組み合わせを数える', () => {
    const parts = byId([part('クリーム', [line('生クリーム')]), part('豆乳ソース', [line('豆乳')]), part('バター醤油', [line('バター')])]);
    const r = recipe('r', { ingredients: [line('鶏肉')], slots: [slot('s', ['豆乳ソース', 'クリーム', 'バター醤油'])] });
    const m = matchRecipe(r, parts, kitchen);
    expect(m).toMatchObject({ status: 'ready', readyCount: 1, best: { selection: { s: 'バター醤油' } } });
  });

  it('同じ良さなら、既定の選択を選ぶ', () => {
    const parts = byId([part('a', []), part('b', [])]);
    const r = recipe('r', { slots: [slot('s', ['a', 'b'], { defaultPartId: 'b' })] });
    expect(matchRecipe(r, parts, kitchen).best.selection).toEqual({ s: 'b' });
  });
});

describe('おすすめ順', () => {
  const master = ['a', 'b', 'c'].map((n) => ingredient(n));
  const kitchen = buildKitchen([stock('a'), stock('b', { expiresOn: today })], master, today);
  const rank = (name: string, uses: string[], lastCooked: string | null = null): Ranked => {
    const r = recipe(name, { ingredients: uses.map((u) => line(u)) });
    return { recipe: r, match: matchRecipe(r, new Map(), kitchen), lastCooked };
  };
  const rows = [
    rank('足りない', ['a', 'c']),
    rank('最近作った', ['a'], '2026-12-20'),
    rank('前に作った', ['a'], '2026-11-01'),
    rank('期限が近い', ['a', 'b'], '2026-12-26'),
    rank('まだ作っていない', ['a']),
  ];
  const names = (key: Parameters<typeof sortRecipes>[1]) => sortRecipes(rows, key).map((r) => r.recipe.name);

  it('作れるもの → 期限が近い食材を使うもの → しばらく作っていないもの', () => {
    expect(names('recommended')).toEqual(['期限が近い', 'まだ作っていない', '前に作った', '最近作った', '足りない']);
  });

  it('最近作っていない順は、作った日だけで並べる', () => {
    expect(names('notRecent').slice(2)).toEqual(['前に作った', '最近作った', '期限が近い']);
  });

  it('最後に作った日は、履歴の中で一番新しい日', () => {
    const log = (cookedOn: string) => ({ recipeId: 'x', cookedOn }) as Parameters<typeof lastCookedOn>[0][number];
    expect(lastCookedOn([log('2026-12-02'), log('2026-12-10'), log('2026-11-01')]).get('x')).toBe('2026-12-10');
  });
});

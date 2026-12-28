import { describe, expect, it } from 'vitest';
import { composeRecipe } from '../../src/domain/compose';
import { selectedParts } from '../../src/domain/combinations';
import { buildKitchen, onHandNames } from '../../src/domain/kitchen';
import { partForRecipe } from '../../src/domain/scaling';
import { swapChoices, swappableParts } from '../../src/domain/swap';
import { byId, ingredient, line, part, recipe, slot, stock } from '../helpers/fixtures';

const TODAY = '2026-12-29';
const ingredients = [
  ingredient('クリーム', { substitutes: [{ id: 'x', items: [{ ingredientId: '牛乳', amountText: '' }], note: '' }] }),
  ingredient('牛乳'),
  ingredient('トマト'),
  ingredient('バター'),
  ingredient('塩', { tracking: 'quantity' }),
  ingredient('ケッパー', { tracking: 'quantity' }),
  ingredient('醤油', { tracking: 'quantity' }),
];
const kitchen = buildKitchen(
  [stock('牛乳'), stock('トマト', { expiresOn: TODAY }), stock('醤油')],
  ingredients,
  TODAY,
);
const parts = byId([
  part('バターソース', [line('バター'), line('塩')]),
  part('ケッパーソース', [line('ケッパー')]),
  part('クリームソース', [line('クリーム')]),
  part('トマトソース', [line('トマト'), line('塩'), line('ケッパー', { optional: true })]),
  part('醤油だれ', [line('醤油')]),
  part('パン粉', [], { kind: 'トッピング' }),
]);

describe('入れ替えの候補', () => {
  const s = slot('ソース', ['バターソース']);
  const r = recipe('ソテー', { slots: [s] });
  const choices = swapChoices(r, s, parts, kitchen, new Set(['塩']));

  it('登録していないものも含めて、同じ種類のパーツだけを出す', () => {
    expect(swappableParts(s, parts).map((p) => p.id)).not.toContain('パン粉');
    expect(choices.filter((c) => c.registered).map((c) => c.part.id)).toEqual(['バターソース']);
    expect(choices).toHaveLength(5);
  });

  it('スロットの名前が種類と違っても、登録した選択肢の種類でそろえる', () => {
    expect(swappableParts(slot('仕上げ', ['バターソース']), parts)).toHaveLength(5);
  });

  it('作りやすい順に並べ、同じなら期限が近い食材を使うものを先にする', () => {
    expect(choices.map((c) => [c.part.id, c.group])).toEqual([
      ['トマトソース', 'ready'],
      ['醤油だれ', 'ready'],
      ['クリームソース', 'substitute'],
      ['ケッパーソース', 'check'],
      ['バターソース', 'missing'],
    ]);
  });

  it('在庫に登録がない残量管理の食材は、確かめるものとして出す。塩のような常備品と、なくてもよいものは出さない', () => {
    const of = (id: string) => choices.find((c) => c.part.id === id);
    expect(of('ケッパーソース')?.unlisted).toEqual(['ケッパー']);
    expect(of('トマトソース')).toMatchObject({ unlisted: [], expiring: ['トマト'] });
    expect(of('バターソース')).toMatchObject({ missing: ['バター'], unlisted: [] });
  });
});

describe('パーツの人数の換算', () => {
  const sauce = part('ソース', [line('バター', { displayText: '20g', amount: 20, unit: 'g' }), line('塩', { displayText: '少々' })], {
    servings: 2,
  });

  it('レシピの人数に合わせる。少々は変えない', () => {
    expect(partForRecipe(sauce, { servings: 4 }).ingredients.map((l) => [l.amount, l.displayText])).toEqual([
      [40, '40g'],
      [null, '少々'],
    ]);
  });

  it('同じ人数か、人数が決まっていなければ、そのまま使う', () => {
    expect(partForRecipe(sauce, { servings: 2 })).toBe(sauce);
    const old = { ...sauce, servings: null };
    expect(partForRecipe(old, { servings: 4 })).toBe(old);
  });

  it('材料の一覧にも、在庫の減算に使う材料にも効く', () => {
    const s = slot('s', ['ソース']);
    const r = recipe('ソテー', { servings: 4, slots: [s] });
    const map = byId([sauce]);
    expect(composeRecipe(r, map, { s: 'ソース' }).ingredients[0]?.lines[0]?.amount).toBe(40);
    expect(selectedParts(r, map, { s: 'ソース' })[0]?.ingredients[0]?.amount).toBe(40);
  });
});

it('家にあるものの名前は、使い切ったもの・作り置き・マスタにないものを除いて重複なく並べる', () => {
  const rows = [
    stock('トマト'),
    stock('トマト', { id: 's2' }),
    stock('牛乳', { count: 0 }),
    stock('醤油', { level: 'none' }),
    stock('カレー', { kind: 'leftover', ingredientId: null, label: 'カレー' }),
    stock('バター'),
    stock('マスタにない食材'),
  ];
  expect(onHandNames(rows, byId(ingredients))).toEqual(['トマト', 'バター']);
});

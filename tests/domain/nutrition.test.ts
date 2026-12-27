import { describe, expect, it } from 'vitest';
import foodsJson from '../../public/foods.json?raw';
import { catalog } from '../../src/data/catalog';
import { foodLinks } from '../../src/data/food-links';
import type { FoodTable } from '../../src/data/types';
import { indexFoods, searchFoods } from '../../src/domain/food-search';
import { findIngredient, ingredientNames } from '../../src/domain/ingredients';
import { calcNutrition, foodLabel, gramsOf, linkOf } from '../../src/domain/nutrition';
import { ingredient, line } from '../helpers/fixtures';

const table = JSON.parse(foodsJson) as FoodTable;
const foods = new Map(table.foods.map((f) => [f.code, f]));
const byName = new Map(catalog.map((i) => [i.name, i]));
const link = (name: string) => linkOf(byName.get(name)!, catalog, foodLinks);
const grams = (name: string, amount: number, unit: string | null) => {
  const l = link(name);
  return gramsOf(amount, unit, l, foods.get(l.code ?? '')!);
};
const linkFor = (id: string) => linkOf(catalog.find((i) => i.id === id) ?? ingredient(id), catalog, foodLinks);
const use = (name: string, amount: number | null, unit: string | null) =>
  line(byName.get(name)!.id, { amount, unit });

describe('成分表との対応', () => {
  it('カタログの食材はすべて対応が決まっていて、その食品が同梱されている', () => {
    const none = catalog.filter((i) => {
      const l = foodLinks.get(i.id);
      return !l || (!l.zero && !foods.has(l.code ?? ''));
    });
    expect(none.map((i) => i.name)).toEqual([]);
  });
  it('対応表に、カタログにない ID や数でない重さがない', () => {
    const ids = new Set(catalog.map((i) => i.id));
    expect([...foodLinks.keys()].filter((id) => !ids.has(id))).toEqual([]);
    expect([...foodLinks.values()].flatMap((l) => l.units).filter((u) => !(u.grams > 0))).toEqual([]);
  });
  it('自分で登録した食材（ID が違う）は名前で探し、マスタの設定があればそちらを使う', () => {
    const mine = ingredient('abc', { name: '牛挽肉' });
    expect(linkOf(mine, catalog, foodLinks).code).toBe('11089');
    const changed = { ...mine, foodCode: '11163', unitConversions: [{ unit: 'パック', grams: 200 }] };
    expect(linkOf(changed, catalog, foodLinks)).toMatchObject({ code: '11163', units: [{ unit: 'パック', grams: 200 }] });
    expect(linkOf(ingredient('x', { name: 'なぞの食材' }), catalog, foodLinks).code).toBeNull();
  });
});

describe('成分表の食品をさがす', () => {
  const index = indexFoods(table.foods);
  const find = (q: string) =>
    searchFoods(q, index, (w) => {
      const same = findIngredient(w, catalog);
      return same ? ingredientNames(same) : [];
    }).map(foodLabel);
  it('別名と、漢字の動物名で見つかる', () => {
    expect(find('長ねぎ')[0]).toBe('根深ねぎ 葉 軟白 生');
    expect(find('豚ひき肉')[0]).toBe('ぶた ［ひき肉］ 生');
    // ハムや、赤身だけ・脂身だけより先に、買ってきたままの形
    expect(find('豚ロース肉')[0]).toMatch(/ロース 脂身つき 生$/);
    expect(find('鶏もも肉').slice(0, 9).join()).toContain('［若どり・主品目］ もも 皮つき 生');
    expect(find('人参').join()).toContain('にんじん 根 皮なし 生');
  });
  it('空白で区切った言葉をすべて含むものに絞る', () => {
    const r = find('豚 ロース 生');
    expect(r.length).toBeGreaterThan(3);
    expect(r.every((l) => /ぶた/.test(l) && /ロース/.test(l))).toBe(true);
    expect(find('')).toEqual([]);
    expect(find('ぜったいにない食品')).toEqual([]);
  });
});

describe('重さへの換算', () => {
  it('g はそのまま、決めてある単位はその重さ、液体の大さじは成分表の100mlの重さから', () => {
    expect(grams('絹ごし豆腐', 400, 'g')).toBe(400);
    expect(grams('長ねぎ', 0.5, '本')).toBe(45);
    expect(grams('醤油', 1, '大さじ')).toBe(18);
    expect(grams('豆板醤', 2, '大さじ')).toBeCloseTo(33.9);
    expect(grams('牛乳', 1, 'カップ')).toBeCloseTo(206.4);
  });
  it('顆粒だしを ml で書いてあれば、粉の重さにしない', () => {
    expect(grams('鶏ガラスープの素', 1, '小さじ')).toBe(3);
    expect(grams('鶏ガラスープの素', 250, 'ml')).toBeNull();
    expect(grams('顆粒だし', 200, 'ml')).toBeNull();
    expect(grams('顆粒だし', 1, '小さじ')).toBeCloseTo(3.2);
    expect(grams('だし汁', 200, 'ml')).toBe(200);
  });
  it('あさりは殻つきで量る', () => expect(grams('あさり', 200, 'g')).toBe(80));
  it('知らない単位は分からない', () => expect(grams('絹ごし豆腐', 1, '本')).toBeNull());
});

describe('1人分の栄養', () => {
  it('合計を人数で割り、入れられなかったものは理由を残す', () => {
    const r = calcNutrition(
      [use('絹ごし豆腐', 400, 'g'), use('醤油', 1, '大さじ'), use('塩', null, null), use('水', 200, 'ml'), line('謎の食材', { amount: 1, unit: '個' })],
      2,
      linkFor,
      foods,
    );
    // 豆腐 56×4÷2＝112、醤油 76×0.18÷2＝6.84
    expect(r.total.kcal).toBeCloseTo(118.84);
    expect(r.total.salt).toBeCloseTo((14.5 * 0.18) / 2);
    expect(r.skipped.map((s) => s.reason)).toEqual(['noAmount', 'noFood']);
  });
  it('食品名は分類の見出しを外して見せる', () => {
    expect(foodLabel(foods.get('17007')!)).toBe('こいくちしょうゆ');
    expect(foodLabel(foods.get('11089')!)).toBe('うし ［ひき肉］ 生');
    expect(foodLabel(foods.get('11176')!)).toBe('ぶた ［ハム類］ ロースハム');
  });
});

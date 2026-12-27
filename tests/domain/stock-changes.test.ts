import { describe, expect, it } from 'vitest';
import { catalog } from '../../src/data/catalog';
import { seedCategories, seedLocations } from '../../src/data/seed';
import type { Ingredient, ShoppingItem, StockItem } from '../../src/data/types';
import { findIngredient, ingredientNames, withCatalog } from '../../src/domain/ingredients';
import { toKey } from '../../src/domain/normalize';
import { groupShopping, shoppingText } from '../../src/domain/shopping-order';
import { addStock, defaultStockInput, frequentIngredientIds } from '../../src/domain/stock-changes';

const today = '2026-12-27';
const pick = (name: string): Ingredient => {
  const i = findIngredient(name, catalog);
  if (!i) throw new Error(name);
  return i;
};

describe('食材カタログ', () => {
  it('ID と名前（別名を含む）が重複せず、カテゴリと保管場所が実在する', () => {
    expect(new Set(catalog.map((i) => i.id)).size).toBe(catalog.length);
    const keys = catalog.flatMap((i) => [...new Set(ingredientNames(i).map(toKey))]);
    expect(keys.filter((k, i) => keys.indexOf(k) !== i)).toEqual([]);
    for (const i of catalog) {
      expect(seedCategories.some((c) => c.id === i.categoryId), i.name).toBe(true);
      expect(seedLocations.some((l) => l.id === i.defaultLocationId), i.name).toBe(true);
    }
  });

  it('登録済みの食材と同じ名前・ID のものは候補に出さない', () => {
    const mine = { ...pick('卵'), id: 'my-egg', name: 'たまご', aliases: ['卵'] };
    const renamed = { ...pick('牛乳'), name: '低脂肪乳' };
    const names = withCatalog([mine, renamed], catalog).map((i) => i.name);
    expect(names).not.toContain('卵');
    expect(names).not.toContain('牛乳');
    expect(names).toContain('絹ごし豆腐');
  });
});

describe('在庫への追加', () => {
  it('期限管理は期限目安から期限が入り、買うたびに別の在庫になる', () => {
    const chicken = pick('とりもも');
    const input = defaultStockInput(chicken, today);
    expect(input).toMatchObject({ expiresOn: '2026-12-29', locationId: 'loc-fridge' });
    const a = addStock(chicken, input, [], 'a', today);
    expect(addStock(chicken, input, [a], 'b', today).id).toBe('b');
  });

  it('残量管理は1食材1件で、買い足すと「ある」に戻る', () => {
    const soy = pick('しょうゆ');
    const low: StockItem = { ...addStock(soy, defaultStockInput(soy, today), [], 'a', today), level: 'low' };
    expect(addStock(soy, defaultStockInput(soy, today), [low], 'b', today)).toMatchObject({ id: 'a', level: 'enough' });
  });

  it('よく使う食材は、直近30日の追加回数の多い順', () => {
    const at = (ingredientId: string, addedOn: string) =>
      ({ ingredientId, addedOn }) as StockItem;
    expect(
      frequentIngredientIds(
        [
          at('old', '2026-11-01'),
          at('milk', '2026-12-01'),
          at('egg', '2026-12-10'),
          at('egg', '2026-12-20'),
          at('tofu', '2026-12-25'),
        ],
        today,
      ),
    ).toEqual(['egg', 'tofu', 'milk']);
  });
});

describe('買い物リスト', () => {
  const item = (id: string, over: Partial<ShoppingItem>): ShoppingItem => ({
    id,
    updatedAt: 0,
    deletedAt: null,
    deviceId: '',
    ingredientId: null,
    freeText: null,
    source: 'manual',
    sourceRecipeId: null,
    checked: false,
    addedAt: 0,
    ...over,
  });
  const items = [
    item('1', { freeText: 'ラップ', addedAt: 1 }),
    item('2', { ingredientId: 'ing-milk', addedAt: 2 }),
    item('3', { ingredientId: 'ing-onion', addedAt: 3 }),
    item('4', { ingredientId: 'ing-carrot', addedAt: 0, checked: true }),
  ];
  const groups = groupShopping(items, new Map(catalog.map((i) => [i.id, i])), seedCategories);

  it('売り場の順にまとめ、同じ売り場は追加した順。食材でないものは「その他」', () => {
    expect(groups.map((g) => [g.name, g.items.map((i) => i.id)])).toEqual([
      ['野菜', ['4', '3']],
      ['乳製品', ['2']],
      ['その他', ['1']],
    ]);
  });

  it('共有するのは、まだ買っていないものだけ', () => {
    expect(shoppingText(groups, (i) => i.freeText ?? i.ingredientId ?? '')).toBe('・ing-onion\n・ing-milk\n・ラップ');
  });
});

import { config } from '../config';
import type { DateStr, ID, Ingredient, StockItem } from '../data/types';
import { addDays, diffDays } from './date';
import { defaultExpiresOn } from './expiry';

// 在庫の作り方・増やし方。docs/spec.md > ロジック仕様 > 在庫への追加

export type StockInput = Pick<StockItem, 'locationId' | 'count' | 'level' | 'expiresOn'>;

/** 食材マスタの既定値から作る、追加シートの初期値 */
export function defaultStockInput(ingredient: Ingredient, today: DateStr): StockInput {
  return {
    locationId: ingredient.defaultLocationId,
    count: null,
    level: 'enough',
    expiresOn: ingredient.tracking === 'expiry' ? defaultExpiresOn(ingredient.shelfLifeDays, today) : null,
  };
}

/**
 * 追加する在庫のレコード。
 * 期限管理は買うたびに別の在庫にする（期限が違うため）。残量管理は1食材1件で、既にあれば状態だけを変える。
 */
export function addStock(
  ingredient: Ingredient,
  input: StockInput,
  aliveStock: StockItem[],
  id: ID,
  today: DateStr,
): StockItem {
  const same =
    ingredient.tracking === 'quantity' ? aliveStock.find((s) => s.ingredientId === ingredient.id) : undefined;
  if (same) return { ...same, ...input, addedOn: today };
  return {
    id,
    updatedAt: 0,
    deletedAt: null,
    deviceId: '',
    kind: 'ingredient',
    ingredientId: ingredient.id,
    label: null,
    sourceRecipeId: null,
    addedOn: today,
    endReason: null,
    ...input,
  };
}

/** よく使う食材。直近の追加回数の多い順（同数なら最近追加した順）。使い終わった在庫も数える */
export function frequentIngredientIds(allStock: StockItem[], today: DateStr): ID[] {
  const { days, limit } = config.frequentIngredients;
  const since = addDays(today, -days);
  const stats = new Map<ID, { count: number; last: DateStr }>();
  for (const s of allStock) {
    if (s.ingredientId === null || diffDays(since, s.addedOn) < 0) continue;
    const cur = stats.get(s.ingredientId) ?? { count: 0, last: s.addedOn };
    stats.set(s.ingredientId, {
      count: cur.count + 1,
      last: s.addedOn > cur.last ? s.addedOn : cur.last,
    });
  }
  return [...stats.entries()]
    .sort(([, a], [, b]) => b.count - a.count || b.last.localeCompare(a.last))
    .slice(0, limit)
    .map(([id]) => id);
}

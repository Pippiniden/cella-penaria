import type { DateStr, ID, IngredientLine, Level, Part, Recipe, StockItem, TrackingType } from '../data/types';
import { needsOf, selectedParts } from './combinations';
import type { Selection } from './compose';
import { isAvailable, type Kitchen } from './kitchen';
import { judgeIngredient } from './matching';

// 作ったときの在庫減算。docs/spec.md > ロジック仕様 > 作ったときの在庫減算

export type Deduction =
  /** 個数で持つ在庫。使った数 */
  | { kind: 'count'; ingredientId: ID; items: StockItem[]; used: number; max: number }
  /** 状態で持つ在庫。使い切った／少し残った／変わらない */
  | { kind: 'level'; ingredientId: ID; items: StockItem[]; after: 'used' | 'low' | 'keep' }
  /** 残量管理。変わらない／少ない／ない */
  | { kind: 'quantity'; ingredientId: ID; items: StockItem[]; after: Level };

const PIECE_UNITS = ['個', '本', '枚', '玉', '片', 'かけ', '束', '丁', '袋', '缶', 'パック', '切れ', '株', '房', '尾', '匹'];

/** 使った在庫と、減らし方の初期値。代用した食材は、代用に使った食材の側を減らす */
export function planDeductions(args: {
  recipe: Recipe;
  parts: Map<ID, Part>;
  selection: Selection;
  /** 人数の倍率 */
  k: number;
  kitchen: Kitchen;
  /** 論理削除を除いた在庫 */
  stock: StockItem[];
  trackingOf: (id: ID) => TrackingType;
}): Deduction[] {
  const { recipe, parts, selection, k, kitchen, stock, trackingOf } = args;
  const lines = [...recipe.ingredients, ...selectedParts(recipe, parts, selection).flatMap((p) => p.ingredients)];

  const used = needsOf(recipe, parts, selection).flatMap((need): { id: ID; lines: IngredientLine[] }[] => {
    const j = judgeIngredient(need, recipe, kitchen);
    if (j.state === 'have') {
      return [{ id: need.ingredientId, lines: lines.filter((l) => l.ingredientId === need.ingredientId) }];
    }
    return j.state === 'substitute' ? j.substitute.items.map((i) => ({ id: i.ingredientId, lines: [] })) : [];
  });

  const seen = new Set<ID>();
  return used.flatMap(({ id, lines: own }): Deduction[] => {
    if (seen.has(id)) return [];
    seen.add(id);
    // 期限の早いものから使う
    const items = stock
      .filter((s) => s.kind === 'ingredient' && s.ingredientId === id && isAvailable(s))
      .sort((a, b) => (a.expiresOn ?? '9999').localeCompare(b.expiresOn ?? '9999'));
    const first = items[0];
    if (!first) return [];
    if (trackingOf(id) === 'quantity') {
      return [{ kind: 'quantity', ingredientId: id, items: [first], after: first.level }];
    }
    if (first.count === null) return [{ kind: 'level', ingredientId: id, items: [first], after: 'used' }];

    const counted = items.filter((s) => s.count !== null);
    const max = counted.reduce((n, s) => n + (s.count ?? 0), 0);
    const amounts = own.filter((l) => l.amount !== null && PIECE_UNITS.includes(l.unit ?? ''));
    const total = amounts.reduce((n, l) => n + (l.amount ?? 0) * k, 0);
    const initial = amounts.length > 0 ? Math.ceil(total - 1e-9) : 1;
    return [{ kind: 'count', ingredientId: id, items: counted, used: Math.min(max, Math.max(1, initial)), max }];
  });
}

export interface DeductionResult {
  /** 書き換える在庫 */
  update: StockItem[];
  /** 使い切った在庫 */
  finish: ID[];
  /** 買い物リストに足す食材（少ない・ないにした残量管理の食材） */
  toShop: ID[];
}

export function applyDeductions(plan: Deduction[]): DeductionResult {
  const result: DeductionResult = { update: [], finish: [], toShop: [] };
  for (const d of plan) {
    const first = d.items[0];
    if (!first) continue;
    if (d.kind === 'count') {
      let rest = d.used;
      for (const item of d.items) {
        if (rest <= 0) break;
        const take = Math.min(rest, item.count ?? 0);
        rest -= take;
        const left = (item.count ?? 0) - take;
        if (left > 0) result.update.push({ ...item, count: left });
        else result.finish.push(item.id);
      }
    } else if (d.kind === 'level') {
      if (d.after === 'used') result.finish.push(first.id);
      else if (d.after === 'low' && first.level !== 'low') result.update.push({ ...first, level: 'low' });
    } else {
      if (d.after !== first.level) result.update.push({ ...first, level: d.after });
      if (d.after !== 'enough' && d.after !== first.level) result.toShop.push(d.ingredientId);
    }
  }
  return result;
}

/** 作り置きの在庫 */
export function leftoverStock(
  id: ID,
  recipe: Recipe,
  locationId: ID,
  expiresOn: DateStr | null,
  today: DateStr,
): StockItem {
  return {
    id,
    updatedAt: 0,
    deletedAt: null,
    deviceId: '',
    kind: 'leftover',
    ingredientId: null,
    label: recipe.name,
    sourceRecipeId: recipe.id,
    locationId,
    count: null,
    level: 'enough',
    expiresOn,
    addedOn: today,
    endReason: null,
  };
}

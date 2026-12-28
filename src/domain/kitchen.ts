import type { DateStr, ID, Ingredient, StockItem, Substitute } from '../data/types';
import { isExpiringSoon } from './expiry';

// 在庫の有無。docs/spec.md > ロジック仕様 > 在庫の有無
// 照合・おすすめ順・減算が使う「今の台所の状態」をまとめて作る。

export interface Kitchen {
  /** その食材があるか */
  has: (ingredientId: ID) => boolean;
  /** 在庫に登録があるか（「ない」と付けたものも含む）。登録がない残量管理の食材は、has が true でも確かではない */
  listed: (ingredientId: ID) => boolean;
  /** 食材マスタの代用ルール */
  substitutesOf: (ingredientId: ID) => Substitute[];
  /** 期限が近い（期限切れ・今日・明日）在庫のある食材 */
  expiring: Set<ID>;
}

/** 在庫1件が「ある」に数えられるか */
export function isAvailable(item: StockItem): boolean {
  return item.count !== null ? item.count >= 1 : item.level !== 'none';
}

/** stock と ingredients は、論理削除を除いたもの */
export function buildKitchen(stock: StockItem[], ingredients: Ingredient[], today: DateStr): Kitchen {
  const byId = new Map(ingredients.map((i) => [i.id, i]));
  const rows = new Map<ID, StockItem[]>();
  for (const s of stock) {
    // 作り置きは照合に使わない
    if (s.kind !== 'ingredient' || s.ingredientId === null) continue;
    rows.set(s.ingredientId, [...(rows.get(s.ingredientId) ?? []), s]);
  }
  const expiring = new Set<ID>();
  for (const [id, items] of rows) {
    if (items.some((s) => isAvailable(s) && isExpiringSoon(s.expiresOn, today))) expiring.add(id);
  }
  return {
    has: (id) => {
      const items = rows.get(id);
      // 残量管理は「ない」と明示されたときだけ不足扱い。在庫に入れていなければ「ある」とみなす
      if (!items) return byId.get(id)?.tracking === 'quantity';
      return items.some(isAvailable);
    },
    listed: (id) => rows.has(id),
    substitutesOf: (id) => byId.get(id)?.substitutes ?? [],
    expiring,
  };
}

/** 家にある食材の名前（重複なし、五十音順）。Claude への依頼文に添える。引数はどちらも、論理削除を除いたもの */
export function onHandNames(stock: StockItem[], ingredients: Map<ID, Ingredient>): string[] {
  const ids = stock.flatMap((s) => (s.kind === 'ingredient' && s.ingredientId !== null && isAvailable(s) ? [s.ingredientId] : []));
  return [...new Set(ids)].flatMap((id) => ingredients.get(id)?.name ?? []).sort((a, b) => a.localeCompare(b, 'ja'));
}

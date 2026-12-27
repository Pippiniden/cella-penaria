import { db } from '../../data/db';
import { alive, newId } from '../../data/repos/base';
import { commit, type Change, type Undo } from '../../data/repos/commit';
import type { Ingredient, ShoppingItem } from '../../data/types';
import { todayStr } from '../../domain/date';
import { addStock, defaultStockInput, type StockInput } from '../../domain/stock-changes';

// 画面の操作を、ロジック（domain）と保存（data）につなぐ。

/** まだ登録していない食材（カタログ・新規）なら、マスタへの登録も一緒に行う */
export async function registrations(ingredients: Ingredient[]): Promise<Change[]> {
  const unique = [...new Map(ingredients.map((i) => [i.id, i])).values()];
  const current = await db.ingredients.bulkGet(unique.map((i) => i.id));
  return unique.flatMap((i, n): Change[] => {
    const row = current[n];
    return row && row.deletedAt === null ? [] : [{ store: 'ingredients', put: i }];
  });
}

export async function addToStock(entries: { ingredient: Ingredient; input?: StockInput }[]): Promise<Undo> {
  const today = todayStr();
  const current = alive(await db.stock.toArray());
  const changes: Change[] = await registrations(entries.map((e) => e.ingredient));
  for (const { ingredient, input } of entries) {
    const put = addStock(ingredient, input ?? defaultStockInput(ingredient, today), current, newId(), today);
    changes.push({ store: 'stock', put });
  }
  return commit(db, changes);
}

export type ShoppingEntry = { ingredient: Ingredient } | { freeText: string };

/** 買い物リストに追加する。既に載っている食材は増やさない（チェック済みなら外す） */
export async function addToShopping(
  entries: ShoppingEntry[],
  source: ShoppingItem['source'],
  sourceRecipeId: string | null = null,
): Promise<{ undo: Undo; added: number }> {
  const current = alive(await db.shopping.toArray());
  const now = Date.now();
  const changes: Change[] = await registrations(entries.flatMap((e) => ('ingredient' in e ? [e.ingredient] : [])));
  let added = 0;
  entries.forEach((e, i) => {
    const ingredientId = 'ingredient' in e ? e.ingredient.id : null;
    const freeText = 'freeText' in e ? e.freeText : null;
    const same = current.find((c) => c.ingredientId === ingredientId && c.freeText === freeText);
    if (same && !same.checked) return;
    added += 1;
    changes.push({
      store: 'shopping',
      put: same
        ? { ...same, checked: false }
        : {
            id: newId(),
            updatedAt: 0,
            deletedAt: null,
            deviceId: '',
            ingredientId,
            freeText,
            source,
            sourceRecipeId,
            checked: false,
            addedAt: now + i,
          },
    });
  });
  return { undo: added === 0 ? [] : await commit(db, changes), added };
}

/** チェックした買い物を在庫に入れて、リストから外す。食材でないものは外すだけ */
export async function storePurchased(
  items: ShoppingItem[],
  ingredients: Map<string, Ingredient>,
): Promise<{ undo: Undo; stored: number }> {
  const today = todayStr();
  const current = alive(await db.stock.toArray());
  const changes: Change[] = [];
  let stored = 0;
  for (const item of items) {
    const ingredient = item.ingredientId ? ingredients.get(item.ingredientId) : undefined;
    if (ingredient) {
      stored += 1;
      const put = addStock(ingredient, defaultStockInput(ingredient, today), current, newId(), today);
      changes.push({ store: 'stock', put });
    }
    changes.push({ store: 'shopping', remove: item.id });
  }
  return { undo: await commit(db, changes), stored };
}

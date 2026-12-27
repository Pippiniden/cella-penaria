import { db } from '../../data/db';
import { alive, newId } from '../../data/repos/base';
import { commit, type Change, type Undo } from '../../data/repos/commit';
import type { DateStr, Recipe } from '../../data/types';
import type { Selection } from '../../domain/compose';
import { todayStr } from '../../domain/date';
import { applyDeductions, leftoverStock, type Deduction } from '../../domain/deduction';

/** 「作った」の記録。在庫の減算・調理履歴・作り置き・買い物リストを一度に書き、まとめて元に戻せる */
export async function recordCooked(args: {
  recipe: Recipe;
  selection: Selection;
  servings: number;
  plan: Deduction[];
  note: string;
  /** 作り置きの期限。登録しないなら undefined */
  leftoverUntil: DateStr | undefined;
}): Promise<Undo> {
  const { recipe, selection, servings, plan, note, leftoverUntil } = args;
  const today = todayStr();
  const { update, finish, toShop } = applyDeductions(plan);
  const shopping = alive(await db.shopping.toArray());
  const locations = alive(await db.locations.orderBy('order').toArray());
  const fridge = locations.find((l) => l.id === 'loc-fridge') ?? locations[0];
  const now = Date.now();

  const changes: Change[] = [
    ...update.map((put): Change => ({ store: 'stock', put })),
    ...finish.map((id): Change => ({ store: 'stock', remove: id, patch: { endReason: 'used' } })),
    ...toShop
      .filter((id) => !shopping.some((s) => s.ingredientId === id && !s.checked))
      .map((ingredientId, i): Change => ({
        store: 'shopping',
        put: {
          id: newId(),
          updatedAt: 0,
          deletedAt: null,
          deviceId: '',
          ingredientId,
          freeText: null,
          source: 'stock',
          sourceRecipeId: null,
          checked: false,
          addedAt: now + i,
        },
      })),
    {
      store: 'cookLogs',
      put: {
        id: newId(),
        updatedAt: 0,
        deletedAt: null,
        deviceId: '',
        recipeId: recipe.id,
        selectedPartIds: recipe.slots.map((s) => selection[s.id] ?? null),
        servings,
        cookedOn: today,
        note: note.trim(),
      },
    },
  ];
  if (leftoverUntil !== undefined && fridge) {
    changes.push({ store: 'stock', put: leftoverStock(newId(), recipe, fridge.id, leftoverUntil, today) });
  }
  return commit(db, changes);
}

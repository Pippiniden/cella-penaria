import { defaultsForCategory } from '../../data/catalog';
import { db } from '../../data/db';
import { newId } from '../../data/repos/base';
import { commit, type Undo } from '../../data/repos/commit';
import type { ID, Recipe } from '../../data/types';
import { newIngredient } from '../../domain/ingredients';
import type { BuildContext, PartsDraft, RecipeDraft } from '../../domain/recipe-build';

// レシピの取り込みを、ロジック（domain）と保存（data）につなぐ。

/** カタログにもない食材。残量管理にしておけば、在庫になくても「足りない」と判定されない */
export const createUnknownIngredient: BuildContext['createIngredient'] = (name) =>
  newIngredient(newId(), name, { ...defaultsForCategory('cat-other'), tracking: 'quantity' });

export function savePartsDraft(draft: PartsDraft): Promise<Undo> {
  return commit(db, [
    ...draft.newIngredients.map((put) => ({ store: 'ingredients' as const, put })),
    ...draft.newParts.map((put) => ({ store: 'parts' as const, put })),
  ]);
}

export function saveDraft(draft: RecipeDraft): Promise<Undo> {
  return commit(db, [
    ...draft.newIngredients.map((put) => ({ store: 'ingredients' as const, put })),
    ...draft.newParts.map((put) => ({ store: 'parts' as const, put })),
    { store: 'recipes', put: draft.recipe },
  ]);
}

/** 今回だけ使っているパーツを、レシピの選択肢に入れる */
export function addSlotOption(recipe: Recipe, slotId: ID, partId: ID): Promise<Undo> {
  const slots = recipe.slots.map((s) =>
    s.id === slotId && !s.optionPartIds.includes(partId) ? { ...s, optionPartIds: [...s.optionPartIds, partId] } : s,
  );
  return commit(db, [{ store: 'recipes', put: { ...recipe, slots } }]);
}

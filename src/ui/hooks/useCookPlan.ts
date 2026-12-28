import { useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router';
import type { ID, Recipe } from '../../data/types';
import type { Selection } from '../../domain/compose';
import { matchRecipe } from '../../domain/matching';
import { swappableParts } from '../../domain/swap';
import type { RecipeBook } from './useRecipeBook';

/** 選んでいる組み合わせと人数。画面の履歴に持つので、調理モードから戻っても残る */
export interface CookPlanState {
  selection?: Selection;
  servings?: number;
}

export function useCookPlan(recipe: Recipe, book: RecipeBook) {
  const location = useLocation();
  const navigate = useNavigate();
  const state = (location.state ?? {}) as CookPlanState;

  // 指定がなければ、在庫でいちばん作りやすい組み合わせ
  const best = useMemo(() => matchRecipe(recipe, book.parts, book.kitchen).best.selection, [recipe, book]);
  // レシピを編集してスロットが変わったあとの古い選択は捨てる
  const valid =
    state.selection &&
    recipe.slots.every((s) => {
      const id = state.selection?.[s.id];
      // 登録した選択肢のほかに、同じ種類のパーツも今回だけ使える
      return id === null ? s.allowNone : id !== undefined && swappableParts(s, book.parts).some((p) => p.id === id);
    });
  const selection = valid && state.selection ? state.selection : best;
  const servings = state.servings ?? recipe.servings;

  const update = (patch: CookPlanState) =>
    void navigate('.', { replace: true, preventScrollReset: true, state: { selection, servings, ...patch } });

  return {
    selection,
    servings,
    /** 分量の倍率 */
    k: servings / recipe.servings,
    select: (slotId: ID, partId: ID | null) => update({ selection: { ...selection, [slotId]: partId } }),
    setServings: (n: number) => update({ servings: n }),
  };
}

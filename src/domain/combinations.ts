import { config } from '../config';
import type { ID, Part, Recipe } from '../data/types';
import { defaultSelection, type Selection } from './compose';
import { partForRecipe } from './scaling';

// 組み合わせの展開。docs/spec.md > ロジック仕様 > 組み合わせの展開

export interface Need {
  ingredientId: ID;
  /** どの行でも任意（なくてもよい）か */
  optional: boolean;
}

/** 全スロットの選択肢の組み合わせ。既定の選択に近い順（違うスロットの少ない順）に並べ、上限で打ち切る */
export function expandSelections(recipe: Recipe, limit: number = config.maxCombinations): Selection[] {
  const base = defaultSelection(recipe);
  // 違いの数ごとに広げるので、上限で切っても既定に近いものが残る
  let result: { selection: Selection; diff: number }[] = [{ selection: base, diff: 0 }];
  for (const slot of recipe.slots) {
    const others: (ID | null)[] = [...slot.optionPartIds, ...(slot.allowNone ? [null] : [])].filter(
      (id) => id !== base[slot.id],
    );
    const expanded = result.flatMap((r) => [
      r,
      ...others.map((id) => ({ selection: { ...r.selection, [slot.id]: id }, diff: r.diff + 1 })),
    ]);
    result = expanded.sort((a, b) => a.diff - b.diff).slice(0, limit);
  }
  return result.map((r) => r.selection);
}

/** 選んでいるパーツ（スロット順）。材料はレシピの人数分に換算してある */
export function selectedParts(recipe: Recipe, parts: Map<ID, Part>, selection: Selection): Part[] {
  return recipe.slots.flatMap((s) => {
    const id = selection[s.id];
    const part = id ? parts.get(id) : undefined;
    return part ? [partForRecipe(part, recipe)] : [];
  });
}

/** 必要な食材。同じ食材は1つにまとめ、どこかで必須なら必須とする */
export function needsOf(recipe: Recipe, parts: Map<ID, Part>, selection: Selection): Need[] {
  const needs = new Map<ID, Need>();
  const lines = [...recipe.ingredients, ...selectedParts(recipe, parts, selection).flatMap((p) => p.ingredients)];
  for (const l of lines) {
    const cur = needs.get(l.ingredientId);
    needs.set(l.ingredientId, {
      ingredientId: l.ingredientId,
      optional: l.optional && (cur?.optional ?? true),
    });
  }
  return [...needs.values()];
}

import type { ID, Part, Recipe, Substitute } from '../data/types';
import { expandSelections, needsOf } from './combinations';
import type { Selection } from './compose';
import type { Kitchen } from './kitchen';

// 在庫照合。docs/spec.md > ロジック仕様 > 在庫照合

export type Judgement =
  /** 在庫にある */
  | { state: 'have' }
  /** ないが、省略できる（任意の材料、または「この料理では省略可」） */
  | { state: 'omittable' }
  /** ないが、代用できる */
  | { state: 'substitute'; substitute: Substitute }
  /** ない */
  | { state: 'missing' };

export function judgeIngredient(
  need: { ingredientId: ID; optional: boolean },
  recipe: Recipe,
  kitchen: Kitchen,
): Judgement {
  if (kitchen.has(need.ingredientId)) return { state: 'have' };
  const override = recipe.overrides.find((o) => o.ingredientId === need.ingredientId);
  if (need.optional || override?.rule === 'omittable') return { state: 'omittable' };
  if (override?.rule === 'noSubstitute') return { state: 'missing' };
  const rules =
    override?.rule === 'substitute' && override.substitute
      ? [override.substitute]
      : kitchen.substitutesOf(need.ingredientId);
  const substitute = rules.find((r) => r.items.length > 0 && r.items.every((i) => kitchen.has(i.ingredientId)));
  return substitute ? { state: 'substitute', substitute } : { state: 'missing' };
}

export interface SelectionResult {
  selection: Selection;
  missing: ID[];
  substituted: ID[];
}

export function judgeSelection(
  recipe: Recipe,
  parts: Map<ID, Part>,
  selection: Selection,
  kitchen: Kitchen,
): SelectionResult {
  const missing: ID[] = [];
  const substituted: ID[] = [];
  for (const need of needsOf(recipe, parts, selection)) {
    const { state } = judgeIngredient(need, recipe, kitchen);
    if (state === 'missing') missing.push(need.ingredientId);
    if (state === 'substitute') substituted.push(need.ingredientId);
  }
  return { selection, missing, substituted };
}

export type MatchStatus = 'ready' | 'substitute' | 'missing';

export const statusOf = (r: SelectionResult): MatchStatus =>
  r.missing.length > 0 ? 'missing' : r.substituted.length > 0 ? 'substitute' : 'ready';

/** 良い方が先（足りない数 → 代用の数） */
export const compareResults = (a: SelectionResult, b: SelectionResult): number =>
  a.missing.length - b.missing.length || a.substituted.length - b.substituted.length;

export interface RecipeMatch {
  /** 最も良い組み合わせ。同じ良さなら既定の選択に近いもの */
  best: SelectionResult;
  status: MatchStatus;
  /** 「作れる」組み合わせの数 */
  readyCount: number;
  /** 最も良い組み合わせで使う、期限が近い食材 */
  expiring: ID[];
}

export function matchRecipe(
  recipe: Recipe,
  parts: Map<ID, Part>,
  kitchen: Kitchen,
  selections: Selection[] = expandSelections(recipe),
): RecipeMatch {
  const results = selections.map((s) => judgeSelection(recipe, parts, s, kitchen));
  const first = results[0] ?? judgeSelection(recipe, parts, {}, kitchen);
  const best = results.reduce((a, b) => (compareResults(b, a) < 0 ? b : a), first);
  return {
    best,
    status: statusOf(best),
    readyCount: results.filter((r) => statusOf(r) === 'ready').length,
    expiring: needsOf(recipe, parts, best.selection)
      .map((n) => n.ingredientId)
      .filter((id) => kitchen.expiring.has(id)),
  };
}

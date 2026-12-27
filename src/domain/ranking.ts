import type { CookLog, DateStr, ID, Recipe } from '../data/types';
import { compareResults, type RecipeMatch } from './matching';

// 既定のおすすめ順。docs/spec.md > ロジック仕様 > 既定のおすすめ順

export interface Ranked {
  recipe: Recipe;
  match: RecipeMatch;
  /** 最後に作った日。作ったことがなければ null */
  lastCooked: DateStr | null;
}

export type SortKey = 'recommended' | 'notRecent' | 'name';

export function lastCookedOn(logs: CookLog[]): Map<ID, DateStr> {
  const result = new Map<ID, DateStr>();
  for (const l of logs) {
    const cur = result.get(l.recipeId);
    if (!cur || l.cookedOn > cur) result.set(l.recipeId, l.cookedOn);
  }
  return result;
}

const byName = (a: Ranked, b: Ranked) => a.recipe.name.localeCompare(b.recipe.name, 'ja');
/** 作ったことがないものが最優先、次に古い順 */
const byLastCooked = (a: Ranked, b: Ranked) => (a.lastCooked ?? '').localeCompare(b.lastCooked ?? '');

const COMPARE: Record<SortKey, (a: Ranked, b: Ranked) => number> = {
  recommended: (a, b) =>
    compareResults(a.match.best, b.match.best) ||
    b.match.expiring.length - a.match.expiring.length ||
    byLastCooked(a, b) ||
    byName(a, b),
  notRecent: (a, b) => byLastCooked(a, b) || byName(a, b),
  name: byName,
};

export const sortRecipes = (rows: Ranked[], key: SortKey): Ranked[] => [...rows].sort(COMPARE[key]);

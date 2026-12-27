import type { ID, Ingredient } from '../data/types';
import { toKey } from './normalize';

// 食材マスタと、組み込みの食材カタログ（未登録の候補）をあわせて扱う。
// docs/spec.md > データ仕様 > 食材カタログ

export const ingredientNames = (i: Ingredient): string[] => [i.name, ...i.aliases];

/** 登録済みの食材に、まだ登録していないカタログの食材を足した候補の一覧 */
export function withCatalog(registered: Ingredient[], catalog: Ingredient[]): Ingredient[] {
  const ids = new Set(registered.map((i) => i.id));
  const keys = new Set(registered.flatMap(ingredientNames).map(toKey));
  return [...registered, ...catalog.filter((c) => !ids.has(c.id) && !keys.has(toKey(c.name)))];
}

/** 名前か別名が完全に一致する食材（登録済みを優先） */
export function findIngredient(name: string, candidates: Ingredient[]): Ingredient | undefined {
  const key = toKey(name);
  if (key === '') return undefined;
  return candidates.find((i) => ingredientNames(i).some((n) => toKey(n) === key));
}

/** マスタにない食材の初期値 */
export function newIngredient(
  id: ID,
  name: string,
  defaults: Pick<Ingredient, 'categoryId' | 'defaultLocationId' | 'tracking'> & Partial<Ingredient>,
): Ingredient {
  return {
    aliases: [],
    shelfLifeDays: null,
    unitConversions: [],
    foodCode: null,
    substitutes: [],
    ...defaults,
    id,
    name: name.trim(),
    updatedAt: 0,
    deletedAt: null,
    deviceId: '',
  };
}

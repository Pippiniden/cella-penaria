import type { Food, FoodLink, ID, Ingredient, IngredientLine } from '../data/types';
import { findIngredient } from './ingredients';
import { toKey } from './normalize';

// 栄養計算。docs/spec.md > ロジック仕様 > 栄養計算

export const NUTRIENTS = ['kcal', 'protein', 'fat', 'carb', 'fiber', 'salt'] as const;
export type Nutrient = (typeof NUTRIENTS)[number];
export type Nutrition = Record<Nutrient, number>;

/** 計算に入れられなかった理由 */
export type SkipReason =
  /** 「少々」「適量」など、数で書いていない */
  | 'noAmount'
  /** その単位の重さが分からない */
  | 'noWeight'
  /** 成分表のどの食品か決まっていない */
  | 'noFood';

export interface NutritionRow {
  ingredientId: ID;
  /** レシピ全体で使う重さ（食べる部分） */
  grams: number;
  food: Food;
  /** 1人分 */
  values: Nutrition;
}

export interface NutritionResult {
  /** 1人分の合計 */
  total: Nutrition;
  rows: NutritionRow[];
  skipped: { ingredientId: ID; reason: SkipReason }[];
}

/** 計量スプーンとカップの容量（ml） */
const VOLUME: Record<string, number> = { ml: 1, cc: 1, l: 1000, 大さじ: 15, 小さじ: 5, カップ: 200, 合: 180 };
const SPOONS = ['大さじ', '小さじ'];
const lookup = <T>(table: Record<string, T>, unit: string): T | undefined =>
  Object.entries(table).find(([name]) => toKey(name) === toKey(unit))?.[1];

/** 数量と単位から、食べる部分の重さ（g）を出す。分からなければ null */
export function gramsOf(amount: number, unit: string | null, link: FoodLink, food: Food): number | null {
  const key = toKey(unit ?? '');
  const own = link.units.find((u) => toKey(u.unit) === key);
  if (own) return amount * own.grams;
  if (key === 'g') return amount;
  if (key === 'kg') return amount * 1000;
  const ml = unit === null ? undefined : lookup(VOLUME, unit);
  if (ml === undefined || food.gramsPer100ml === null) return null;
  // 顆粒だしの「だし 200ml」は溶いたスープの量。粉の重さにすると塩分が桁違いになる
  if (link.powder && !SPOONS.some((s) => toKey(s) === key)) return null;
  return (amount * ml * food.gramsPer100ml) / 100;
}

/**
 * 食材と成分表の結びつきを決める。食材マスタの設定 → カタログの対応の順。
 * カタログより前に自分で登録した食材（ID が違う）は、名前で探す。
 */
export function linkOf(
  ingredient: Ingredient,
  catalog: Ingredient[],
  links: ReadonlyMap<ID, FoodLink>,
): FoodLink {
  const base = links.get(ingredient.id) ?? links.get(findIngredient(ingredient.name, catalog)?.id ?? '');
  const sameFood = ingredient.foodCode === null || ingredient.foodCode === base?.code;
  return {
    code: ingredient.foodCode ?? base?.code ?? null,
    units: [...ingredient.unitConversions, ...(base?.units ?? [])],
    powder: sameFood && (base?.powder ?? false),
    zero: ingredient.foodCode === null && (base?.zero ?? false),
  };
}

export function calcNutrition(
  lines: IngredientLine[],
  servings: number,
  linkFor: (ingredientId: ID) => FoodLink | undefined,
  foods: ReadonlyMap<string, Food>,
): NutritionResult {
  const rows: NutritionRow[] = [];
  const skipped: NutritionResult['skipped'] = [];
  for (const line of lines) {
    const link = linkFor(line.ingredientId);
    if (link?.zero) continue;
    const skip = (reason: SkipReason) => skipped.push({ ingredientId: line.ingredientId, reason });
    const food = link?.code ? foods.get(link.code) : undefined;
    if (line.amount === null) skip('noAmount');
    else if (!link || !food) skip('noFood');
    else {
      const grams = gramsOf(line.amount, line.unit, link, food);
      if (grams === null) skip('noWeight');
      else {
        const share = grams / 100 / Math.max(servings, 1);
        const values = Object.fromEntries(NUTRIENTS.map((n) => [n, (food[n] ?? 0) * share])) as Nutrition;
        rows.push({ ingredientId: line.ingredientId, grams, food, values });
      }
    }
  }
  const total = Object.fromEntries(
    NUTRIENTS.map((n) => [n, rows.reduce((sum, r) => sum + r.values[n], 0)]),
  ) as Nutrition;
  return { total, rows, skipped };
}

/** 「341kcal」「3.4g」 */
export const nutrientText = (n: Nutrient, value: number): string =>
  n === 'kcal' ? `${Math.round(value)}kcal` : `${value.toFixed(1)}g`;

/** 成分表の名前から、分類の見出しと繰り返しを外す。「＜調味料類＞ （しょうゆ類） こいくちしょうゆ」→「こいくちしょうゆ」 */
export const foodLabel = (food: Food): string =>
  food.name
    .replace(/＜[^＞]*＞\s*/g, '')
    .replace(/^(?:（[^）]*）\s*)+/, '')
    .replace(/(^|\s)(\S+) \2$/, '$1$2');

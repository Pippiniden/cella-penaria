import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { db } from '../../data/db';
import { alive } from '../../data/repos/base';
import { listTagAxes } from '../../data/repos/master';
import type { CookLog, DateStr, ID, Ingredient, Part, Recipe, StockItem, TagAxis } from '../../data/types';
import { todayStr } from '../../domain/date';
import { buildKitchen, type Kitchen } from '../../domain/kitchen';
import { matchRecipe } from '../../domain/matching';
import { lastCookedOn, type Ranked } from '../../domain/ranking';

export interface RecipeBook {
  recipes: Recipe[];
  parts: Map<ID, Part>;
  ingredients: Map<ID, Ingredient>;
  /** 消した食材も含めた名前 */
  nameOf: (ingredientId: ID) => string;
  stock: StockItem[];
  logs: CookLog[];
  axes: TagAxis[];
  kitchen: Kitchen;
  lastCooked: Map<ID, DateStr>;
}

/** レシピと、照合に要るものをまとめて読む。在庫が変わると照合もやり直される */
export function useRecipeBook(): RecipeBook | undefined {
  const raw = useLiveQuery(async () => {
    const [recipes, parts, ingredients, stock, logs, axes] = await Promise.all([
      db.recipes.toArray(),
      db.parts.toArray(),
      db.ingredients.toArray(),
      db.stock.toArray(),
      db.cookLogs.toArray(),
      listTagAxes(db),
    ]);
    return { recipes, parts, ingredients, stock, logs, axes };
  }, []);
  const today = todayStr();

  return useMemo(() => {
    if (!raw) return undefined;
    const ingredients = alive(raw.ingredients);
    const stock = alive(raw.stock);
    const logs = alive(raw.logs);
    const names = new Map(raw.ingredients.map((i) => [i.id, i.name]));
    return {
      recipes: alive(raw.recipes),
      parts: new Map(alive(raw.parts).map((p) => [p.id, p])),
      ingredients: new Map(ingredients.map((i) => [i.id, i])),
      nameOf: (id: ID) => names.get(id) ?? '（不明な食材）',
      stock,
      logs,
      axes: raw.axes,
      kitchen: buildKitchen(stock, ingredients, today),
      lastCooked: lastCookedOn(logs),
    };
  }, [raw, today]);
}

export const rankAll = (book: RecipeBook): Ranked[] =>
  book.recipes.map((recipe) => ({
    recipe,
    match: matchRecipe(recipe, book.parts, book.kitchen),
    lastCooked: book.lastCooked.get(recipe.id) ?? null,
  }));

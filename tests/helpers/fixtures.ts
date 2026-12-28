import type { Ingredient, IngredientLine, Part, Recipe, Slot, StockItem } from '../../src/data/types';

// テスト用のデータ。必要なところだけを上書きして使う。

const meta = (id: string) => ({ id, updatedAt: 0, deletedAt: null, deviceId: '' });

export const ingredient = (id: string, over: Partial<Ingredient> = {}): Ingredient => ({
  ...meta(id),
  name: id,
  aliases: [],
  categoryId: 'cat-other',
  defaultLocationId: 'loc-fridge',
  tracking: 'expiry',
  shelfLifeDays: null,
  unitConversions: [],
  foodCode: null,
  substitutes: [],
  ...over,
});

export const line = (ingredientId: string, over: Partial<IngredientLine> = {}): IngredientLine => ({
  id: `l-${ingredientId}`,
  ingredientId,
  displayText: '',
  amount: null,
  unit: null,
  optional: false,
  ...over,
});

export const stock = (ingredientId: string, over: Partial<StockItem> = {}): StockItem => ({
  ...meta(`s-${ingredientId}`),
  kind: 'ingredient',
  ingredientId,
  label: null,
  sourceRecipeId: null,
  locationId: 'loc-fridge',
  count: null,
  level: 'enough',
  expiresOn: null,
  addedOn: '2026-12-01',
  endReason: null,
  ...over,
});

export const part = (id: string, ingredients: IngredientLine[], over: Partial<Part> = {}): Part => ({
  ...meta(id),
  kind: 'ソース',
  name: id,
  servings: null,
  ingredients,
  steps: [],
  tags: {},
  science: null,
  ...over,
});

export const slot = (id: string, optionPartIds: string[], over: Partial<Slot> = {}): Slot => ({
  id,
  name: id,
  optionPartIds,
  defaultPartId: optionPartIds[0] ?? null,
  allowNone: false,
  ...over,
});

export const recipe = (id: string, over: Partial<Recipe> = {}): Recipe => ({
  ...meta(id),
  name: id,
  servings: 2,
  minutes: null,
  imageId: null,
  memo: '',
  ingredients: [],
  entries: [],
  slots: [],
  tags: {},
  overrides: [],
  science: null,
  ...over,
});

export const byId = <T extends { id: string }>(rows: T[]): Map<string, T> => new Map(rows.map((r) => [r.id, r]));

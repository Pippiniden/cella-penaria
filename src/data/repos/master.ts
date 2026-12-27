import type { CellaDB } from '../db';
import type { Category, Ingredient, Location, TagAxis } from '../types';
import { alive } from './base';

// 食材マスタ・保管場所・カテゴリ・タグ軸の読み出し（論理削除を除き、表示順に並べる）。

export const listIngredients = async (db: CellaDB): Promise<Ingredient[]> =>
  alive(await db.ingredients.toArray());

export const listLocations = async (db: CellaDB): Promise<Location[]> =>
  alive(await db.locations.orderBy('order').toArray());

export const listCategories = async (db: CellaDB): Promise<Category[]> =>
  alive(await db.categories.orderBy('order').toArray());

export const listTagAxes = async (db: CellaDB): Promise<TagAxis[]> =>
  alive(await db.tagAxes.orderBy('order').toArray());

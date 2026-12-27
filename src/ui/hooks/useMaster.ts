import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { catalog } from '../../data/catalog';
import { db } from '../../data/db';
import { listCategories, listIngredients, listLocations } from '../../data/repos/master';
import type { Category, Ingredient, Location } from '../../data/types';
import { withCatalog } from '../../domain/ingredients';

const none: never[] = [];

export interface Master {
  /** 登録済みの食材 */
  ingredients: Ingredient[];
  /** 登録済みの食材＋まだ登録していないカタログの食材 */
  candidates: Ingredient[];
  locations: Location[];
  categories: Category[];
}

/** 食材マスタ・保管場所・カテゴリ。変わると画面に反映される */
export function useMaster(): Master {
  const ingredients = useLiveQuery(() => listIngredients(db), [], none as Ingredient[]);
  const locations = useLiveQuery(() => listLocations(db), [], none as Location[]);
  const categories = useLiveQuery(() => listCategories(db), [], none as Category[]);
  const candidates = useMemo(() => withCatalog(ingredients, catalog), [ingredients]);
  return { ingredients, candidates, locations, categories };
}

import { useEffect, useState } from 'react';
import type { Food, FoodTable } from '../../data/types';
import { indexFoods, type IndexedFood } from '../../domain/food-search';

// 同梱の成分表（public/foods.json）。Service Worker が事前キャッシュするので、圏外でも読める。

export interface Foods {
  table: FoodTable;
  byCode: Map<string, Food>;
  index: IndexedFood[];
}

let loading: Promise<Foods> | null = null;

function load(): Promise<Foods> {
  loading ??= fetch(`${import.meta.env.BASE_URL}foods.json`)
    .then((r) => {
      if (!r.ok) throw new Error(`foods.json: ${r.status}`);
      return r.json() as Promise<FoodTable>;
    })
    .then((table) => ({ table, byCode: new Map(table.foods.map((f) => [f.code, f])), index: indexFoods(table.foods) }))
    .catch((e: unknown) => {
      loading = null; // 次に開いたときに読み直す
      throw e;
    });
  return loading;
}

/** 読めるまで、または読めなかったときは undefined（栄養を出さないだけで、ほかの表示は続ける） */
export function useFoods(): Foods | undefined {
  const [foods, setFoods] = useState<Foods>();
  useEffect(() => {
    let cancelled = false;
    load().then(
      (f) => !cancelled && setFoods(f),
      () => undefined,
    );
    return () => {
      cancelled = true;
    };
  }, []);
  return foods;
}

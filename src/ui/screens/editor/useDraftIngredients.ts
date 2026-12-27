import { useState } from 'react';
import type { ID, Ingredient } from '../../../data/types';
import { findIngredient } from '../../../domain/ingredients';
import { createUnknownIngredient } from '../../actions/recipe';
import { useMaster } from '../../hooks/useMaster';

export interface DraftIngredients {
  /** 名前から食材を決める。マスタにもカタログにもなければ新しく作る（登録は保存するとき） */
  resolve: (name: string) => Ingredient;
  add: (i: Ingredient) => void;
  nameOf: (id: ID) => string;
  /** 保存すると新しく登録される、カタログにもない食材か */
  isNew: (id: ID) => boolean;
  /** 保存するときに登録を確かめる食材 */
  pick: (ids: ID[]) => Ingredient[];
  candidates: Ingredient[];
}

/** 編集中に出てきた、まだ登録していない食材を覚えておく */
export function useDraftIngredients(): DraftIngredients {
  const { candidates } = useMaster();
  const [created, setCreated] = useState<Ingredient[]>([]);
  const all = [...candidates, ...created.filter((c) => !candidates.some((x) => x.id === c.id))];
  const byId = new Map(all.map((i) => [i.id, i]));
  const add = (i: Ingredient) => setCreated((cur) => (cur.some((x) => x.id === i.id) ? cur : [...cur, i]));
  return {
    candidates: all,
    add,
    resolve: (name) => {
      const found = findIngredient(name, all);
      if (found) return found;
      const made = createUnknownIngredient(name);
      add(made);
      return made;
    },
    nameOf: (id) => byId.get(id)?.name ?? '（不明な食材）',
    isNew: (id) => created.some((c) => c.id === id) && !candidates.some((c) => c.id === id),
    pick: (ids) => ids.flatMap((id) => byId.get(id) ?? []),
  };
}

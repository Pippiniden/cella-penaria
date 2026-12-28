import { config } from '../config';
import type { ID, IngredientLine, Part, Recipe, Slot, Step, StepEntry } from '../data/types';

// エディタの下書き。空のレシピ・パーツの作成と、保存前の整理。
// docs/spec.md > 画面仕様 > エディタ

const meta = (id: ID) => ({ id, updatedAt: 0, deletedAt: null, deviceId: '' });

export const blankStep = (id: ID, text = ''): Step => ({ id, text, minutes: null });

export const blankRecipe = (id: ID): Recipe => ({
  ...meta(id),
  name: '',
  servings: config.defaultServings,
  minutes: null,
  imageId: null,
  memo: '',
  ingredients: [],
  entries: [],
  slots: [],
  tags: {},
  overrides: [],
  science: null,
});

export const blankPart = (id: ID, kind: string, servings: number = config.defaultServings): Part => ({
  ...meta(id),
  kind,
  name: '',
  servings,
  ingredients: [],
  steps: [],
  tags: {},
  science: null,
});

/** スロットを足し、手順の最後に差し込む */
export const addSlot = (recipe: Recipe, slot: Slot): Recipe => ({
  ...recipe,
  slots: [...recipe.slots, slot],
  entries: [...recipe.entries, { type: 'slot', slotId: slot.id }],
});

export const removeSlot = (recipe: Recipe, slotId: ID): Recipe => ({
  ...recipe,
  slots: recipe.slots.filter((s) => s.id !== slotId),
  entries: recipe.entries.filter((e) => e.type !== 'slot' || e.slotId !== slotId),
});

/** 保存する形に整える。空の手順・選択肢のないスロット・材料にない代用の上書きを除く */
export function cleanRecipe(draft: Recipe): Recipe {
  const slots = draft.slots
    .filter((s) => s.optionPartIds.length > 0)
    .map((s) => ({
      ...s,
      name: s.name.trim() || '切り替え',
      defaultPartId:
        s.defaultPartId !== null && s.optionPartIds.includes(s.defaultPartId)
          ? s.defaultPartId
          : s.allowNone
            ? null
            : (s.optionPartIds[0] ?? null),
    }));
  const entries = draft.entries.flatMap((e): StepEntry[] => {
    if (e.type === 'slot') return slots.some((s) => s.id === e.slotId) ? [e] : [];
    const text = e.step.text.trim();
    return text === '' ? [] : [{ type: 'step', step: { ...e.step, text } }];
  });
  // 差し込み位置のないスロットは最後に入れる
  for (const s of slots) {
    if (!entries.some((e) => e.type === 'slot' && e.slotId === s.id)) entries.push({ type: 'slot', slotId: s.id });
  }
  return {
    ...draft,
    name: draft.name.trim(),
    memo: draft.memo.trim(),
    slots,
    entries,
    overrides: draft.overrides.filter((o) => draft.ingredients.some((l) => l.ingredientId === o.ingredientId)),
  };
}

export const cleanPart = (draft: Part): Part => ({
  ...draft,
  name: draft.name.trim(),
  kind: draft.kind.trim() || 'パーツ',
  steps: draft.steps.map((s) => ({ ...s, text: s.text.trim() })).filter((s) => s.text !== ''),
});

/** レシピ・パーツが使う食材（代用の上書きも含む） */
export function usedIngredientIds(x: { ingredients: IngredientLine[]; overrides?: Recipe['overrides'] }): ID[] {
  return [
    ...new Set([
      ...x.ingredients.map((l) => l.ingredientId),
      ...(x.overrides ?? []).flatMap((o) => o.substitute?.items.map((i) => i.ingredientId) ?? []),
    ]),
  ];
}

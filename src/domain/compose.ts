import type { ID, IngredientLine, Part, Recipe, Slot, Step } from '../data/types';
import { partForRecipe } from './scaling';

// 選んだパーツを差し込んで、材料と手順を組み立てる。
// docs/spec.md > ロジック仕様 > レシピの組み立て

/** スロットID → 選んだパーツID（null＝なし） */
export type Selection = Record<ID, ID | null>;

export function defaultSelection(recipe: Recipe): Selection {
  return Object.fromEntries(
    recipe.slots.map((s) => [s.id, s.defaultPartId ?? (s.allowNone ? null : (s.optionPartIds[0] ?? null))]),
  );
}

/** ベース（part が null）か、選んだパーツのひとかたまり。手順の番号は持ち主ごとに 1 から数える */
export interface StepBlock {
  key: string;
  part: Part | null;
  slot: Slot | null;
  steps: { step: Step; no: number }[];
}

export interface Composed {
  ingredients: { key: string; heading: string | null; lines: IngredientLine[] }[];
  blocks: StepBlock[];
}

export function composeRecipe(recipe: Recipe, parts: Map<ID, Part>, selection: Selection): Composed {
  const chosen = (slot: Slot): Part | null => {
    const id = selection[slot.id];
    const part = id ? parts.get(id) : undefined;
    return part ? partForRecipe(part, recipe) : null;
  };

  const blocks: StepBlock[] = [];
  let no = 0;
  for (const [i, entry] of recipe.entries.entries()) {
    if (entry.type === 'step') {
      no += 1;
      const last = blocks.at(-1);
      if (last && last.part === null) last.steps.push({ step: entry.step, no });
      else blocks.push({ key: `base-${i}`, part: null, slot: null, steps: [{ step: entry.step, no }] });
      continue;
    }
    const slot = recipe.slots.find((s) => s.id === entry.slotId);
    const part = slot && chosen(slot);
    if (slot && part && part.steps.length > 0) {
      blocks.push({ key: slot.id, part, slot, steps: part.steps.map((step, j) => ({ step, no: j + 1 })) });
    }
  }

  const ingredients: Composed['ingredients'] = [];
  if (recipe.ingredients.length > 0) {
    ingredients.push({ key: 'base', heading: null, lines: recipe.ingredients });
  }
  for (const slot of recipe.slots) {
    const part = chosen(slot);
    if (part && part.ingredients.length > 0) {
      ingredients.push({ key: slot.id, heading: part.name, lines: part.ingredients });
    }
  }
  return { ingredients, blocks };
}

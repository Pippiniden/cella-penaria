import type {
  DateStr,
  ID,
  Ingredient,
  IngredientLine,
  Part,
  Recipe,
  ScienceNote,
  Slot,
  Step,
  StepEntry,
  TagAxis,
  Tags,
} from '../data/types';
import type { Exchange, ParsedLine, ParsedRecipe, ParsedScience, ParsedStep, ParsedTags } from './exchange';
import { findIngredient } from './ingredients';
import { toKey } from './normalize';
import { baseSteps, stepsFingerprint } from './science';

// 受け渡し形式を、保存する形（Recipe / Part / Ingredient）に変える。
// docs/spec.md > Claude 連携 > 取り込み

export interface BuildContext {
  /** 登録済みの食材＋カタログ（withCatalog の結果） */
  candidates: Ingredient[];
  registeredIds: Set<ID>;
  parts: Part[];
  axes: TagAxis[];
  /** マスタにもカタログにもない食材を作る */
  createIngredient: (name: string) => Ingredient;
  newId: () => ID;
  today: DateStr;
}

export interface RecipeDraft {
  recipe: Recipe;
  newParts: Part[];
  /** 同じ種類・名前のパーツが既にあるので、それを使う */
  reusedParts: Part[];
  /** この取り込みで食材マスタに登録するもの */
  newIngredients: Ingredient[];
  /** タグ軸にない値（取り込まない） */
  unknownTags: string[];
}

const blankMeta = (id: ID) => ({ id, updatedAt: 0, deletedAt: null, deviceId: '' });

export function buildScience(
  parsed: ParsedScience,
  steps: Step[],
  newId: () => ID,
  today: DateStr,
): ScienceNote {
  return {
    conclusion: parsed.conclusion,
    cautions: parsed.cautions,
    orderNote: parsed.orderNote,
    sources: parsed.sources,
    importedOn: today,
    stages: parsed.stages.map(({ steps: nums, ...stage }) => {
      const targets = nums.flatMap((n) => steps[n - 1] ?? []);
      return { ...stage, id: newId(), stepIds: targets.map((s) => s.id), basis: stepsFingerprint(targets) };
    }),
  };
}

function buildTags(tags: ParsedTags, axes: TagAxis[], unknown: Set<string>): Tags {
  const result: Tags = {};
  for (const [axisName, values] of Object.entries(tags)) {
    const axis = axes.find((a) => toKey(a.name) === toKey(axisName));
    // 所要時間から決まる軸は入力させない
    if (axis?.valueSource === 'minutes') continue;
    for (const v of values) {
      const value = axis?.values.find((x) => toKey(x.name) === toKey(v));
      if (axis && value) result[axis.id] = [...(result[axis.id] ?? []), value.id];
      else unknown.add(`${axisName}：${v}`);
    }
  }
  return result;
}

export function buildRecipe(parsed: ParsedRecipe, ctx: BuildContext): RecipeDraft {
  const newIngredients = new Map<ID, Ingredient>();
  const unknownTags = new Set<string>();
  const newParts: Part[] = [];
  const reusedParts: Part[] = [];

  const overrides: Recipe['overrides'] = [];
  const ingredientOf = (name: string): Ingredient => {
    const ing = findIngredient(name, [...ctx.candidates, ...newIngredients.values()]) ?? ctx.createIngredient(name);
    if (!ctx.registeredIds.has(ing.id)) newIngredients.set(ing.id, ing);
    return ing;
  };
  const line = (l: ParsedLine): IngredientLine => {
    const ing = ingredientOf(l.name);
    if (l.substitute && !overrides.some((o) => o.ingredientId === ing.id)) {
      const other = ingredientOf(l.substitute);
      if (other.id !== ing.id) {
        overrides.push({
          ingredientId: ing.id,
          rule: 'substitute',
          substitute: { id: ctx.newId(), items: [{ ingredientId: other.id, amountText: '' }], note: '' },
        });
      }
    }
    return {
      id: ctx.newId(),
      ingredientId: ing.id,
      displayText: l.text || (l.amount === null ? '' : `${l.amount}${l.unit ?? ''}`),
      amount: l.amount,
      unit: l.unit,
      optional: l.optional,
    };
  };
  const step = (s: ParsedStep): Step => ({ id: ctx.newId(), text: s.text, minutes: s.minutes });

  const steps = parsed.steps.map(step);
  const partAxes = ctx.axes.filter((a) => a.partTaggable);

  const slots = parsed.slots.map((s) => {
    const byName = new Map<string, ID>();
    for (const o of s.options) {
      const same = [...ctx.parts, ...newParts].find(
        (p) => toKey(p.name) === toKey(o.name) && toKey(p.kind) === toKey(o.kind),
      );
      if (same) {
        if (ctx.parts.includes(same) && !reusedParts.includes(same)) reusedParts.push(same);
        byName.set(toKey(o.name), same.id);
        continue;
      }
      const partSteps = o.steps.map(step);
      const part: Part = {
        ...blankMeta(ctx.newId()),
        kind: o.kind,
        name: o.name,
        ingredients: o.ingredients.map(line),
        steps: partSteps,
        tags: buildTags(o.tags, partAxes, unknownTags),
        science: o.science && buildScience(o.science, partSteps, ctx.newId, ctx.today),
      };
      newParts.push(part);
      byName.set(toKey(o.name), part.id);
    }
    const optionPartIds = [...new Set(byName.values())];
    const slot: Slot = {
      id: ctx.newId(),
      name: s.name,
      optionPartIds,
      defaultPartId:
        (s.default ? byName.get(toKey(s.default)) : undefined) ?? (s.allowNone ? null : (optionPartIds[0] ?? null)),
      allowNone: s.allowNone,
    };
    return { after: s.after, slot };
  });

  const entries: StepEntry[] = [];
  for (let n = 0; n <= steps.length; n++) {
    const s = steps[n - 1];
    if (s) entries.push({ type: 'step', step: s });
    for (const x of slots) if (x.after === n) entries.push({ type: 'slot', slotId: x.slot.id });
  }

  const recipe: Recipe = {
    ...blankMeta(ctx.newId()),
    name: parsed.name,
    servings: parsed.servings,
    minutes: parsed.minutes,
    imageId: null,
    memo: parsed.memo,
    ingredients: parsed.ingredients.map(line),
    entries,
    slots: slots.map((x) => x.slot),
    tags: buildTags(parsed.tags, ctx.axes, unknownTags),
    overrides,
    science: parsed.science && buildScience(parsed.science, steps, ctx.newId, ctx.today),
  };
  return {
    recipe,
    newParts,
    reusedParts,
    newIngredients: [...newIngredients.values()],
    unknownTags: [...unknownTags],
  };
}

export type ApplyResult =
  | { ok: true; recipe: Recipe | null; parts: Part[]; notes: string[] }
  | { ok: false; errors: string[] };

/** 科学メモだけの結果を、既にあるレシピとパーツに付ける */
export function applyScience(
  data: Extract<Exchange, { type: 'science' }>,
  recipe: Recipe,
  parts: Part[],
  newId: () => ID,
  today: DateStr,
): ApplyResult {
  const errors: string[] = [];
  const notes: string[] = [];
  const check = (name: string, s: ParsedScience, count: number) => {
    const max = Math.max(...s.stages.flatMap((x) => x.steps));
    if (max > count) errors.push(`「${name}」の手順は${count}個ですが、手順${max}の説明が入っています`);
  };

  if (data.name && toKey(data.name) !== toKey(recipe.name)) {
    notes.push(`「${data.name}」の結果です。このレシピ（${recipe.name}）で合っているか確かめてください`);
  }
  const steps = baseSteps(recipe);
  if (data.science) check(recipe.name, data.science, steps.length);

  const updatedParts: Part[] = [];
  for (const p of data.parts) {
    const part = parts.find((x) => toKey(x.name) === toKey(p.name));
    if (!part) {
      notes.push(`「${p.name}」はこのレシピにないので取り込みません`);
      continue;
    }
    check(part.name, p.science, part.steps.length);
    updatedParts.push({ ...part, science: buildScience(p.science, part.steps, newId, today) });
  }
  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    recipe: data.science ? { ...recipe, science: buildScience(data.science, steps, newId, today) } : null,
    parts: updatedParts,
    notes,
  };
}

import { config } from '../config';
import type { ID, Part, Recipe, TagAxis, TagValue } from '../data/types';
import { expandSelections, needsOf, selectedParts } from './combinations';
import type { Selection } from './compose';

// 質問による絞り込み。docs/spec.md > ロジック仕様 > 質問の軸選択

/** 軸ID → 答えた値ID（null＝どちらでもいい）。答えた順に並べる */
export type Answer = { axisId: ID; valueId: ID | null };

/** 絞り込みの途中の候補。残っている組み合わせだけを持つ */
export interface Candidate {
  recipe: Recipe;
  selections: Selection[];
}

const CHOICES_MIN = 2;

/** 所要時間から決まる値。所要時間がなければ null（どの値にも合う） */
export function minutesValue(axis: TagAxis, minutes: number | null): TagValue | null {
  if (minutes === null) return null;
  return axis.values.find((v) => v.maxMinutes === null || v.maxMinutes === undefined || minutes <= v.maxMinutes) ?? null;
}

/** 組み合わせが、軸の値に合うか。その軸のタグがまったくなければ、どの値にも合うとみなす */
export function fits(
  recipe: Recipe,
  parts: Map<ID, Part>,
  selection: Selection,
  axis: TagAxis,
  valueId: ID,
): boolean {
  if (axis.valueSource === 'minutes') {
    const v = minutesValue(axis, recipe.minutes);
    return v === null || v.id === valueId;
  }
  const own = recipe.tags[axis.id] ?? [];
  const fromParts = axis.partTaggable
    ? selectedParts(recipe, parts, selection).flatMap((p) => p.tags[axis.id] ?? [])
    : [];
  const tags = [...own, ...fromParts];
  return tags.length === 0 || tags.includes(valueId);
}

/** 選んだ食材をすべて使う組み合わせだけを残す（任意の材料も「使う」に数える） */
export function startCandidates(recipes: Recipe[], parts: Map<ID, Part>, ingredientIds: ID[] = []): Candidate[] {
  return recipes.flatMap((recipe) => {
    const selections = expandSelections(recipe).filter((s) => {
      if (ingredientIds.length === 0) return true;
      const needs = new Set(needsOf(recipe, parts, s).map((n) => n.ingredientId));
      return ingredientIds.every((id) => needs.has(id));
    });
    return selections.length === 0 ? [] : [{ recipe, selections }];
  });
}

function narrow(candidates: Candidate[], parts: Map<ID, Part>, axis: TagAxis, valueId: ID): Candidate[] {
  return candidates.flatMap(({ recipe, selections }) => {
    const rest = selections.filter((s) => fits(recipe, parts, s, axis, valueId));
    return rest.length === 0 ? [] : [{ recipe, selections: rest }];
  });
}

export function applyAnswers(
  candidates: Candidate[],
  parts: Map<ID, Part>,
  axes: TagAxis[],
  answers: Answer[],
): Candidate[] {
  return answers.reduce((cur, a) => {
    const axis = axes.find((x) => x.id === a.axisId);
    return axis && a.valueId !== null ? narrow(cur, parts, axis, a.valueId) : cur;
  }, candidates);
}

export interface Question {
  axis: TagAxis;
  /** 該当するレシピがある値だけ */
  choices: { value: TagValue; count: number }[];
}

/**
 * 次の質問。候補を最も均等に分けられる軸を選ぶ。
 * 候補が少なくなったか、分けられる軸がなければ null（結果を出す）。
 */
export function nextQuestion(
  candidates: Candidate[],
  parts: Map<ID, Part>,
  axes: TagAxis[],
  answers: Answer[],
): Question | null {
  if (candidates.length <= config.questionStopAt) return null;
  const questions = axes
    .filter((a) => a.askable && !answers.some((x) => x.axisId === a.id))
    .map((axis): Question & { max: number } => {
      const choices = axis.values
        .map((value) => ({ value, count: narrow(candidates, parts, axis, value.id).length }))
        .filter((c) => c.count > 0);
      return { axis, choices, max: Math.max(0, ...choices.map((c) => c.count)) };
    })
    .filter((q) => q.choices.length >= CHOICES_MIN && q.max < candidates.length)
    .sort((a, b) => a.max - b.max || a.axis.order - b.axis.order);
  const q = questions[0];
  return q ? { axis: q.axis, choices: q.choices } : null;
}

/** 食材から探すときに、最初から選んでおく食材。期限の近い順に、候補が残る範囲で選ぶ */
export function preselect(recipes: Recipe[], parts: Map<ID, Part>, expiringIds: ID[]): ID[] {
  return expiringIds.reduce<ID[]>((picked, id) => {
    const next = [...picked, id];
    return startCandidates(recipes, parts, next).length > 0 ? next : picked;
  }, []);
}

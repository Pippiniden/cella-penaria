import { config } from '../config';
import type { IngredientLine, Part, Recipe } from '../data/types';

// 分量の換算。docs/spec.md > ロジック仕様 > 分量の換算

const GRAMS = ['g', 'ml', 'cc'];
/** 単位を数の前に書くもの */
const SPOONS = ['大さじ', '小さじ'];
const CUPS = ['カップ'];

const roundTo = (value: number, step: number) => Math.max(step, Math.round(value / step) * step);

/** 1.5 → 「1と1/2」。1/4 刻みだけを分数にする */
export function fraction(value: number): string {
  const whole = Math.floor(value + 1e-9);
  const rest = Math.round((value - whole) * 4);
  const text = ['', '1/4', '1/2', '3/4'][rest] ?? '';
  if (text === '') return String(whole);
  return whole === 0 ? text : `${whole}と${text}`;
}

/** 数量と単位を「大さじ1と1/2」「150g」のように並べる */
export function amountText(amount: number, unit: string | null): string {
  const isFraction = Math.abs(amount * 4 - Math.round(amount * 4)) < 1e-6 && !GRAMS.includes(unit ?? '');
  const n = isFraction ? fraction(amount) : String(Math.round(amount * 100) / 100);
  return unit && SPOONS.includes(unit) ? `${unit}${n}` : `${n}${unit ?? ''}`;
}

export function roundAmount(amount: number, unit: string | null): number {
  const { gramStep, spoonStep, pieceStep } = config.scaling;
  if (unit !== null && GRAMS.includes(unit)) return roundTo(amount, amount < gramStep ? 1 : gramStep);
  if (unit !== null && [...SPOONS, ...CUPS].includes(unit)) return roundTo(amount, spoonStep);
  return roundTo(amount, pieceStep);
}

/** 材料の分量の表示。倍率 k が 1 なら書いたまま、それ以外は換算する */
export function lineText(line: Pick<IngredientLine, 'displayText' | 'amount' | 'unit'>, k: number): string {
  if (k === 1) return line.displayText || (line.amount === null ? '' : amountText(line.amount, line.unit));
  if (line.amount === null) {
    // 「少々」などは換算できないので、倍率を添える
    return line.displayText === '' ? '' : `${line.displayText} ×${Math.round(k * 10) / 10}`;
  }
  return amountText(roundAmount(line.amount * k, line.unit), line.unit);
}

/** パーツの材料を、使うレシピの人数分に換算する。人数が同じか、決まっていなければそのまま */
export function partForRecipe(part: Part, recipe: Pick<Recipe, 'servings'>): Part {
  if (part.servings === null || part.servings === recipe.servings) return part;
  const f = recipe.servings / part.servings;
  return {
    ...part,
    ingredients: part.ingredients.map((l) =>
      // 「少々」などは人数で変えない
      l.amount === null ? l : { ...l, amount: l.amount * f, displayText: lineText(l, f) },
    ),
  };
}

import type { Confidence, ID, Recipe, ScienceNote, ScienceStage, Step } from '../data/types';

// 科学メモ。docs/spec.md > ロジック仕様 > 科学メモ

export const CONFIDENCE_LABEL: Record<Confidence, string> = { high: '高', medium: '中', low: '低' };

/** レシピのベースの手順（スロットの差し込み位置を除く）。科学メモの手順番号はこの並びの 1 始まり */
export function baseSteps(recipe: Pick<Recipe, 'entries'>): Step[] {
  return recipe.entries.flatMap((e) => (e.type === 'step' ? [e.step] : []));
}

/** 手順の文章から作る指紋（FNV-1a）。空白の違いは無視する */
export function stepsFingerprint(steps: Step[]): string {
  let h = 0x811c9dc5;
  for (const ch of steps.map((s) => s.text.replace(/\s/g, '')).join('\n')) {
    h ^= ch.codePointAt(0) ?? 0;
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

function stageSteps(stage: Pick<ScienceStage, 'stepIds'>, steps: Step[]): Step[] {
  return steps.filter((s) => stage.stepIds.includes(s.id));
}

/** 分析したあとに手順が書き換えられた（または消えた）か */
export function isStageStale(stage: ScienceStage, steps: Step[]): boolean {
  return stepsFingerprint(stageSteps(stage, steps)) !== stage.basis;
}

/** 工程を、それが指す最後の手順のあとに表示するための対応表。手順が残っていない工程は orphans に入れる */
export function stagesByLastStep(
  note: ScienceNote,
  steps: Step[],
): { byStep: Map<ID, ScienceStage[]>; orphans: ScienceStage[] } {
  const byStep = new Map<ID, ScienceStage[]>();
  const orphans: ScienceStage[] = [];
  for (const stage of note.stages) {
    const last = stageSteps(stage, steps).at(-1);
    if (!last) {
      orphans.push(stage);
      continue;
    }
    byStep.set(last.id, [...(byStep.get(last.id) ?? []), stage]);
  }
  return { byStep, orphans };
}

/** 「手順2」「手順2〜3」「手順1・3」 */
export function stageRangeLabel(stage: ScienceStage, steps: Step[]): string {
  const nums = steps.flatMap((s, i) => (stage.stepIds.includes(s.id) ? [i + 1] : []));
  const first = nums[0];
  const last = nums.at(-1);
  if (first === undefined || last === undefined) return '';
  if (first === last) return `手順${first}`;
  const contiguous = last - first + 1 === nums.length;
  return `手順${contiguous ? `${first}〜${last}` : nums.join('・')}`;
}

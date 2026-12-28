import { describe, expect, it } from 'vitest';
import { catalog } from '../../src/data/catalog';
import { seedTagAxes } from '../../src/data/seed';
import type { Part, Recipe } from '../../src/data/types';
import { composeRecipe, defaultSelection } from '../../src/domain/compose';
import { sauceFamilies } from '../../src/data/sauce-ideas';
import { parseExchange, type ParsedOption, type ParsedRecipe, type ParsedScience } from '../../src/domain/exchange';
import { newIngredient, withCatalog } from '../../src/domain/ingredients';
import { applyScience, buildParts, buildRecipe, type BuildContext } from '../../src/domain/recipe-build';
import { baseSteps, isStageStale, stageRangeLabel, stagesByLastStep } from '../../src/domain/science';
import {
  buildPartsRequest,
  buildRecipeRequest,
  buildScienceRequest,
  type RequestContext,
} from '../../src/domain/science-request';
import { line as fixtureLine, part } from '../helpers/fixtures';

const line = (name: string, text = '') => ({ name, text, amount: null, unit: null, optional: false, substitute: null });
const step = (text: string) => ({ text, minutes: null });
const science = (steps: number[][]): ParsedScience => ({
  conclusion: '要',
  cautions: [],
  orderNote: '',
  sources: [],
  stages: steps.map((s, i) => ({
    title: `工程${i + 1}`,
    steps: s,
    happening: '何か',
    effect: '',
    ifSkipped: '',
    confidence: 'high',
    confidenceNote: '',
    priority: null,
    shortcut: '',
  })),
});
const option = (name: string) => ({
  kind: 'ソース',
  name,
  servings: null,
  tags: { 気分: ['さっぱり'], 主役: ['肉'] },
  ingredients: [line('トマト缶', '1/2缶')],
  steps: [step('煮詰める')],
  science: null,
});
const parsed: ParsedRecipe = {
  name: 'チキンソテー',
  servings: 2,
  minutes: 25,
  memo: '',
  tags: { ジャンル: ['イタリアン', '宇宙食'], 手間: ['じっくり'] },
  ingredients: [line('とりもも', '1枚'), line('謎のハーブ')],
  steps: [step('拭く'), step('焼く'), step('盛る')],
  slots: [{ name: 'ソース', after: 2, allowNone: true, default: 'トマト', options: [option('トマト'), option('きのこ')] }],
  science: science([[1, 2], [3]]),
};

function ctx(over: Partial<BuildContext> = {}): BuildContext {
  let n = 0;
  const newId = () => `id-${n++}`;
  return {
    candidates: withCatalog([], catalog),
    registeredIds: new Set(),
    parts: [],
    axes: seedTagAxes,
    createIngredient: (name) =>
      newIngredient(newId(), name, { categoryId: 'cat-other', defaultLocationId: 'loc-room', tracking: 'quantity' }),
    newId,
    today: '2026-12-27',
    ...over,
  };
}

describe('buildRecipe', () => {
  it('材料を別名でも照合し、カタログにもないものは新しく作る', () => {
    const d = buildRecipe(parsed, ctx());
    expect(d.newIngredients.map((i) => i.name)).toEqual(['トマト缶', '鶏もも肉', '謎のハーブ']);
    expect(d.recipe.ingredients[0]).toMatchObject({ ingredientId: 'ing-chicken-thigh', displayText: '1枚' });
  });

  it('登録済みの食材は登録し直さない', () => {
    const d = buildRecipe(parsed, ctx({ registeredIds: new Set(['ing-chicken-thigh']) }));
    expect(d.newIngredients.map((i) => i.name)).not.toContain('鶏もも肉');
  });

  it('知らないタグは報告し、所要時間の軸とパーツに付けられない軸は入れない', () => {
    const d = buildRecipe(parsed, ctx());
    expect(d.recipe.tags).toEqual({ 'axis-genre': ['genre-italian'] });
    expect(d.newParts[0]?.tags).toEqual({ 'axis-mood': ['mood-light'] });
    expect(d.unknownTags).toEqual(['主役：肉', 'ジャンル：宇宙食']);
  });

  it('同じ種類・名前のパーツが既にあれば、それを使う', () => {
    const first = buildRecipe(parsed, ctx());
    const existing = first.newParts[0] as Part;
    const d = buildRecipe(parsed, ctx({ parts: [existing] }));
    expect(d.reusedParts).toEqual([existing]);
    expect(d.newParts.map((p) => p.name)).toEqual(['きのこ']);
    expect(d.recipe.slots[0]?.defaultPartId).toBe(existing.id);
  });
});

describe('composeRecipe', () => {
  const d = buildRecipe(parsed, ctx());
  const parts = new Map(d.newParts.map((p) => [p.id, p]));

  it('選んだパーツを差し込み位置に入れ、手順の番号は持ち主ごとに数える', () => {
    const c = composeRecipe(d.recipe, parts, defaultSelection(d.recipe));
    expect(c.blocks.map((b) => [b.part?.name ?? null, b.steps.map((s) => s.no)])).toEqual([
      [null, [1, 2]],
      ['トマト', [1]],
      [null, [3]],
    ]);
    expect(c.ingredients.map((g) => g.heading)).toEqual([null, 'トマト']);
  });

  it('「なし」を選ぶとベースだけになる', () => {
    const slot = d.recipe.slots[0];
    const c = composeRecipe(d.recipe, parts, { [slot?.id ?? '']: null });
    expect(c.blocks).toHaveLength(1);
    expect(c.ingredients).toHaveLength(1);
  });
});

describe('科学メモ', () => {
  const { recipe, newParts } = buildRecipe(parsed, ctx());
  const steps = baseSteps(recipe);
  const note = recipe.science;
  if (!note) throw new Error('科学メモがない');

  it('工程は、指している最後の手順のあとに並ぶ', () => {
    const { byStep, orphans } = stagesByLastStep(note, steps);
    expect(byStep.get(steps[1]?.id ?? '')?.map((s) => s.title)).toEqual(['工程1']);
    expect(byStep.get(steps[2]?.id ?? '')?.map((s) => s.title)).toEqual(['工程2']);
    expect(orphans).toEqual([]);
    expect(note.stages.map((s) => stageRangeLabel(s, steps))).toEqual(['手順1〜2', '手順3']);
  });

  it('手順を書き換えた工程だけが古いと分かる（空白の違いは無視）', () => {
    const edited = steps.map((s, i) => ({ ...s, text: i === 1 ? '強火で焼く' : ` ${s.text} ` }));
    expect(note.stages.map((s) => isStageStale(s, steps))).toEqual([false, false]);
    expect(note.stages.map((s) => isStageStale(s, edited))).toEqual([true, false]);
  });

  it('手順が消えた工程は orphans に入る', () => {
    expect(stagesByLastStep(note, steps.slice(0, 2)).orphans.map((s) => s.title)).toEqual(['工程2']);
  });

  it('あとから科学メモだけを、レシピとパーツに付けられる', () => {
    const r = applyScience(
      { type: 'science', name: 'チキンソテー', science: science([[2]]), parts: [{ name: 'トマト', science: science([[1]]) }] },
      recipe,
      newParts,
      () => 'x',
      '2026-12-28',
    );
    if (!r.ok) throw new Error(r.errors.join());
    expect(r.recipe?.science?.stages[0]?.stepIds).toEqual([steps[1]?.id]);
    expect(r.parts.map((p) => [p.name, p.science?.importedOn])).toEqual([['トマト', '2026-12-28']]);
    expect(r.notes).toEqual([]);
  });

  it('手順の数が合わない結果は取り込まず、名前が違えば確認を促す', () => {
    const apply = (name: string, n: number) =>
      applyScience({ type: 'science', name, science: science([[n]]), parts: [] }, recipe as Recipe, [], () => 'x', '2026-12-28');
    expect(apply('チキンソテー', 4)).toMatchObject({ ok: false, errors: [expect.stringContaining('3個')] });
    expect(apply('別の料理', 1)).toMatchObject({ ok: true, notes: [expect.stringContaining('別の料理')] });
  });

  it('依頼文には、番号つきの手順と選んでいるパーツが入る', () => {
    const text = buildScienceRequest(recipe, newParts.slice(0, 1), () => '食材');
    expect(text).toContain('3. 盛る');
    expect(text).toContain('# パーツ「トマト」（ソース）');
    expect(text).toContain('"name": "チキンソテー"');
    expect(text).not.toContain('きのこ');
  });
});

describe('登録済みのパーツを使った取り込み', () => {
  const tomato = part('p-tomato', [], { name: 'トマトソース' });
  const reference = (name: string, kind = 'ソース') => ({ ...option(name), kind, ingredients: [], steps: [] });
  const withOptions = (...options: ParsedOption[]): ParsedRecipe => ({
    ...parsed,
    slots: [{ name: 'ソース', after: 2, allowNone: false, default: 'トマトソース', options }],
  });

  it('種類と名前だけの選択肢は、登録済みのものにつなぐ', () => {
    const d = buildRecipe(withOptions(reference('トマトソース'), option('きのこ')), ctx({ parts: [tomato] }));
    expect(d.reusedParts).toEqual([tomato]);
    expect(d.newParts.map((p) => [p.name, p.servings])).toEqual([['きのこ', 2]]);
    expect(d.recipe.slots[0]).toMatchObject({ optionPartIds: ['p-tomato', d.newParts[0]?.id], defaultPartId: 'p-tomato' });
  });

  it('種類の書き方が違っても、名前だけの選択肢なら見つける', () => {
    const d = buildRecipe(withOptions(reference('トマトソース', '仕上げ')), ctx({ parts: [tomato] }));
    expect(d.reusedParts).toEqual([tomato]);
  });

  it('見つからないものは空のパーツを作らずに知らせ、選択肢がなくなった切り替えは入れない', () => {
    const d = buildRecipe(withOptions(reference('幻のソース')), ctx());
    expect(d).toMatchObject({ missingParts: ['幻のソース'], newParts: [] });
    expect(d.recipe.slots).toEqual([]);
    expect(d.recipe.entries.every((e) => e.type === 'step')).toBe(true);
  });

  it('パーツだけの取り込みは、登録済みのものと重複を除く', () => {
    const d = buildParts(
      [option('トマトソース'), option('きのこ'), { ...option('きのこ'), servings: 4 }, { ...option('バター'), servings: 4 }],
      ctx({ parts: [tomato] }),
    );
    expect(d.skipped).toEqual([tomato]);
    expect(d.newParts.map((p) => [p.name, p.servings])).toEqual([['きのこ', 2], ['バター', 4]]);
  });
});

describe('取り込みの依頼文', () => {
  const context: RequestContext = {
    axes: seedTagAxes,
    parts: [part('a', [fixtureLine('トマト缶'), fixtureLine('にんにく')], { name: 'トマトソース' })],
    nameOf: (id) => id,
    onHand: ['卵', '牛乳'],
  };

  it('レシピ：今のタグの値を添える（所要時間から決まる軸は除く）', () => {
    const text = buildRecipeRequest(context);
    expect(text).toContain('- 気分：さっぱり、ふつう、こってり');
    expect(text).not.toContain('じっくり');
  });

  it('レシピ：登録済みのパーツと、家にあるものを渡す。なければその節ごと省く', () => {
    const text = buildRecipeRequest(context);
    expect(text).toContain('- ソース「トマトソース」：トマト缶、にんにく');
    expect(text).toContain('{ "kind": "ソース", "name": "トマトソース" }');
    expect(text).toContain('卵、牛乳');
    expect(text.trimEnd().endsWith('レシピ：')).toBe(true);
    const empty = buildRecipeRequest({ ...context, parts: [], onHand: [] });
    expect(empty).not.toContain('登録済み');
    expect(empty).not.toContain('家にあるもの');
  });

  it('パーツ：形の例がそのまま読め、パーツに付けられるタグだけを添える', () => {
    const text = buildPartsRequest(context, ['ザジキ', 'ロメスコ']);
    expect(parseExchange(text)).toMatchObject({ ok: true, data: { type: 'parts', parts: [{ servings: 2 }] } });
    expect(text).toContain('- 気分：');
    expect(text).not.toContain('- 主役：');
    expect(text).toContain('作ってほしいもの：\n- ザジキ\n- ロメスコ');
  });
});

describe('定番ソースの候補', () => {
  it('名前は重複しない', () => {
    const names = sauceFamilies.flatMap((f) => f.sauces.map((s) => s.name));
    expect(new Set(names).size).toBe(names.length);
  });
});

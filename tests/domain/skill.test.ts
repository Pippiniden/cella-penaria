import { describe, expect, it } from 'vitest';
import skill from '../../.claude/skills/recipe-science-breakdown/SKILL.md?raw';
import { catalog } from '../../src/data/catalog';
import { seedTagAxes } from '../../src/data/seed';
import { parseExchange } from '../../src/domain/exchange';
import { findIngredient } from '../../src/domain/ingredients';
import { buildRecipe } from '../../src/domain/recipe-build';

// スキルに書いた例と表が、アプリの読み取りと食い違わないことを確かめる。
const examples = [...skill.matchAll(/```json\n([\s\S]*?)```/g)].map((m) => m[1] ?? '');

describe('スキル recipe-science-breakdown', () => {
  it('JSON の例は2つ（science と recipe）で、どちらもそのまま読める', () => {
    const results = examples.map(parseExchange);
    expect(results.map((r) => (r.ok ? r.data.type : r.errors))).toEqual(['science', 'recipe']);
  });

  it('例のレシピは、タグも材料もすべて照合できる', () => {
    const r = parseExchange(examples[1] ?? '');
    if (!r.ok || r.data.type !== 'recipe') throw new Error('レシピの例を読めない');
    let n = 0;
    const draft = buildRecipe(r.data.recipe, {
      candidates: catalog,
      registeredIds: new Set(),
      parts: [],
      axes: seedTagAxes,
      createIngredient: (name) => {
        throw new Error(`カタログにない食材: ${name}`);
      },
      newId: () => `id-${n++}`,
      today: '2026-12-27',
    });
    expect(draft.unknownTags).toEqual([]);
    expect(findIngredient('鶏もも肉', draft.newIngredients)?.id).toBe('ing-chicken-thigh');
  });

  it('タグの表は、初期データのタグ軸（手入力のもの）と同じ', () => {
    for (const axis of seedTagAxes.filter((a) => a.valueSource === 'manual')) {
      const row = skill.split('\n').find((l) => l.startsWith(`| ${axis.name} |`));
      const values = row?.split('|')[2]?.trim().split('、').map((v) => v.normalize('NFKC'));
      expect(values, axis.name).toEqual(axis.values.map((v) => v.name.normalize('NFKC')));
    }
  });
});

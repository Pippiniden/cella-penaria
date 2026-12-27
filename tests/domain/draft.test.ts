import { describe, expect, it } from 'vitest';
import { addSlot, blankRecipe, cleanPart, cleanRecipe, removeSlot } from '../../src/domain/draft';
import { line, part, slot } from '../helpers/fixtures';

const step = (id: string, text: string) => ({ type: 'step' as const, step: { id, text, minutes: null } });

describe('cleanRecipe', () => {
  it('空の手順と、選択肢のないスロットを除く', () => {
    let r = addSlot(blankRecipe('r'), slot('ソース', ['a']));
    r = addSlot(r, slot('空', []));
    r = { ...r, name: ' カレー ', entries: [step('1', ' 切る '), ...r.entries, step('2', '  ')] };
    const c = cleanRecipe(r);
    expect(c.name).toBe('カレー');
    expect(c.slots.map((s) => s.id)).toEqual(['ソース']);
    expect(c.entries).toEqual([step('1', '切る'), { type: 'slot', slotId: 'ソース' }]);
  });

  it('外した選択肢が既定のままなら、残った選択肢か「なし」に直す', () => {
    const fix = (over: Parameters<typeof slot>[2]) =>
      cleanRecipe(addSlot(blankRecipe('r'), slot('s', ['b'], { defaultPartId: '消えた', ...over }))).slots[0]?.defaultPartId;
    expect(fix({})).toBe('b');
    expect(fix({ allowNone: true })).toBeNull();
  });

  it('材料から外した食材の代用の上書きも消す', () => {
    const r = {
      ...blankRecipe('r'),
      ingredients: [line('卵')],
      overrides: [
        { ingredientId: '卵', rule: 'noSubstitute' as const },
        { ingredientId: '牛乳', rule: 'noSubstitute' as const },
      ],
    };
    expect(cleanRecipe(r).overrides.map((o) => o.ingredientId)).toEqual(['卵']);
  });

  it('スロットを消すと、手順の差し込み位置も消える', () => {
    expect(removeSlot(addSlot(blankRecipe('r'), slot('s', ['a'])), 's')).toEqual(blankRecipe('r'));
  });
});

describe('cleanPart', () => {
  it('前後の空白と空の手順を除く', () => {
    const p = part('p', [], { name: ' ソース ', kind: '', steps: [{ id: '1', text: ' ', minutes: null }] });
    expect(cleanPart(p)).toMatchObject({ name: 'ソース', kind: 'パーツ', steps: [] });
  });
});

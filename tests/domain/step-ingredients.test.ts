import { describe, expect, it } from 'vitest';
import { linesInStep } from '../../src/domain/step-ingredients';
import { line } from '../helpers/fixtures';

const names: Record<string, string[]> = {
  鶏: ['鶏もも肉', '鶏もも'],
  塩: ['塩', 'しお'],
  水: ['水', 'お湯'],
  油: ['サラダ油', '油'],
  ごま油: ['ごま油'],
  酢: ['酢', 'す'],
  ポン酢: ['ポン酢'],
  にんにく: ['にんにく'],
};
const find = (text: string, ids = Object.keys(names)) =>
  linesInStep(text, ids.map((id) => line(id)), (id) => names[id] ?? []).map((l) => l.ingredientId);

describe('linesInStep', () => {
  it('文章に出てくる順に、材料の行を返す', () => {
    expect(find('にんにくを炒め、塩と鶏もも肉を入れる')).toEqual(['にんにく', '塩', '鶏']);
  });
  it('長い名前の一部だけを拾わない', () => {
    expect(find('ごま油とポン酢をかける')).toEqual(['ごま油', 'ポン酢']);
  });
  it('食材のことではない言葉は数えない', () => {
    expect(find('鶏肉の水気を拭く')).toEqual(['鶏']);
    expect(find('水を加え、水分を飛ばす')).toEqual(['水']);
    expect(find('混ぜてすぐ盛る')).toEqual([]);
  });
});

import { describe, expect, it } from 'vitest';
import { seedTagAxes } from '../../src/data/seed';
import type { Tags } from '../../src/data/types';
import { applyAnswers, nextQuestion, preselect, startCandidates } from '../../src/domain/questions';
import { byId, line, part, recipe, slot } from '../helpers/fixtures';

const tags = (role?: string, genre?: string): Tags => ({
  ...(role ? { 'axis-role': [`role-${role}`] } : {}),
  ...(genre ? { 'axis-genre': [`genre-${genre}`] } : {}),
});
const none = byId([part('x', [])]);
const names = (rows: ReturnType<typeof startCandidates>) => rows.map((c) => c.recipe.name);

describe('質問の軸選択', () => {
  // 主菜4・副菜2、ジャンルは全部和食
  const recipes = [1, 2, 3, 4, 5, 6].map((n) =>
    recipe(`r${n}`, { tags: tags(n <= 4 ? 'main' : 'side', 'washoku'), minutes: n <= 3 ? 10 : 25 }),
  );

  it('最も均等に分けられる軸から聞き、全部が同じ値の軸は聞かない', () => {
    const q = nextQuestion(startCandidates(recipes, none), none, seedTagAxes, []);
    expect(q?.axis.name).toBe('手間');
    expect(q?.choices.map((c) => [c.value.name, c.count])).toEqual([
      ['15分以内', 3],
      ['30分くらい', 3],
    ]);
  });

  it('答えた軸は聞かず、分けられる軸がなくなれば終わる', () => {
    const all = startCandidates(recipes, none);
    const skipTime = [{ axisId: 'axis-time', valueId: null }];
    expect(nextQuestion(all, none, seedTagAxes, skipTime)?.axis.name).toBe('位置づけ');
    expect(nextQuestion(all, none, seedTagAxes, [...skipTime, { axisId: 'axis-role', valueId: null }])).toBeNull();
  });

  it('候補が5件以下なら聞かずに結果を出す', () => {
    expect(nextQuestion(startCandidates(recipes.slice(0, 5), none), none, seedTagAxes, [])).toBeNull();
  });
});

describe('答えによる絞り込み', () => {
  const parts = byId([
    part('トマト', [line('トマト缶')], { tags: { 'axis-mood': ['mood-light'], 'axis-genre': ['genre-italian'] } }),
    part('クリーム', [line('生クリーム')], { tags: { 'axis-mood': ['mood-rich'], 'axis-genre': ['genre-french'] } }),
  ]);
  const saute = recipe('ソテー', { ingredients: [line('鶏肉')], slots: [slot('s', ['トマト', 'クリーム'])] });
  const start = startCandidates([saute, recipe('タグなし')], parts);
  const answer = (...pairs: [string, string][]) =>
    applyAnswers(start, parts, seedTagAxes, pairs.map(([axisId, valueId]) => ({ axisId, valueId })));

  it('パーツのタグで合う組み合わせだけが残る。タグのないレシピは残る', () => {
    const rows = answer(['axis-mood', 'mood-rich']);
    expect(names(rows)).toEqual(['ソテー', 'タグなし']);
    expect(rows[0]?.selections).toEqual([{ s: 'クリーム' }]);
  });

  it('複数の答えは、1つの組み合わせで全部満たさなければならない', () => {
    expect(names(answer(['axis-mood', 'mood-rich'], ['axis-genre', 'genre-italian']))).toEqual(['タグなし']);
  });

  it('食材から探すときは、選んだ食材をすべて使う組み合わせだけ', () => {
    const rows = startCandidates([saute, recipe('タグなし')], parts, ['鶏肉', 'トマト缶']);
    expect(names(rows)).toEqual(['ソテー']);
    expect(rows[0]?.selections).toEqual([{ s: 'トマト' }]);
  });

  it('最初から選ぶ食材は、候補が残る範囲で期限の近い順', () => {
    expect(preselect([saute], parts, ['鶏肉', '白菜', '生クリーム', 'トマト缶'])).toEqual(['鶏肉', '生クリーム']);
  });
});

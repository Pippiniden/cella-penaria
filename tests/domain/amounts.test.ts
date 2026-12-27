import { describe, expect, it } from 'vitest';
import { parseLine, parseLines, splitSteps } from '../../src/domain/line-parse';
import { fraction, lineText } from '../../src/domain/scaling';

const l = (displayText: string, amount: number | null = null, unit: string | null = null) => ({ displayText, amount, unit });

describe('分量の換算', () => {
  it('1倍なら、書いたまま表示する', () => {
    expect(lineText(l('1枚(300g)', 300, 'g'), 1)).toBe('1枚(300g)');
    expect(lineText(l('', 2, '個'), 1)).toBe('2個');
  });

  it.each([
    ['g は5刻み', l('', 125, 'g'), 1.5, '190g'],
    ['5g 未満は1刻み', l('', 2, 'g'), 1.5, '3g'],
    ['大さじは1/4刻みの分数で、単位が先', l('', 1, '大さじ'), 1.5, '大さじ1と1/2'],
    ['小さじを半分に', l('', 0.5, '小さじ'), 0.5, '小さじ1/4'],
    ['カップ', l('', 0.5, 'カップ'), 1.5, '3/4カップ'],
    ['個は1/2刻み', l('', 1, '個'), 1.5, '1と1/2個'],
    ['0にはしない', l('', 1, '個'), 0.1, '1/2個'],
    ['数量がなければ倍率を添える', l('少々'), 1.5, '少々 ×1.5'],
  ])('%s', (_, line, k, text) => {
    expect(lineText(line, k)).toBe(text);
  });

  it('分数の表示', () => {
    expect([0.25, 1, 2.75].map(fraction)).toEqual(['1/4', '1', '2と3/4']);
  });
});

describe('材料の行の読み取り', () => {
  it.each([
    ['鶏もも肉 300g', '鶏もも肉', '300g', 300, 'g'],
    ['玉ねぎ1個', '玉ねぎ', '1個', 1, '個'],
    ['醤油　大さじ１と1/2', '醤油', '大さじ1と1/2', 1.5, '大さじ'],
    ['・塩…少々', '塩', '少々', null, null],
    ['A 酢：大さじ1', '酢', '大さじ1', 1, '大さじ'],
    ['鶏もも肉(皮つき) 1枚(約250g)', '鶏もも肉(皮つき)', '1枚(約250g)', 250, 'g'],
    ['じゃがいも 2〜3個', 'じゃがいも', '2〜3個', null, null],
    ['水 1/2カップ', '水', '1/2カップ', 0.5, 'カップ'],
    ['大葉', '大葉', '', null, null],
    ['7分づき米 2合', '7分づき米', '2合', 2, '合'],
  ])('%s', (raw, name, displayText, amount, unit) => {
    expect(parseLine(raw)).toEqual({ name, displayText, amount, unit });
  });

  it('空行は飛ばす', () => {
    expect(parseLines('卵 2個\n\n ・ \n塩 少々').map((x) => x.name)).toEqual(['卵', '塩']);
  });
});

describe('手順の貼り付け', () => {
  it('番号や記号を外して、行ごとに分ける', () => {
    expect(splitSteps('1. 切る\n２．炒める\n③煮る\n\n・盛る\n10分休ませる')).toEqual(['切る', '炒める', '煮る', '盛る', '10分休ませる']);
  });
});

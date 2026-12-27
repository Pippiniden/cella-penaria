import { describe, expect, it } from 'vitest';
// @ts-expect-error 変換スクリプトは型のない JavaScript
import { parseFoods, toAliases, toDensity, toNumber } from '../../tools/build-foods/parse.mjs';

describe('成分表の変換', () => {
  it('微量・推定値・未測定・印つきの値', () => {
    expect(['Tr', '(Tr)', '(5.1)', '14.0†', '64.900000000000006', '-', '', '7.0000000000000007E-2'].map(toNumber)).toEqual([
      0, 0, 5.1, 14, 64.9, null, null, 0.07,
    ]);
    expect(() => toNumber('不明')).toThrow();
  });
  it('備考から100mlの重さを取り出す', () => {
    expect(toDensity('試料： 精製油\n(100 g：109mL、100 mL：92g)')).toBe(92);
    expect(toDensity('浸出法： 茶 10 g/90 °C 430 mL、1分')).toBeNull();
  });
  it('備考から別名を取り出す', () => {
    expect(toAliases('別名： なんばん、赤とうがらし、たかのつめ\n試料： 辛味種')).toEqual(['なんばん', '赤とうがらし', 'たかのつめ']);
    expect(toAliases('廃棄部位： へた')).toEqual([]);
  });
  it('列は成分識別子から探す', () => {
    const rows = [
      { BJ: '更新日：2026年3月27日' },
      { B: '食\n品\n番\n号', BJ: '備　　考' },
      { D: '食　品　名' },
      { D: '成分識別子', G: 'ENERC_KCAL', J: 'PROT-', M: 'FAT-', S: 'FIB-', U: 'CHOCDF-', BI: 'NACL_EQ' },
      { B: '17007', D: '（しょうゆ類）　こいくちしょうゆ', G: '76', J: '7.7', M: '0', S: '(Tr)', U: '7.9', BI: '14.5' },
    ];
    expect(parseFoods(rows)).toEqual({
      updated: '2026-03-27',
      foods: [
        { code: '17007', name: '（しょうゆ類） こいくちしょうゆ', aliases: [], kcal: 76, protein: 7.7, fat: 0, carb: 7.9, fiber: 0, salt: 14.5, gramsPer100ml: null },
      ],
    });
  });
});

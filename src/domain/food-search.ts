import type { Food } from '../data/types';
import { matchKind, toKey } from './normalize';
import { foodLabel } from './nutrition';

// 成分表の食品をさがす。docs/spec.md > ロジック仕様 > 成分表の食品の検索

export interface IndexedFood {
  food: Food;
  /** 分類を外した名前と別名 */
  names: string[];
  /** 分類も含めた名前 */
  full: string;
  /** 買ってきたままの形。ゆで・焼きや、肉の赤身だけ・脂身だけより先に出す */
  asBought: boolean;
}

/** 2,500件あるので、正規化は最初に1回だけ行う */
export const indexFoods = (foods: Food[]): IndexedFood[] =>
  foods.map((food) => ({
    food,
    names: [foodLabel(food), ...food.aliases].map(toKey),
    full: toKey(food.name),
    asBought: /生$/.test(food.name) && !/(赤肉|脂身) 生$/.test(food.name),
  }));

/** 成分表は動物名をひらがなで書き、部位と分けて並べる */
const ANIMALS: Record<string, string> = { 豚: 'ぶた', 牛: 'うし', 鶏: 'にわとり', 羊: 'めんよう' };

/** 「豚ロース肉」→「ぶた」「ロース」 */
function toWords(query: string): string[] {
  const spaced = query.normalize('NFKC').replace(/[豚牛鶏羊](?!乳|卵|脂)/g, (ch) => ` ${ANIMALS[ch] ?? ch} `);
  const words = spaced.split(/[\s、,]+/).filter((w) => toKey(w) !== '');
  return spaced === query.normalize('NFKC') ? words : words.map((w) => w.replace(/(.)肉$/, '$1')).filter((w) => w !== '肉');
}

const RANK = { exact: 0, prefix: 1, partial: 2 } as const;

/** 言葉をすべて含む食品を、名前の合い方が強い順 → 買ってきたままの形 → 名前の短い順に並べる */
export function searchFoods(
  query: string,
  index: IndexedFood[],
  /** 同じ食材の別の書き方（「人参」→「にんじん」） */
  synonymsOf: (word: string) => string[],
): Food[] {
  const words = toWords(query).map((w) => [...new Set([w, ...synonymsOf(w)].map(toKey))]);
  if (words.length === 0) return [];
  return index
    .flatMap(({ food, names, full, asBought }) => {
      let rank = 0;
      for (const alternatives of words) {
        const ranks = alternatives.flatMap((key) => {
          const kind = matchKind(key, names);
          return kind ? [RANK[kind]] : full.includes(key) ? [3] : [];
        });
        if (ranks.length === 0) return [];
        rank += Math.min(...ranks);
      }
      return [{ food, rank, asBought, length: names[0]?.length ?? 0 }];
    })
    .sort((a, b) => a.rank - b.rank || Number(b.asBought) - Number(a.asBought) || a.length - b.length)
    .map((x) => x.food);
}

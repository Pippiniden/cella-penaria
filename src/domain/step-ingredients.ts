import type { IngredientLine } from '../data/types';
import { toKey } from './normalize';

// 手順の文章に出てくる食材を探す（調理モードで分量を添えるため）。
// docs/spec.md > ロジック仕様 > 手順に出てくる食材

/** 食材名を含むが、食材のことではない言葉。先に消してから探す */
const NOT_INGREDIENTS = ['水気', '水分', '水切り', '水けを', '水洗い', '塩気', '塩味', '酒蒸し', '油を切', '粉っぽ', '米粒'].map(toKey);
const BLANK = '\u0000';

/**
 * 文章に出てくる材料の行を、出てくる順に返す。
 * 長い名前から順に見つけて消していくので、「ごま油」の中の「油」や「ポン酢」の中の「酢」を拾わない。
 */
export function linesInStep(
  text: string,
  lines: IngredientLine[],
  namesOf: (ingredientId: string) => string[],
): IngredientLine[] {
  let rest = toKey(text);
  for (const w of NOT_INGREDIENTS) rest = rest.replaceAll(w, BLANK);

  const words = lines
    .flatMap((line) =>
      namesOf(line.ingredientId).flatMap((n) => {
        const key = toKey(n);
        // 「鶏もも肉」は、手順では「鶏肉」「鶏もも」「肉」と書かれることが多い
        const short = /肉$/.test(key) && key.length > 2 ? [`${key[0] ?? ''}肉`] : [];
        return [key, ...short].map((k) => ({ key: k, line }));
      }),
    )
    .filter((w) => w.key !== '' && !/^[ぁ-ん]$/.test(w.key))
    .sort((a, b) => b.key.length - a.key.length);

  const found = new Map<string, { at: number; line: IngredientLine }>();
  for (const { key, line } of words) {
    const at = rest.indexOf(key);
    if (at < 0) continue;
    const cur = found.get(line.id);
    if (!cur || at < cur.at) found.set(line.id, { at, line });
    rest = rest.replaceAll(key, BLANK.repeat(key.length));
  }
  return [...found.values()].sort((a, b) => a.at - b.at).map((f) => f.line);
}

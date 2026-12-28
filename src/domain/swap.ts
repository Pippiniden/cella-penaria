import type { ID, Part, Recipe, Slot, Substitute } from '../data/types';
import type { Kitchen } from './kitchen';
import { judgeIngredient } from './matching';
import { toKey } from './normalize';

// 切り替えの入れ替え候補。docs/spec.md > ロジック仕様 > 入れ替えの候補

/** あるもので作れる | 代用すれば作れる | 在庫に登録がなく、家にあるか分からないものを使う | 足りないものがある */
export type SwapGroup = 'ready' | 'substitute' | 'check' | 'missing';

export const SWAP_GROUPS: readonly SwapGroup[] = ['ready', 'substitute', 'check', 'missing'];

export interface SwapChoice {
  part: Part;
  group: SwapGroup;
  /** レシピに登録した選択肢か */
  registered: boolean;
  missing: ID[];
  substituted: { ingredientId: ID; substitute: Substitute }[];
  /** 「ある」とみなしているが、在庫に登録がない食材 */
  unlisted: ID[];
  /** このパーツで使い切れる、期限が近い食材 */
  expiring: ID[];
}

/** そのスロットに入れられるパーツ。登録した選択肢と、同じ種類のパーツすべて */
export function swappableParts(slot: Slot, parts: Map<ID, Part>): Part[] {
  const kinds = new Set([slot.name, ...slot.optionPartIds.flatMap((id) => parts.get(id)?.kind ?? [])].map(toKey));
  return [...parts.values()].filter((p) => slot.optionPartIds.includes(p.id) || kinds.has(toKey(p.kind)));
}

/** 入れ替えの候補を、作りやすい順に並べる。staples は、在庫に登録がなくても確かめなくてよい食材 */
export function swapChoices(
  recipe: Recipe,
  slot: Slot,
  parts: Map<ID, Part>,
  kitchen: Kitchen,
  staples: ReadonlySet<ID>,
): SwapChoice[] {
  const choices = swappableParts(slot, parts).map((part): SwapChoice => {
    const c: SwapChoice = {
      part,
      group: 'ready',
      registered: slot.optionPartIds.includes(part.id),
      missing: [],
      substituted: [],
      unlisted: [],
      expiring: [],
    };
    for (const id of new Set(part.ingredients.map((l) => l.ingredientId))) {
      const optional = part.ingredients.every((l) => l.ingredientId !== id || l.optional);
      const j = judgeIngredient({ ingredientId: id, optional }, recipe, kitchen);
      if (j.state === 'missing') c.missing.push(id);
      if (j.state === 'substitute') c.substituted.push({ ingredientId: id, substitute: j.substitute });
      if (j.state === 'have' && !optional && !kitchen.listed(id) && !staples.has(id)) c.unlisted.push(id);
      if (kitchen.expiring.has(id)) c.expiring.push(id);
    }
    c.group =
      c.missing.length > 0
        ? 'missing'
        : c.unlisted.length > 0
          ? 'check'
          : c.substituted.length > 0
            ? 'substitute'
            : 'ready';
    return c;
  });
  return choices.sort(
    (a, b) =>
      SWAP_GROUPS.indexOf(a.group) - SWAP_GROUPS.indexOf(b.group) ||
      a.missing.length - b.missing.length ||
      a.unlisted.length - b.unlisted.length ||
      b.expiring.length - a.expiring.length ||
      Number(b.registered) - Number(a.registered) ||
      a.part.name.localeCompare(b.part.name, 'ja'),
  );
}

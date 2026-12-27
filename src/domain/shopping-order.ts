import type { Category, ID, Ingredient, ShoppingItem } from '../data/types';

// 買い物リストの並び。docs/spec.md > ロジック仕様 > 買い物リストの並び

export interface ShoppingGroup<T> {
  categoryId: ID | null;
  name: string;
  items: T[];
}

/** カテゴリの売り場順にまとめる。同じカテゴリの中は追加した順。カテゴリが分からないものは最後の「その他」 */
export function groupShopping<T extends ShoppingItem>(
  items: T[],
  ingredients: Map<ID, Ingredient>,
  categories: Category[],
): ShoppingGroup<T>[] {
  const sorted = [...categories].sort((a, b) => a.order - b.order);
  const other = sorted.find((c) => c.id === 'cat-other');
  const groups = new Map<ID | null, T[]>();
  for (const item of [...items].sort((a, b) => a.addedAt - b.addedAt)) {
    const cat = item.ingredientId ? ingredients.get(item.ingredientId)?.categoryId : undefined;
    const key = sorted.some((c) => c.id === cat) ? (cat ?? null) : (other?.id ?? null);
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  const result: ShoppingGroup<T>[] = sorted.flatMap((c) => {
    const rows = groups.get(c.id);
    return rows ? [{ categoryId: c.id, name: c.name, items: rows }] : [];
  });
  const rest = groups.get(null);
  if (rest) result.push({ categoryId: null, name: 'その他', items: rest });
  return result;
}

/** 共有用のテキスト。まだ買っていないものだけ */
export function shoppingText<T extends ShoppingItem>(
  groups: ShoppingGroup<T>[],
  nameOf: (item: T) => string,
): string {
  return groups
    .flatMap((g) => g.items)
    .filter((i) => !i.checked)
    .map((i) => `・${nameOf(i)}`)
    .join('\n');
}

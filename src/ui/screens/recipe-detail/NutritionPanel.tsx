import { useState } from 'react';
import { Link } from 'react-router';
import { catalog } from '../../../data/catalog';
import { foodLinks } from '../../../data/food-links';
import type { ID, IngredientLine } from '../../../data/types';
import {
  calcNutrition,
  foodLabel,
  linkOf,
  NUTRIENTS,
  nutrientText,
  type Nutrient,
  type NutritionResult,
  type SkipReason,
} from '../../../domain/nutrition';
import { IconChevron } from '../../components/icons';
import { Sheet } from '../../components/Sheet';
import { useFoods } from '../../hooks/useFoods';
import type { RecipeBook } from '../../hooks/useRecipeBook';

// 1人分の栄養。docs/spec.md > 画面仕様 > レシピ詳細

const LABEL: Record<Nutrient, string> = {
  kcal: 'エネルギー',
  protein: 'たんぱく質',
  fat: '脂質',
  carb: '炭水化物',
  fiber: '食物繊維',
  salt: '塩分',
};

const REASON: Record<SkipReason, string> = {
  noAmount: '分量が数で書かれていない',
  noWeight: 'この単位の重さが分からない',
  noFood: '成分表の食品が決まっていない',
};

interface Props {
  lines: IngredientLine[];
  /** レシピのもとの人数。人数を変えても1人分は変わらない */
  servings: number;
  book: RecipeBook;
}

export function NutritionPanel({ lines, servings, book }: Props) {
  const foods = useFoods();
  const [open, setOpen] = useState(false);
  if (!foods) return null;
  const result = calcNutrition(
    lines,
    servings,
    (id) => {
      const ingredient = book.ingredients.get(id);
      return ingredient && linkOf(ingredient, catalog, foodLinks);
    },
    foods.byCode,
  );
  if (result.rows.length === 0) return null;

  return (
    <>
      <div className="band mt-5">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="1人分の栄養の内訳を見る"
          className="flex w-full items-center gap-3 px-4 py-3 text-left"
        >
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline gap-2">
              <span className="text-muted">1人分</span>
              <span className="text-xl font-semibold tabular-nums">約{nutrientText('kcal', result.total.kcal)}</span>
            </span>
            <span className="mt-1 flex flex-wrap gap-x-3 text-[0.9375rem]">
              {NUTRIENTS.filter((n) => n !== 'kcal').map((n) => (
                <span key={n} className="whitespace-nowrap">
                  <span className="text-muted">{LABEL[n]}</span>{' '}
                  <span className="tabular-nums">{nutrientText(n, result.total[n])}</span>
                </span>
              ))}
            </span>
            {result.skipped.length > 0 && (
              <span className="mt-1 block text-sm text-muted">{result.skipped.length}品は計算に入っていません</span>
            )}
          </span>
          <IconChevron className="size-4 shrink-0 text-muted" />
        </button>
      </div>
      {open && (
        <Breakdown
          result={result}
          nameOf={book.nameOf}
          source={`日本食品標準成分表（${foods.table.version}年、${foods.table.updated}更新）`}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

function Breakdown({
  result,
  nameOf,
  source,
  onClose,
}: {
  result: NutritionResult;
  nameOf: (id: ID) => string;
  source: string;
  onClose: () => void;
}) {
  const rows = [...result.rows].sort((a, b) => b.values.kcal - a.values.kcal);
  const noFiber = rows.filter((r) => r.food.fiber === null && r.grams >= 5);
  return (
    <Sheet title="1人分の栄養" onClose={onClose}>
      <table className="w-full text-[0.9375rem] tabular-nums">
        <thead className="text-sm text-muted">
          <tr>
            <th className="py-1 text-left font-normal">材料（全部で使う重さ）</th>
            <th className="py-1 text-right font-normal">kcal</th>
            <th className="py-1 pl-3 text-right font-normal">塩分</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line border-y border-line">
          {rows.map((r, i) => (
            <tr key={i}>
              <td className="py-2">
                {nameOf(r.ingredientId)} {Math.round(r.grams * 10) / 10}g
                <span className="block text-sm text-muted">{foodLabel(r.food)}</span>
              </td>
              <td className="py-2 text-right align-top">{Math.round(r.values.kcal)}</td>
              <td className="py-2 pl-3 text-right align-top">{nutrientText('salt', r.values.salt)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {result.skipped.length > 0 && (
        <section className="pt-5">
          <h3 className="font-label text-lg font-semibold">計算に入っていないもの</h3>
          <ul className="divide-y divide-line">
            {result.skipped.map((s, i) => (
              <li key={i} className="flex min-h-12 items-center justify-between gap-3">
                <span>
                  {nameOf(s.ingredientId)}
                  <span className="block text-sm text-muted">{REASON[s.reason]}</span>
                </span>
                {s.reason !== 'noAmount' && (
                  <Link
                    to={`/settings/ingredients/${s.ingredientId}`}
                    className="flex min-h-11 shrink-0 items-center font-semibold text-accent"
                  >
                    決める
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="space-y-1.5 pt-5 pb-2 text-sm leading-relaxed text-muted">
        <p>
          生の材料の値を足した目安です。1個・1本や大さじの重さはおおよその値で、捨てる煮汁や揚げ油も含みます。
        </p>
        {noFiber.length > 0 && (
          <p>食物繊維は、測定値のない{[...new Set(noFiber.map((r) => nameOf(r.ingredientId)))].join('・')}を除いた値です。</p>
        )}
        <p>出典：{source}をもとに計算</p>
      </div>
    </Sheet>
  );
}

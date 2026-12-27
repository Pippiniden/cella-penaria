import { useState } from 'react';
import { config } from '../../config';
import type { Level, Recipe } from '../../data/types';
import type { Selection } from '../../domain/compose';
import { addDays, todayStr } from '../../domain/date';
import { planDeductions, type Deduction } from '../../domain/deduction';
import { recordCooked } from '../actions/cook';
import type { RecipeBook } from '../hooks/useRecipeBook';
import { Button, Field, Segmented, Stepper, TextInput } from './controls';
import { Sheet } from './Sheet';
import { LEVEL_OPTIONS } from './StockFields';
import { useNotice } from './Undo';

// 作った確認シート。docs/spec.md > 画面仕様 > 作った確認シート

const AFTER_OPTIONS = [
  { value: 'used', label: '使い切り' },
  { value: 'low', label: '少し残る' },
  { value: 'keep', label: 'そのまま' },
] as const;

export function CookedSheet({
  recipe,
  selection,
  servings,
  book,
  onClose,
  onDone,
}: {
  recipe: Recipe;
  selection: Selection;
  servings: number;
  book: RecipeBook;
  onClose: () => void;
  onDone: () => void;
}) {
  const notice = useNotice();
  const today = todayStr();
  const [plan, setPlan] = useState<Deduction[]>(() =>
    planDeductions({
      recipe,
      parts: book.parts,
      selection,
      k: servings / recipe.servings,
      kitchen: book.kitchen,
      stock: book.stock,
      trackingOf: (id) => book.ingredients.get(id)?.tracking ?? 'expiry',
    }),
  );
  const [leftover, setLeftover] = useState(false);
  const [until, setUntil] = useState(() => addDays(today, config.leftoverShelfLifeDays));
  const [note, setNote] = useState('');

  const change = (d: Deduction) => setPlan(plan.map((x) => (x.ingredientId === d.ingredientId ? d : x)));
  const food = plan.filter((d) => d.kind !== 'quantity');
  const seasonings = plan.filter((d) => d.kind === 'quantity');

  return (
    <Sheet
      title="作った"
      onClose={onClose}
      footer={
        <Button
          variant="primary"
          className="w-full"
          onClick={async () => {
            const undo = await recordCooked({
              recipe,
              selection,
              servings,
              plan,
              note,
              leftoverUntil: leftover ? until : undefined,
            });
            notice({ message: `${recipe.name}を記録しました`, undo });
            onDone();
          }}
        >
          記録する
        </Button>
      }
    >
      <p className="font-label text-lg font-semibold">{recipe.name}</p>
      {food.length > 0 && (
        <Field label="使った食材">
          <ul className="band">
            {food.map((d) => (
              <li key={d.ingredientId} className="flex items-center justify-between gap-2 py-1.5 pr-3 pl-4">
                <span className="min-w-0 leading-snug">
                  {book.nameOf(d.ingredientId)}
                  {d.kind === 'count' && <span className="block text-sm text-muted">在庫 {d.max}個</span>}
                </span>
                {d.kind === 'count' ? (
                  <Stepper
                    label={`${book.nameOf(d.ingredientId)}を使った数`}
                    value={d.used}
                    max={d.max}
                    suffix="個"
                    onChange={(used) => change({ ...d, used })}
                  />
                ) : (
                  <Segmented
                    label={book.nameOf(d.ingredientId)}
                    value={d.after}
                    options={AFTER_OPTIONS}
                    onChange={(after) => change({ ...d, after })}
                    className="w-56 shrink-0"
                  />
                )}
              </li>
            ))}
          </ul>
        </Field>
      )}
      {seasonings.length > 0 && (
        <Field label="調味料・ストックの残り" hint="「少ない」「ない」にすると、買い物リストに入ります">
          <ul className="band">
            {seasonings.map((d) => (
              <li key={d.ingredientId} className="flex items-center justify-between gap-2 py-1.5 pr-3 pl-4">
                <span className="min-w-0 leading-snug">{book.nameOf(d.ingredientId)}</span>
                <Segmented<Level>
                  label={`${book.nameOf(d.ingredientId)}の残り`}
                  value={d.after}
                  options={LEVEL_OPTIONS}
                  onChange={(after) => change({ ...d, after })}
                  className="w-48 shrink-0"
                />
              </li>
            ))}
          </ul>
        </Field>
      )}
      {plan.length === 0 && <p className="py-2 text-muted">在庫に入れている食材は使っていません。</p>}

      <label className="mt-2 flex min-h-12 items-center gap-3">
        <input
          type="checkbox"
          className="size-5 accent-accent"
          checked={leftover}
          onChange={(e) => setLeftover(e.target.checked)}
        />
        残りを作り置きとして冷蔵庫に入れる
      </label>
      {leftover && (
        <Field label="作り置きの期限">
          <TextInput type="date" aria-label="作り置きの期限" value={until} min={today} onChange={(e) => setUntil(e.target.value || until)} />
        </Field>
      )}
      <Field label="次に作るときのメモ">
        <TextInput
          aria-label="次に作るときのメモ"
          placeholder="もう少し薄味で"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </Field>
    </Sheet>
  );
}

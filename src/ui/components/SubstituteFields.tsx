import { useState } from 'react';
import { newId } from '../../data/repos/base';
import type { ID, Ingredient, Substitute } from '../../data/types';
import { Button, TextInput } from './controls';
import { IconClose } from './icons';
import { IngredientPickerSheet } from './IngredientPicker';

// 代用ルール1つの入力（複数の食材を組み合わせられる）。食材マスタと、レシピごとの上書きで使う。

export const blankSubstitute = (): Substitute => ({ id: newId(), items: [], note: '' });

export function SubstituteFields({
  value,
  nameOf,
  onAddIngredient,
  onChange,
  onRemove,
}: {
  value: Substitute;
  nameOf: (id: ID) => string;
  /** 選んだ食材がまだ登録されていないかもしれないので、保存のために知らせる */
  onAddIngredient: (i: Ingredient) => void;
  onChange: (s: Substitute) => void;
  onRemove?: () => void;
}) {
  const [picking, setPicking] = useState(false);
  const setItem = (n: number, amountText: string) =>
    onChange({ ...value, items: value.items.map((i, m) => (m === n ? { ...i, amountText } : i)) });

  return (
    <div className="rounded-lg border border-line bg-surface p-3">
      {value.items.map((item, n) => (
        <div key={item.ingredientId} className="flex items-center gap-2 pb-2">
          <span className="min-w-0 flex-1 truncate font-label text-lg font-semibold">{nameOf(item.ingredientId)}</span>
          <TextInput
            aria-label={`${nameOf(item.ingredientId)}の分量`}
            placeholder="分量"
            className="w-28!"
            value={item.amountText}
            onChange={(e) => setItem(n, e.target.value)}
          />
          <button
            type="button"
            aria-label={`${nameOf(item.ingredientId)}を外す`}
            onClick={() => onChange({ ...value, items: value.items.filter((_, m) => m !== n) })}
            className="grid size-11 place-items-center text-muted"
          >
            <IconClose className="size-5" />
          </button>
        </div>
      ))}
      <Button className="w-full" onClick={() => setPicking(true)}>
        {value.items.length === 0 ? '代わりに使う食材を選ぶ' : '一緒に使う食材を足す'}
      </Button>
      <TextInput
        aria-label="代用したときの説明"
        placeholder="味の違いや、入れるタイミング"
        className="mt-2"
        value={value.note}
        onChange={(e) => onChange({ ...value, note: e.target.value })}
      />
      {onRemove && (
        <Button variant="danger" className="mt-1 w-full" onClick={onRemove}>
          この代用を消す
        </Button>
      )}
      {picking && (
        <IngredientPickerSheet
          title="代わりに使う食材"
          onClose={() => setPicking(false)}
          onPick={(i) => {
            onAddIngredient(i);
            if (!value.items.some((x) => x.ingredientId === i.id)) {
              onChange({ ...value, items: [...value.items, { ingredientId: i.id, amountText: '' }] });
            }
            setPicking(false);
          }}
        />
      )}
    </div>
  );
}

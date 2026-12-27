import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { defaultsForCategory, starterIds } from '../../data/catalog';
import { db } from '../../data/db';
import { newId } from '../../data/repos/base';
import type { Ingredient } from '../../data/types';
import { isBulkInput, resolveBulk, splitBulk } from '../../domain/bulk-parse';
import { todayStr } from '../../domain/date';
import { expiryLabel } from '../../domain/expiry';
import { ingredientNames, newIngredient } from '../../domain/ingredients';
import { defaultStockInput, frequentIngredientIds, type StockInput } from '../../domain/stock-changes';
import { addToStock } from '../actions/stock';
import { useMaster, type Master } from '../hooks/useMaster';
import { Button, Chip, Field, TextInput } from './controls';
import { IngredientResults, RegisterIngredient } from './IngredientPicker';
import { Sheet } from './Sheet';
import { StockFields } from './StockFields';
import { useNotice } from './Undo';

// 食材追加シート。docs/spec.md > 画面仕様 > 共通部品
// 選ぶ → 確認して追加。追加したあとも開いたままにして、続けて入れられるようにする。

type Mode =
  | { name: 'pick' }
  | { name: 'confirm'; ingredient: Ingredient; input: StockInput }
  | { name: 'register'; ingredientName: string };

export function AddStockSheet({ onClose }: { onClose: () => void }) {
  const master = useMaster();
  const notice = useNotice();
  const [mode, setMode] = useState<Mode>({ name: 'pick' });
  const [query, setQuery] = useState('');
  const today = todayStr();

  const pick = (ingredient: Ingredient) =>
    setMode({ name: 'confirm', ingredient, input: defaultStockInput(ingredient, today) });

  const backToPick = () => setMode({ name: 'pick' });

  if (mode.name === 'confirm') {
    const { ingredient, input } = mode;
    return (
      <Sheet
        title={ingredient.name}
        onClose={onClose}
        onBack={backToPick}
        tall
        footer={
          <Button
            variant="primary"
            className="w-full"
            onClick={async () => {
              const undo = await addToStock([{ ingredient, input }]);
              notice({ message: `${ingredient.name}を追加しました`, undo });
              setQuery('');
              backToPick();
            }}
          >
            追加
          </Button>
        }
      >
        <StockFields
          tracking={ingredient.tracking}
          value={input}
          locations={master.locations}
          onChange={(next) => setMode({ ...mode, input: next })}
        />
      </Sheet>
    );
  }

  if (mode.name === 'register') {
    return (
      <RegisterIngredient
        name={mode.ingredientName}
        onClose={onClose}
        onBack={backToPick}
        onDone={pick}
      />
    );
  }

  return (
    <Sheet title="食材を追加" onClose={onClose} tall>
      <TextInput
        type="search"
        enterKeyHint="search"
        aria-label="食材を検索"
        placeholder="食材名（「、」で区切るとまとめて）"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {isBulkInput(query) ? (
        <BulkList
          key={query}
          query={query}
          master={master}
          onAdded={(count, undo) => {
            notice({ message: `${count}品を追加しました`, undo });
            setQuery('');
          }}
        />
      ) : query.trim() === '' ? (
        <FrequentChips master={master} onPick={pick} />
      ) : (
        <IngredientResults
          query={query}
          master={master}
          onPick={pick}
          onRegister={(ingredientName) => setMode({ name: 'register', ingredientName })}
        />
      )}
    </Sheet>
  );
}

function FrequentChips({ master, onPick }: { master: Master; onPick: (i: Ingredient) => void }) {
  const today = todayStr();
  const frequent = useLiveQuery(async () => frequentIngredientIds(await db.stock.toArray(), today), [today]);
  if (!frequent) return null;
  // 履歴が少ないうちは、よくある食材で埋める
  const ids = [...new Set([...frequent, ...starterIds])].slice(0, 12);
  const items = ids.flatMap((id) => master.candidates.find((c) => c.id === id) ?? []);
  return (
    <Field label="よく使う食材" group>
      <div className="flex flex-wrap gap-x-1.5">
        {items.map((i) => (
          <Chip key={i.id} onClick={() => onPick(i)}>
            {i.name}
          </Chip>
        ))}
      </div>
    </Field>
  );
}

function BulkList({
  query,
  master,
  onAdded,
}: {
  query: string;
  master: Master;
  onAdded: (count: number, undo: Awaited<ReturnType<typeof addToStock>>) => void;
}) {
  const today = todayStr();
  const { matched, unknown } = resolveBulk(splitBulk(query), master.candidates, ingredientNames);
  // 未登録の語 → カテゴリ（null＝追加しない）
  const [categoryOf, setCategoryOf] = useState<Record<string, string>>({});
  const categoryFor = (word: string) => categoryOf[word] ?? 'cat-other';
  const count = matched.length + unknown.filter((w) => categoryFor(w) !== '').length;
  if (count === 0 && unknown.length === 0) return null;

  return (
    <>
      <ul className="band mt-3">
        {matched.map(({ word, item }) => (
          <li key={word} className="flex min-h-13 items-center justify-between gap-3 px-4">
            <span>{item.name}</span>
            <span className="text-sm text-muted">
              {item.tracking === 'expiry' ? expiryLabel(defaultStockInput(item, today).expiresOn, today) : 'ある'}
            </span>
          </li>
        ))}
        {unknown.map((word) => (
          <li key={word} className="flex min-h-13 items-center justify-between gap-3 px-4">
            <span className="min-w-0 truncate">
              {word}
              <span className="ml-2 text-sm text-accent">新しく登録</span>
            </span>
            <select
              aria-label={`${word}のカテゴリ`}
              className="min-h-11 rounded-lg border border-line bg-surface px-2 text-base"
              value={categoryFor(word)}
              onChange={(e) => setCategoryOf({ ...categoryOf, [word]: e.target.value })}
            >
              {master.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
              <option value="">追加しない</option>
            </select>
          </li>
        ))}
      </ul>
      <Button
        variant="primary"
        className="mt-3 w-full"
        disabled={count === 0}
        onClick={async () => {
          const created = unknown.flatMap((w) => {
            const categoryId = categoryFor(w);
            return categoryId === '' ? [] : [newIngredient(newId(), w, defaultsForCategory(categoryId))];
          });
          const undo = await addToStock([...matched.map((m) => m.item), ...created].map((ingredient) => ({ ingredient })));
          onAdded(count, undo);
        }}
      >
        {count}品を追加
      </Button>
    </>
  );
}

import { useState } from 'react';
import { db } from '../../../data/db';
import { alive, blankMeta } from '../../../data/repos/base';
import { commit, type Change } from '../../../data/repos/commit';
import type { Category, Location } from '../../../data/types';
import { Button, TextInput } from '../../components/controls';
import { IconDown, IconTrash, IconUp } from '../../components/icons';
import { ScreenHeader } from '../../components/ScreenHeader';
import { useNotice } from '../../components/Undo';
import { useMaster } from '../../hooks/useMaster';

// 保管場所とカテゴリの編集（名前・並び順・追加・削除）。docs/spec.md > 画面仕様 > 設定

type Store = 'locations' | 'categories';
type Row = Location | Category;

const TEXT = {
  locations: { title: '保管場所', hint: '在庫の追加画面と一覧に、この順で並びます' },
  categories: { title: 'カテゴリ', hint: 'いつものスーパーを回る順に並べると、買い物リストがその順になります' },
} as const;

/** 消すと困るもの（食材や在庫で使っている数） */
async function usage(store: Store, id: string): Promise<number> {
  const ingredients = alive(await db.ingredients.toArray());
  if (store === 'categories') return ingredients.filter((i) => i.categoryId === id).length;
  const stock = alive(await db.stock.toArray());
  return stock.filter((s) => s.locationId === id).length + ingredients.filter((i) => i.defaultLocationId === id).length;
}

export function OrderedListScreen({ store }: { store: Store }) {
  const master = useMaster();
  const notice = useNotice();
  const [adding, setAdding] = useState('');
  const rows: Row[] = store === 'locations' ? master.locations : master.categories;
  const put = (row: Row): Change =>
    store === 'locations' ? { store: 'locations', put: row } : { store: 'categories', put: row };

  const swap = async (i: number, j: number) => {
    const a = rows[i];
    const b = rows[j];
    if (a && b) await commit(db, [put({ ...a, order: b.order }), put({ ...b, order: a.order })]);
  };

  const remove = async (row: Row) => {
    const count = await usage(store, row.id);
    if (count > 0) return notice({ message: `「${row.name}」は${count}件で使っているので消せません` });
    const undo = await commit(db, [
      store === 'locations' ? { store: 'locations', remove: row.id } : { store: 'categories', remove: row.id },
    ]);
    notice({ message: `「${row.name}」を消しました`, undo });
  };

  const add = async () => {
    const name = adding.trim();
    if (name === '') return;
    const order = Math.max(0, ...rows.map((r) => r.order)) + 1;
    const undo = await commit(db, [put({ ...blankMeta(), name, order })]);
    notice({ message: `「${name}」を追加しました`, undo });
    setAdding('');
  };

  return (
    <>
      <ScreenHeader title={TEXT[store].title} back right={null} />
      <div className="mx-auto max-w-xl px-4 pb-10">
        <p className="px-1 pb-3 text-sm text-muted">{TEXT[store].hint}</p>
        <ul className="divide-y divide-line overflow-hidden rounded-xl bg-surface">
          {rows.map((row, i) => (
            <li key={row.id} className="flex items-center py-1 pr-1 pl-2">
              <input
                aria-label={`${row.name}の名前`}
                defaultValue={row.name}
                key={row.name}
                className="min-h-11 min-w-0 flex-1 rounded-lg bg-transparent px-2 text-base"
                onBlur={(e) => {
                  const name = e.target.value.trim();
                  if (name === '') e.target.value = row.name;
                  else if (name !== row.name) void commit(db, [put({ ...row, name })]);
                }}
              />
              <button
                type="button"
                aria-label={`${row.name}を上へ`}
                disabled={i === 0}
                onClick={() => void swap(i, i - 1)}
                className="grid size-11 place-items-center text-muted disabled:opacity-25"
              >
                <IconUp className="size-5" />
              </button>
              <button
                type="button"
                aria-label={`${row.name}を下へ`}
                disabled={i === rows.length - 1}
                onClick={() => void swap(i, i + 1)}
                className="grid size-11 place-items-center text-muted disabled:opacity-25"
              >
                <IconDown className="size-5" />
              </button>
              <button
                type="button"
                aria-label={`${row.name}を消す`}
                disabled={row.id === 'cat-other'}
                onClick={() => void remove(row)}
                className="grid size-11 place-items-center text-muted disabled:opacity-25"
              >
                <IconTrash className="size-5" />
              </button>
            </li>
          ))}
        </ul>
        <form
          className="flex gap-2 pt-4"
          onSubmit={(e) => {
            e.preventDefault();
            void add();
          }}
        >
          <TextInput
            aria-label={`新しい${TEXT[store].title}`}
            placeholder={`新しい${TEXT[store].title}`}
            value={adding}
            onChange={(e) => setAdding(e.target.value)}
          />
          <Button type="submit" className="shrink-0">
            追加
          </Button>
        </form>
      </div>
    </>
  );
}

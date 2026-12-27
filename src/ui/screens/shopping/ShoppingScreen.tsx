import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db } from '../../../data/db';
import { alive } from '../../../data/repos/base';
import { commit } from '../../../data/repos/commit';
import type { ShoppingItem } from '../../../data/types';
import { isBulkInput, resolveBulk, splitBulk } from '../../../domain/bulk-parse';
import { findIngredient, ingredientNames } from '../../../domain/ingredients';
import { searchByName, toKey } from '../../../domain/normalize';
import { groupShopping, shoppingText } from '../../../domain/shopping-order';
import { shareText } from '../../../platform/share';
import { addToShopping, storePurchased, type ShoppingEntry } from '../../actions/stock';
import { Button, Chip, TextInput } from '../../components/controls';
import { EmptyState } from '../../components/EmptyState';
import { IconClose, IconShare } from '../../components/icons';
import { ScreenHeader, SettingsLink } from '../../components/ScreenHeader';
import { useNotice } from '../../components/Undo';
import { useMaster } from '../../hooks/useMaster';

// 買い物リスト。docs/spec.md > 画面仕様 > 買い物リスト

const SOURCE_LABEL: Record<ShoppingItem['source'], string> = { manual: '', stock: '残り少ない', recipe: 'レシピ' };

export function ShoppingScreen() {
  const master = useMaster();
  const notice = useNotice();
  const items = useLiveQuery(async () => alive(await db.shopping.toArray()), []);
  const recipeNames = useLiveQuery(
    async () => new Map((await db.recipes.toArray()).map((r) => [r.id, r.name])),
    [],
    new Map<string, string>(),
  );

  const byId = new Map(master.ingredients.map((i) => [i.id, i]));
  const nameOf = (i: ShoppingItem) =>
    i.freeText ?? (i.ingredientId ? byId.get(i.ingredientId)?.name : undefined) ?? '（不明な食材）';
  const groups = groupShopping(items ?? [], byId, master.categories);
  const checked = (items ?? []).filter((i) => i.checked);
  const checkedFood = checked.filter((i) => i.ingredientId !== null).length;

  const share = async () => {
    const text = shoppingText(groups, nameOf);
    if (text === '') return notice({ message: '共有する項目がありません' });
    const result = await shareText(text, '買い物リスト');
    if (result === 'copied') notice({ message: 'リストをコピーしました' });
    if (result === 'failed') notice({ message: '共有できませんでした' });
  };

  return (
    <>
      <ScreenHeader
        title="買い物"
        right={
          <>
            <button
              type="button"
              aria-label="リストを共有"
              onClick={() => void share()}
              className="grid size-11 place-items-center rounded-full text-muted"
            >
              <IconShare className="size-6" />
            </button>
            <SettingsLink />
          </>
        }
      />
      <div className="mx-auto max-w-xl px-4 pb-24">
        <AddForm />
        {items?.length === 0 && <EmptyState message="買い物リストは空です" />}
        {groups.map((g) => (
          <section key={g.categoryId ?? 'none'} className="mt-3">
            <h2 className="px-1 pb-1 text-xs text-muted">{g.name}</h2>
            <ul className="divide-y divide-line overflow-hidden rounded-xl bg-surface">
              {g.items.map((i) => {
                const from = i.sourceRecipeId ? recipeNames.get(i.sourceRecipeId) : SOURCE_LABEL[i.source];
                return (
                  <li key={i.id} className="flex items-center">
                    <label className="flex min-h-13 min-w-0 flex-1 items-center gap-3 pl-4">
                      <input
                        type="checkbox"
                        checked={i.checked}
                        onChange={() => void commit(db, [{ store: 'shopping', put: { ...i, checked: !i.checked } }])}
                        className="size-5 shrink-0 accent-accent"
                      />
                      <span className={`min-w-0 truncate ${i.checked ? 'text-muted line-through' : ''}`}>{nameOf(i)}</span>
                      {from && <span className="shrink-0 text-xs text-muted">{from}</span>}
                    </label>
                    <button
                      type="button"
                      aria-label={`${nameOf(i)}をリストから消す`}
                      onClick={async () => {
                        const undo = await commit(db, [{ store: 'shopping', remove: i.id }]);
                        notice({ message: `${nameOf(i)}をリストから消しました`, undo });
                      }}
                      className="grid size-12 shrink-0 place-items-center text-muted"
                    >
                      <IconClose className="size-5" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
      {checked.length > 0 && (
        <div className="pointer-events-none fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-10 mx-auto max-w-xl pr-24 pl-4">
          <Button
            variant="primary"
            className="pointer-events-auto min-h-14 w-full shadow-lg"
            onClick={async () => {
              const { undo, stored } = await storePurchased(checked, byId);
              notice({ message: stored > 0 ? `${stored}件を在庫に登録しました` : 'リストから外しました', undo });
            }}
          >
            {checkedFood > 0 ? `${checkedFood}件を在庫に登録` : `${checked.length}件をリストから外す`}
          </Button>
        </div>
      )}
    </>
  );
}

function AddForm() {
  const master = useMaster();
  const notice = useNotice();
  const [text, setText] = useState('');

  const add = async (entries: ShoppingEntry[]) => {
    if (entries.length === 0) return;
    const { undo, added } = await addToShopping(entries, 'manual');
    const first = entries[0];
    const name = first && ('ingredient' in first ? first.ingredient.name : first.freeText);
    notice({
      message:
        added === 0 ? 'もうリストにあります' : entries.length === 1 ? `${name}を追加しました` : `${added}件を追加しました`,
      undo,
    });
    setText('');
  };

  const submit = () => {
    if (isBulkInput(text)) {
      const { matched, unknown } = resolveBulk(splitBulk(text), master.candidates, ingredientNames);
      return add([...matched.map((m) => ({ ingredient: m.item })), ...unknown.map((freeText) => ({ freeText }))]);
    }
    if (toKey(text) === '') return;
    // 1件のときは、完全に一致する食材だけを結びつける（食材でないものも書けるように）
    const ingredient = findIngredient(text, master.candidates);
    return add([ingredient ? { ingredient } : { freeText: text.trim() }]);
  };

  const suggestions =
    text.trim() === '' || isBulkInput(text)
      ? []
      : searchByName(text, master.candidates, ingredientNames).slice(0, 6);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <div className="flex gap-2">
        <TextInput
          aria-label="買うもの"
          placeholder="買うもの（「、」でまとめて）"
          enterKeyHint="done"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <Button type="submit" className="shrink-0">
          追加
        </Button>
      </div>
      {suggestions.length > 0 && (
        <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pt-1">
          {suggestions.map((i) => (
            <Chip key={i.id} onClick={() => void add([{ ingredient: i }])}>
              {i.name}
            </Chip>
          ))}
        </div>
      )}
    </form>
  );
}

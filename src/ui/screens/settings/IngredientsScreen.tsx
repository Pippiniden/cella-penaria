import { useState } from 'react';
import { Link } from 'react-router';
import { ingredientNames } from '../../../domain/ingredients';
import { searchByName } from '../../../domain/normalize';
import { TextInput } from '../../components/controls';
import { EmptyState } from '../../components/EmptyState';
import { IconPlus } from '../../components/icons';
import { ScreenHeader } from '../../components/ScreenHeader';
import { useMaster } from '../../hooks/useMaster';

// 食材マスタの一覧。docs/spec.md > 画面仕様 > エディタ（食材マスタ編集）

export function IngredientsScreen() {
  const { ingredients, categories } = useMaster();
  const [query, setQuery] = useState('');
  const shown = query.trim() === '' ? ingredients : searchByName(query, ingredients, ingredientNames);
  const known = new Set(categories.map((c) => c.id));
  const groups = [
    ...categories.map((c) => ({ id: c.id, name: c.name, rows: shown.filter((i) => i.categoryId === c.id) })),
    { id: 'none', name: 'カテゴリなし', rows: shown.filter((i) => !known.has(i.categoryId)) },
  ].filter((g) => g.rows.length > 0);

  return (
    <>
      <ScreenHeader
        title="食材"
        back
        right={
          <Link
            to="/settings/ingredients/new"
            aria-label="食材を新しく登録"
            className="grid size-11 place-items-center text-accent"
          >
            <IconPlus className="size-6" />
          </Link>
        }
      />
      <div className="mx-auto max-w-xl px-4 pb-8">
        <TextInput
          type="search"
          aria-label="食材を検索"
          placeholder="食材名"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {ingredients.length === 0 && (
          <EmptyState message="在庫や買い物リストに入れた食材が、ここに並びます" />
        )}
        {groups.map((g) => (
          <section key={g.id} className="mt-3">
            <h2 className="px-1 pb-1 text-xs text-muted">{g.name}</h2>
            <ul className="divide-y divide-line overflow-hidden rounded-xl bg-surface">
              {g.rows
                .sort((a, b) => a.name.localeCompare(b.name, 'ja'))
                .map((i) => (
                  <li key={i.id}>
                    <Link
                      to={`/settings/ingredients/${i.id}`}
                      className="flex min-h-12 items-center justify-between gap-3 px-4"
                    >
                      <span>{i.name}</span>
                      <span className="text-xs text-muted">
                        {i.tracking === 'quantity' ? '残量' : i.shelfLifeDays === null ? '期限なし' : `${i.shelfLifeDays}日`}
                      </span>
                    </Link>
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}

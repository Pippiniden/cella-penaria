import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { db } from '../../../data/db';
import { alive } from '../../../data/repos/base';
import type { Recipe } from '../../../data/types';
import { ingredientNames } from '../../../domain/ingredients';
import { searchByName } from '../../../domain/normalize';
import { Button, TextInput } from '../../components/controls';
import { EmptyState } from '../../components/EmptyState';
import { IconChevron } from '../../components/icons';
import { ScreenHeader } from '../../components/ScreenHeader';
import { useMaster } from '../../hooks/useMaster';

// レシピ一覧。docs/spec.md > 画面仕様 > レシピ一覧
// TODO(フェーズ2): 照合結果、並べ替え、おまかせ、レシピ・パーツの新規作成（エディタ）

export function RecipesScreen() {
  const navigate = useNavigate();
  const { ingredients } = useMaster();
  const [query, setQuery] = useState('');
  const recipes = useLiveQuery(async () => alive(await db.recipes.toArray()), []);
  if (!recipes) return <ScreenHeader title="レシピ" />;

  const byId = new Map(ingredients.map((i) => [i.id, i]));
  const names = (r: Recipe) => [
    r.name,
    ...r.ingredients.flatMap((l) => {
      const ing = byId.get(l.ingredientId);
      return ing ? ingredientNames(ing) : [];
    }),
  ];
  const shown =
    query.trim() === ''
      ? [...recipes].sort((a, b) => a.name.localeCompare(b.name, 'ja'))
      : searchByName(query, recipes, names);

  return (
    <>
      <ScreenHeader title="レシピ" />
      <div className="mx-auto max-w-xl px-4 pb-20">
        {recipes.length === 0 ? (
          <EmptyState
            message="レシピはまだありません"
            action={
              <Button variant="primary" onClick={() => void navigate('/recipes/import')}>
                Claude の答えから取り込む
              </Button>
            }
          />
        ) : (
          <>
            <TextInput
              type="search"
              aria-label="レシピを検索"
              placeholder="料理名・食材名"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {shown.length === 0 && <EmptyState message="見つかりませんでした" />}
            <ul className="mt-3 divide-y divide-line overflow-hidden rounded-xl bg-surface">
              {shown.map((r) => (
                <li key={r.id}>
                  <Link to={`/recipes/${r.id}`} className="flex min-h-14 items-center gap-3 px-4 py-2">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{r.name}</span>
                      <span className="block text-xs text-muted">
                        {[
                          r.minutes === null ? '' : `${r.minutes}分`,
                          ...r.slots.map((s) => `${s.name}${s.optionPartIds.length}種`),
                          r.science ? '科学メモ' : '',
                        ]
                          .filter(Boolean)
                          .join('・')}
                      </span>
                    </span>
                    <IconChevron className="size-4 text-muted" />
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </>
  );
}

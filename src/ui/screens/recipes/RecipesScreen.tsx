import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { ingredientNames } from '../../../domain/ingredients';
import { searchByName } from '../../../domain/normalize';
import { sortRecipes, type Ranked, type SortKey } from '../../../domain/ranking';
import { Button, Chip, TextInput } from '../../components/controls';
import { EmptyState } from '../../components/EmptyState';
import { IconDice } from '../../components/icons';
import { RecipeRow } from '../../components/RecipeRow';
import { ScreenHeader, SettingsLink } from '../../components/ScreenHeader';
import { rankAll, useRecipeBook } from '../../hooks/useRecipeBook';

// レシピ一覧。docs/spec.md > 画面仕様 > レシピ一覧

const SORT_LABEL: Record<SortKey, string> = {
  recommended: 'おすすめ順',
  notRecent: '最近作っていない順',
  name: '名前順',
};

export function RecipesScreen() {
  const navigate = useNavigate();
  const book = useRecipeBook();
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortKey>('recommended');
  const ranked = useMemo(() => (book ? rankAll(book) : []), [book]);
  if (!book) return <ScreenHeader title="レシピ" />;

  const names = ({ recipe }: Ranked) => [
    recipe.name,
    ...recipe.ingredients.flatMap((l) => {
      const ing = book.ingredients.get(l.ingredientId);
      return ing ? ingredientNames(ing) : [];
    }),
  ];
  const shown = query.trim() === '' ? sortRecipes(ranked, sort) : searchByName(query, ranked, names);

  const pickRandom = () => {
    const row = shown[Math.floor(Math.random() * shown.length)];
    if (row) void navigate(`/recipes/${row.recipe.id}`);
  };

  return (
    <>
      <ScreenHeader
        title="レシピ"
        right={
          <>
            {shown.length > 1 && (
              <Button variant="plain" className="px-2!" onClick={pickRandom}>
                <IconDice className="size-5" />
                おまかせ
              </Button>
            )}
            <SettingsLink />
          </>
        }
      />
      <div className="mx-auto max-w-xl px-4 pb-24">
        {book.recipes.length === 0 ? (
          <EmptyState
            message="レシピはまだありません"
            action={
              <Button variant="primary" onClick={() => void navigate('/edit/recipe/new')}>
                レシピを書く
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
            {query.trim() === '' && (
              <div role="group" aria-label="並べ替え" className="hscroll -mx-4 flex gap-1.5 px-4 py-1">
                {(Object.keys(SORT_LABEL) as SortKey[]).map((k) => (
                  <Chip key={k} selected={sort === k} onClick={() => setSort(k)}>
                    {SORT_LABEL[k]}
                  </Chip>
                ))}
              </div>
            )}
            {shown.length === 0 ? (
              <EmptyState message={`「${query.trim()}」のレシピは見つかりませんでした`} />
            ) : (
              <ul className="band mt-1">
                {shown.map((row) => (
                  <li key={row.recipe.id}>
                    <RecipeRow row={row} nameOf={book.nameOf} />
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </>
  );
}

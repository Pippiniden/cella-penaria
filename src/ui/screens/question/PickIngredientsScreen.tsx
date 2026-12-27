import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import type { ID } from '../../../data/types';
import { todayStr } from '../../../domain/date';
import { EXPIRY_BUCKET_LABEL, EXPIRY_BUCKET_ORDER, expiryBucket } from '../../../domain/expiry';
import { isAvailable } from '../../../domain/kitchen';
import { preselect, startCandidates } from '../../../domain/questions';
import { useOpenAddStock } from '../../components/AddStock';
import { ActionBar, Button, Chip, GroupTitle } from '../../components/controls';
import { EmptyState } from '../../components/EmptyState';
import { ScreenHeader } from '../../components/ScreenHeader';
import { useRecipeBook, type RecipeBook } from '../../hooks/useRecipeBook';

// 食材から探す。使いたい食材を選んでから質問に進む。docs/spec.md > 画面仕様 > 質問フロー

export function PickIngredientsScreen() {
  const book = useRecipeBook();
  return (
    <>
      <ScreenHeader title="使いたい食材" back right={null} />
      {book && <Picker book={book} />}
    </>
  );
}

function Picker({ book }: { book: RecipeBook }) {
  const navigate = useNavigate();
  const openAdd = useOpenAddStock();
  const today = todayStr();

  // 食材ごとに、いちばん早い期限で並べる
  const items = useMemo(() => {
    const earliest = new Map<ID, string | null>();
    for (const s of book.stock) {
      if (s.ingredientId === null || !isAvailable(s)) continue;
      if (book.ingredients.get(s.ingredientId)?.tracking !== 'expiry') continue;
      const cur = earliest.get(s.ingredientId);
      if (cur === undefined || (s.expiresOn ?? '9999') < (cur ?? '9999')) earliest.set(s.ingredientId, s.expiresOn);
    }
    return [...earliest]
      .map(([id, expiresOn]) => ({ id, expiresOn }))
      .sort((a, b) => (a.expiresOn ?? '9999').localeCompare(b.expiresOn ?? '9999'));
  }, [book]);

  const [picked, setPicked] = useState<ID[]>(() =>
    preselect(
      book.recipes,
      book.parts,
      items.filter((i) => book.kitchen.expiring.has(i.id)).map((i) => i.id),
    ),
  );
  const count = startCandidates(book.recipes, book.parts, picked).length;

  if (items.length === 0) {
    return (
      <EmptyState message="在庫に食材を入れると、ここから選べます" action={<Button onClick={openAdd}>食材を追加</Button>} />
    );
  }
  return (
    <>
      <div className="mx-auto max-w-xl px-4 pb-28">
        <p className="text-muted">選んだ食材をすべて使うレシピに絞ります。</p>
        {EXPIRY_BUCKET_ORDER.map((bucket) => {
          const rows = items.filter((i) => expiryBucket(i.expiresOn, today) === bucket);
          return rows.length === 0 ? null : (
            <section key={bucket}>
              <GroupTitle>{EXPIRY_BUCKET_LABEL[bucket]}</GroupTitle>
              <div className="flex flex-wrap gap-x-1.5">
                {rows.map((i) => (
                  <Chip
                    key={i.id}
                    selected={picked.includes(i.id)}
                    onClick={() =>
                      setPicked(picked.includes(i.id) ? picked.filter((x) => x !== i.id) : [...picked, i.id])
                    }
                  >
                    {book.nameOf(i.id)}
                  </Chip>
                ))}
              </div>
            </section>
          );
        })}
      </div>
      <ActionBar>
        <Button
          variant={count > 0 ? 'primary' : 'secondary'}
          className="flex-1"
          disabled={count === 0}
          onClick={() => void navigate(`/question${picked.length > 0 ? `?with=${picked.join(',')}` : ''}`)}
        >
          {count > 0 ? `${count}件から探す` : '全部を使うレシピはありません。減らしてください'}
        </Button>
      </ActionBar>
    </>
  );
}

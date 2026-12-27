import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { config } from '../../../config';
import { db } from '../../../data/db';
import { listStockView, type StockView } from '../../../data/repos/stock';
import { todayStr } from '../../../domain/date';
import { isExpiringSoon } from '../../../domain/expiry';
import { sortRecipes } from '../../../domain/ranking';
import { useOpenAddStock } from '../../components/AddStock';
import { Button, Section } from '../../components/controls';
import { EmptyState } from '../../components/EmptyState';
import { RecipeRow } from '../../components/RecipeRow';
import { ScreenHeader } from '../../components/ScreenHeader';
import { useMaster } from '../../hooks/useMaster';
import { rankAll, useRecipeBook } from '../../hooks/useRecipeBook';
import { StockEditSheet } from '../stock/StockEditSheet';
import { boardItems, ExpiryBoard } from './ExpiryBoard';

// 今日（ホーム）。docs/spec.md > 画面仕様 > 今日

export function HomeScreen() {
  const navigate = useNavigate();
  const openAdd = useOpenAddStock();
  const master = useMaster();
  const items = useLiveQuery(() => listStockView(db), []);
  const book = useRecipeBook();
  const [editing, setEditing] = useState<StockView | null>(null);
  const today = todayStr();

  // 期限が近い食材を使うもの → 今ある材料で作れるもの → しばらく作っていないもの
  const suggestions = useMemo(() => {
    if (!book) return null;
    const rows = rankAll(book);
    const using = sortRecipes(
      rows.filter((r) => r.match.expiring.length > 0),
      'recommended',
    ).slice(0, config.homeSuggestionLimit);
    if (using.length > 0) return { title: '期限が近いものを使う', rows: using };
    const makeable = rows.filter((r) => r.match.status !== 'missing');
    return {
      title: makeable.length > 0 ? '今ある材料で作れる' : 'しばらく作っていない',
      rows: sortRecipes(makeable.length > 0 ? makeable : rows, 'notRecent').slice(0, config.homeFallbackCount),
    };
  }, [book]);

  if (!items || !book || !suggestions) return <ScreenHeader title="今日" />;

  const onBoard = boardItems(items, today);
  const urgent = onBoard.filter((i) => isExpiringSoon(i.expiresOn, today));
  const [, month, day] = today.split('-').map(Number);

  return (
    <>
      <ScreenHeader title="今日" note={`${month}月${day}日`} />
      <div className="mx-auto max-w-xl px-4 pb-24">
        {items.length === 0 ? (
          <EmptyState
            message="食材を入れると、期限の近い順にここへ並びます"
            action={
              <Button variant="primary" onClick={openAdd}>
                食材を追加
              </Button>
            }
          />
        ) : (
          <>
            <p className="text-[0.9375rem]">
              {urgent.length > 0 ? (
                <>
                  明日までに使いたいもの <strong className="text-danger">{urgent.length}品</strong>
                </>
              ) : (
                '急いで使うものはありません'
              )}
            </p>
            {onBoard.length > 0 && <ExpiryBoard items={onBoard} today={today} onPick={setEditing} />}
          </>
        )}

        {book.recipes.length > 0 ? (
          <>
            <Section title={suggestions.title}>
              <ul className="band">
                {suggestions.rows.map((row) => (
                  <li key={row.recipe.id}>
                    <RecipeRow row={row} nameOf={book.nameOf} showExpiring />
                  </li>
                ))}
              </ul>
            </Section>
            <Section title="ほかの料理を探す">
              <div className="grid grid-cols-2 gap-2">
                <Button onClick={() => void navigate('/question')}>質問で探す</Button>
                <Button onClick={() => void navigate('/question/ingredients')}>食材から探す</Button>
              </div>
            </Section>
          </>
        ) : (
          items.length > 0 && (
            <Section title="今ある材料で作る">
              <p className="pb-3 text-muted">レシピを登録すると、期限が近いものを使う料理をここに出します。</p>
              <Button onClick={() => void navigate('/recipes')}>レシピを登録する</Button>
            </Section>
          )
        )}
      </div>
      {editing && <StockEditSheet item={editing} locations={master.locations} onClose={() => setEditing(null)} />}
    </>
  );
}

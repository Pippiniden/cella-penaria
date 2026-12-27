import { useLiveQuery } from 'dexie-react-hooks';
import { Link } from 'react-router';
import { db } from '../../../data/db';
import { listStockView } from '../../../data/repos/stock';
import { todayStr } from '../../../domain/date';
import { expiryLabel, isExpiringSoon } from '../../../domain/expiry';
import { useOpenAddStock } from '../../components/AddStock';
import { Button } from '../../components/controls';
import { EmptyState } from '../../components/EmptyState';
import { ScreenHeader } from '../../components/ScreenHeader';

// 今日（ホーム）。docs/spec.md > 画面仕様 > 今日
// TODO(フェーズ2〜3): 期限が近い食材を使うレシピの提案、「質問で探す」「食材から探す」

export function HomeScreen() {
  const items = useLiveQuery(() => listStockView(db), []);
  const openAdd = useOpenAddStock();
  const today = todayStr();
  const expiring = (items ?? [])
    .filter((i) => i.tracking === 'expiry' && isExpiringSoon(i.expiresOn, today))
    .sort((a, b) => (a.expiresOn ?? '').localeCompare(b.expiresOn ?? ''));

  return (
    <>
      <ScreenHeader title="今日" />
      <div className="mx-auto max-w-xl space-y-4 px-4 pb-20">
        {!items ? null : items.length === 0 ? (
          <EmptyState
            message="食材を入れると、期限の近い順に知らせます"
            action={
              <Button variant="primary" onClick={openAdd}>
                食材を追加
              </Button>
            }
          />
        ) : expiring.length > 0 ? (
          <Link to="/stock" className="block rounded-xl bg-warn-bg px-4 py-3 text-warn">
            <p className="font-semibold">期限が近い {expiring.length}品</p>
            <ul className="mt-1 text-sm">
              {expiring.map((i) => (
                <li key={i.id} className="flex justify-between gap-3 py-0.5">
                  <span>{i.name}</span>
                  <span>{expiryLabel(i.expiresOn, today)}</span>
                </li>
              ))}
            </ul>
          </Link>
        ) : (
          <EmptyState message="期限が近い食材はありません" />
        )}
      </div>
    </>
  );
}

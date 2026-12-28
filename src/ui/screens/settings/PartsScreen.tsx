import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate } from 'react-router';
import { db } from '../../../data/db';
import { alive } from '../../../data/repos/base';
import { Button, GroupTitle } from '../../components/controls';
import { EmptyState } from '../../components/EmptyState';
import { IconPlus } from '../../components/icons';
import { ScreenHeader } from '../../components/ScreenHeader';

// パーツの一覧。種類ごとにまとめる。docs/spec.md > 画面仕様 > 設定

export function PartsScreen() {
  const parts = useLiveQuery(async () => alive(await db.parts.toArray()), []);
  const navigate = useNavigate();
  const ask = (
    <Button onClick={() => void navigate('/recipes/import?for=parts')}>Claude に調べてもらう</Button>
  );
  const kinds = [...new Set((parts ?? []).map((p) => p.kind))].sort((a, b) => a.localeCompare(b, 'ja'));
  return (
    <>
      <ScreenHeader
        title="ソースなどのパーツ"
        back
        right={
          <Link to="/edit/part/new" aria-label="パーツを作る" className="grid size-11 place-items-center text-accent">
            <IconPlus className="size-6" />
          </Link>
        }
      />
      <div className="mx-auto max-w-xl px-4 pb-10">
        {parts?.length === 0 && (
          <EmptyState message="いくつかのレシピで使い回すソースやトッピングを、ここに登録できます" action={ask} />
        )}
        {kinds.map((kind) => (
          <section key={kind}>
            <GroupTitle>{kind}</GroupTitle>
            <ul className="band">
              {(parts ?? [])
                .filter((p) => p.kind === kind)
                .sort((a, b) => a.name.localeCompare(b.name, 'ja'))
                .map((p) => (
                  <li key={p.id}>
                    <Link to={`/edit/part/${p.id}`} className="flex min-h-13 items-center px-4">
                      {p.name}
                    </Link>
                  </li>
                ))}
            </ul>
          </section>
        ))}
        {kinds.length > 0 && <div className="pt-6">{ask}</div>}
      </div>
    </>
  );
}

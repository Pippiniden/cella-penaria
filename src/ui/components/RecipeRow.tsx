import { Link } from 'react-router';
import type { ID } from '../../data/types';
import type { Selection } from '../../domain/compose';
import type { RecipeMatch } from '../../domain/matching';
import type { Ranked } from '../../domain/ranking';
import { IconCheck, IconSwap } from './icons';
import { Photo } from './Photo';

// レシピの1行。一覧・ホームの提案・質問の結果で共通。docs/spec.md > 画面仕様 > レシピ一覧

const MAX_NAMES = 3;

const list = (ids: ID[], nameOf: (id: ID) => string) =>
  ids.slice(0, MAX_NAMES).map(nameOf).join('、') + (ids.length > MAX_NAMES ? 'など' : '');

export function MatchText({ match, nameOf }: { match: RecipeMatch; nameOf: (id: ID) => string }) {
  if (match.status === 'ready') {
    return (
      <span className="flex items-center gap-1 text-ok">
        <IconCheck className="size-4 shrink-0" />
        作れる{match.readyCount > 1 && `（${match.readyCount}通り）`}
      </span>
    );
  }
  if (match.status === 'substitute') {
    return (
      <span className="flex items-center gap-1 text-ok">
        <IconSwap className="size-4 shrink-0" />
        <span>代用で作れる（{list(match.best.substituted, nameOf)}）</span>
      </span>
    );
  }
  return (
    <span className="text-muted">
      あと{match.best.missing.length}品：{list(match.best.missing, nameOf)}
    </span>
  );
}

export function RecipeRow({
  row,
  nameOf,
  selection,
  showExpiring = false,
}: {
  row: Ranked;
  nameOf: (id: ID) => string;
  /** 開いたときに選んでおく組み合わせ */
  selection?: Selection;
  /** 期限が近い食材のうち、使うものを書く */
  showExpiring?: boolean;
}) {
  const { recipe, match } = row;
  return (
    <Link
      to={`/recipes/${recipe.id}`}
      state={selection ? { selection } : undefined}
      className="flex min-h-16 items-center gap-3 px-4 py-2.5"
    >
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-3">
          <span className="font-label text-[1.1875rem] leading-snug font-semibold">{recipe.name}</span>
          {recipe.minutes !== null && <span className="shrink-0 text-sm text-muted">{recipe.minutes}分</span>}
        </span>
        <span className="mt-0.5 block text-sm">
          <MatchText match={match} nameOf={nameOf} />
        </span>
        {showExpiring && match.expiring.length > 0 && (
          <span className="mt-0.5 block text-sm text-danger">{list(match.expiring, nameOf)}を使い切れる</span>
        )}
      </span>
      {recipe.imageId && (
        <Photo id={recipe.imageId} kind="thumb" className="size-14 shrink-0 rounded-sm object-cover" />
      )}
    </Link>
  );
}

import { useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import type { TagAxis } from '../../../data/types';
import { matchRecipe } from '../../../domain/matching';
import { applyAnswers, nextQuestion, startCandidates, type Answer } from '../../../domain/questions';
import { sortRecipes, type Ranked } from '../../../domain/ranking';
import { ActionBar, Button, Chip } from '../../components/controls';
import { EmptyState } from '../../components/EmptyState';
import { IconDice } from '../../components/icons';
import { RecipeRow } from '../../components/RecipeRow';
import { ScreenHeader } from '../../components/ScreenHeader';
import { useRecipeBook } from '../../hooks/useRecipeBook';

// 質問フロー。docs/spec.md > 画面仕様 > 質問フロー
// 答えは URL に持つので、端末の「戻る」で1問ずつ戻れる。
//   ?with=食材ID,食材ID & a=軸ID:値ID & a=軸ID:（どちらでもいい）& show=1（途中で結果を見る）

const readAnswers = (params: URLSearchParams): Answer[] =>
  params.getAll('a').map((a) => {
    const [axisId = '', valueId = ''] = a.split(':');
    return { axisId, valueId: valueId === '' ? null : valueId };
  });

export function QuestionScreen() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const book = useRecipeBook();
  const query = params.toString();

  const state = useMemo(() => {
    if (!book) return null;
    const p = new URLSearchParams(query);
    const withIds = (p.get('with') ?? '').split(',').filter(Boolean);
    const answers = readAnswers(p);
    const start = startCandidates(book.recipes, book.parts, withIds);
    const candidates = applyAnswers(start, book.parts, book.axes, answers);
    const question = p.get('show') ? null : nextQuestion(candidates, book.parts, book.axes, answers);
    const rows = candidates.map((c): Ranked => ({
      recipe: c.recipe,
      match: matchRecipe(c.recipe, book.parts, book.kitchen, c.selections),
      lastCooked: book.lastCooked.get(c.recipe.id) ?? null,
    }));
    return { withIds, answers, candidates, question, rows: sortRecipes(rows, 'recommended') };
  }, [book, query]);

  if (!book || !state) return <ScreenHeader title="探す" back right={null} />;
  const { withIds, answers, candidates, question, rows } = state;

  const go = (next: Answer[], show = false) => {
    const p = new URLSearchParams();
    if (withIds.length > 0) p.set('with', withIds.join(','));
    for (const a of next) p.append('a', `${a.axisId}:${a.valueId ?? ''}`);
    if (show) p.set('show', '1');
    setParams(p);
  };
  const answer = (axis: TagAxis, valueId: string | null) => go([...answers, { axisId: axis.id, valueId }]);
  const labelOf = (a: Answer) => {
    const axis = book.axes.find((x) => x.id === a.axisId);
    const value = axis?.values.find((v) => v.id === a.valueId);
    return value?.name ?? `${axis?.name ?? ''}は問わない`;
  };
  const pickRandom = () => {
    const row = rows[Math.floor(Math.random() * rows.length)];
    if (row) void navigate(`/recipes/${row.recipe.id}`, { state: { selection: row.match.best.selection } });
  };

  const trail = (withIds.length > 0 || answers.length > 0) && (
    <div role="group" aria-label="これまでの答え" className="flex flex-wrap gap-x-1.5 pb-1">
      {withIds.map((id) => (
        <span key={id} className="flex min-h-11 items-center">
          <span className="rounded-sm bg-surface-2 px-2.5 py-1.5 font-label font-semibold">{book.nameOf(id)}</span>
        </span>
      ))}
      {answers.map((a, i) => (
        <Chip key={a.axisId} selected label={`${labelOf(a)}。この質問からやり直す`} onClick={() => go(answers.slice(0, i))}>
          {labelOf(a)}
        </Chip>
      ))}
    </div>
  );

  if (!question) {
    return (
      <>
        <ScreenHeader title={rows.length === 0 ? '見つかりません' : `${rows.length}件ありました`} back right={null} />
        <div className="mx-auto max-w-xl px-4 pb-28">
          {trail}
          {rows.length === 0 ? (
            <EmptyState
              message="当てはまるレシピがありません"
              action={<Button onClick={() => navigate(-1)}>1つ戻る</Button>}
            />
          ) : (
            <ul className="band mt-1">
              {rows.map((row) => (
                <li key={row.recipe.id}>
                  <RecipeRow row={row} nameOf={book.nameOf} selection={row.match.best.selection} />
                </li>
              ))}
            </ul>
          )}
        </div>
        {rows.length > 1 && (
          <ActionBar>
            <Button className="flex-1" onClick={pickRandom}>
              <IconDice className="size-5" />
              おまかせで1つ選ぶ
            </Button>
          </ActionBar>
        )}
      </>
    );
  }

  return (
    <>
      <ScreenHeader title="探す" note={`候補 ${candidates.length}件`} back right={null} />
      <div className="mx-auto flex min-h-[calc(100dvh-9rem)] max-w-xl flex-col px-4 pb-24">
        {trail}
        <h2 className="mt-auto pt-6 pb-4 font-label text-[1.75rem] leading-snug font-semibold">
          {question.axis.question}
        </h2>
        <ul className="band">
          {question.choices.map(({ value, count }) => (
            <li key={value.id}>
              <button
                type="button"
                onClick={() => answer(question.axis, value.id)}
                className="flex min-h-14 w-full items-center justify-between gap-3 px-4 text-left text-lg"
              >
                {value.name}
                <span className="text-sm text-muted tabular-nums">{count}件</span>
              </button>
            </li>
          ))}
          <li>
            <button
              type="button"
              onClick={() => answer(question.axis, null)}
              className="flex min-h-14 w-full items-center px-4 text-left text-lg text-accent"
            >
              どちらでもいい
            </button>
          </li>
        </ul>
      </div>
      <ActionBar>
        <Button className="flex-1" onClick={() => go(answers, true)}>
          {candidates.length}件を見る
        </Button>
        <Button className="flex-1" onClick={pickRandom}>
          <IconDice className="size-5" />
          おまかせ
        </Button>
      </ActionBar>
    </>
  );
}

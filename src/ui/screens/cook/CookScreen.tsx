import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import type { Part, Recipe, ScienceStage, Step } from '../../../data/types';
import { composeRecipe } from '../../../domain/compose';
import { ingredientNames } from '../../../domain/ingredients';
import { lineText } from '../../../domain/scaling';
import { baseSteps } from '../../../domain/science';
import { linesInStep } from '../../../domain/step-ingredients';
import { keepScreenAwake } from '../../../platform/wake-lock';
import { Button } from '../../components/controls';
import { CookedSheet } from '../../components/CookedSheet';
import { EmptyState } from '../../components/EmptyState';
import { IconClose, IconTimer } from '../../components/icons';
import { ScreenHeader } from '../../components/ScreenHeader';
import { Sheet } from '../../components/Sheet';
import { useCookPlan } from '../../hooks/useCookPlan';
import { useRecipeBook, type RecipeBook } from '../../hooks/useRecipeBook';
import { ScienceStageCard } from '../recipe-detail/ScienceStageCard';
import { TimerBar, useTimers } from './Timers';

// 調理モード。1手順ずつ大きく出す。docs/spec.md > 画面仕様 > 調理モード

const SWIPE_PX = 60;

export function CookScreen() {
  const { id = '' } = useParams();
  const book = useRecipeBook();
  if (!book) return null;
  const recipe = book.recipes.find((r) => r.id === id);
  if (!recipe) {
    return (
      <>
        <ScreenHeader title="料理" back right={null} />
        <EmptyState message="このレシピは見つかりません" />
      </>
    );
  }
  return <Cooking recipe={recipe} book={book} />;
}

function Cooking({ recipe, book }: { recipe: Recipe; book: RecipeBook }) {
  const navigate = useNavigate();
  const { selection, servings, k } = useCookPlan(recipe, book);
  const [index, setIndex] = useState(0);
  const [why, setWhy] = useState(false);
  const [cooked, setCooked] = useState(false);
  const timers = useTimers();
  const touch = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => keepScreenAwake(), []);

  const pages = useMemo(() => {
    const { blocks } = composeRecipe(recipe, book.parts, selection);
    return blocks.flatMap((b) =>
      b.steps.map((s): { step: Step; no: number; part: Part | null; count: number } => ({
        ...s,
        part: b.part,
        count: b.part ? b.part.steps.length : baseSteps(recipe).length,
      })),
    );
  }, [recipe, book.parts, selection]);

  const page = pages[Math.min(index, pages.length - 1)];
  if (!page) {
    return (
      <>
        <ScreenHeader title={recipe.name} back right={null} />
        <EmptyState message="このレシピには手順がありません" />
      </>
    );
  }
  const { step, no, part } = page;
  const last = index >= pages.length - 1;
  const move = (d: number) => setIndex(Math.max(0, Math.min(pages.length - 1, index + d)));

  // 今の手順に出てくる材料。パーツの手順なら、パーツの材料を先に探す
  const lines = linesInStep(step.text, [...(part?.ingredients ?? []), ...recipe.ingredients], (ingId) => {
    const ing = book.ingredients.get(ingId);
    return ing ? ingredientNames(ing) : [];
  });
  const ownerSteps = part ? part.steps : baseSteps(recipe);
  const stages: ScienceStage[] = (part ? part.science : recipe.science)?.stages.filter((s) => s.stepIds.includes(step.id)) ?? [];

  return (
    <div
      className="flex min-h-dvh flex-col"
      onTouchStart={(e) => {
        const t = e.touches[0];
        touch.current = t ? { x: t.clientX, y: t.clientY } : null;
      }}
      onTouchEnd={(e) => {
        const t = e.changedTouches[0];
        const from = touch.current;
        touch.current = null;
        if (!t || !from) return;
        const dx = t.clientX - from.x;
        if (Math.abs(dx) < SWIPE_PX || Math.abs(dx) < Math.abs(t.clientY - from.y) * 1.5) return;
        move(dx < 0 ? 1 : -1);
      }}
    >
      <header className="pt-safe bg-bg">
        <div className="mx-auto flex h-14 max-w-xl items-center gap-1 px-2">
          <button
            type="button"
            aria-label="料理をやめて戻る"
            onClick={() => navigate(-1)}
            className="grid size-11 place-items-center"
          >
            <IconClose className="size-6" />
          </button>
          <h1 className="flex-1 truncate font-label text-lg font-semibold">{recipe.name}</h1>
          <span className="pr-3 text-muted tabular-nums">
            {index + 1} / {pages.length}
          </span>
        </div>
        <div className="h-1 bg-surface-2">
          <div className="h-full bg-accent" style={{ width: `${((index + 1) / pages.length) * 100}%` }} />
        </div>
        <TimerBar timers={timers} />
      </header>

      <main className="mx-auto w-full max-w-xl flex-1 px-5 pt-6 pb-6">
        <p className="font-label text-xl font-semibold text-accent">
          {part ? `${part.name}の手順${no}` : `手順${no}`}
        </p>
        <p className="mt-2 text-[1.75rem] leading-[1.55]" aria-live="polite">
          {step.text}
        </p>
        {lines.length > 0 && (
          <ul className="mt-6 border-t border-line">
            {lines.map((l) => (
              <li key={l.id} className="flex items-baseline justify-between gap-4 border-b border-line py-2.5 text-xl">
                <span className="font-label font-semibold">{book.nameOf(l.ingredientId)}</span>
                <span className="text-right">{lineText(l, k)}</span>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-6 flex flex-wrap gap-2">
          {step.minutes !== null && (
            <Button
              className="min-h-14 px-5 text-lg!"
              onClick={() => timers.start(`${part ? part.name : ''}手順${no}`, step.minutes ?? 0)}
            >
              <IconTimer className="size-6" />
              {step.minutes}分のタイマー
            </Button>
          )}
          {stages.length > 0 && (
            <Button variant="plain" className="min-h-14 text-lg!" onClick={() => setWhy(true)}>
              なぜ？
            </Button>
          )}
        </div>
      </main>

      <footer className="pb-safe sticky bottom-0 border-t border-line bg-bg">
        <div className="mx-auto grid max-w-xl grid-cols-[1fr_1.6fr] gap-2 px-4 py-3">
          <Button className="min-h-16 text-xl!" disabled={index === 0} onClick={() => move(-1)}>
            前へ
          </Button>
          <Button
            variant="primary"
            className="min-h-16 text-xl!"
            onClick={() => (last ? setCooked(true) : move(1))}
          >
            {last ? '作った' : '次へ'}
          </Button>
        </div>
      </footer>

      {why && (
        <Sheet title="なぜ？" onClose={() => setWhy(false)}>
          <div className="space-y-3">
            {stages.map((s) => (
              <ScienceStageCard key={s.id} stage={s} steps={ownerSteps} />
            ))}
          </div>
        </Sheet>
      )}
      {cooked && (
        <CookedSheet
          recipe={recipe}
          selection={selection}
          servings={servings}
          book={book}
          onClose={() => setCooked(false)}
          onDone={() => navigate(-1)}
        />
      )}
    </div>
  );
}

import { useMemo, useState } from 'react';
import { db } from '../../../data/db';
import { newId } from '../../../data/repos/base';
import { commit } from '../../../data/repos/commit';
import type { IngredientLine, Part, Recipe } from '../../../data/types';
import { todayStr } from '../../../domain/date';
import { parseExchange } from '../../../domain/exchange';
import { applyScience, type ApplyResult } from '../../../domain/recipe-build';
import { buildScienceRequest } from '../../../domain/science-request';
import { copyText } from '../../../platform/clipboard';
import { Button } from '../../components/controls';
import { ErrorList, PasteBox } from '../../components/PasteBox';
import { Sheet } from '../../components/Sheet';
import { useNotice } from '../../components/Undo';

// 今あるレシピに科学メモを付ける。依頼文をコピー → Claude の答えを貼り付け。
// docs/spec.md > Claude 連携

interface Props {
  recipe: Recipe;
  selectedParts: Part[];
  allParts: Part[];
  nameOf: (l: IngredientLine) => string;
  onClose: () => void;
}

export function ScienceSheet({ recipe, selectedParts, allParts, nameOf, onClose }: Props) {
  const notice = useNotice();
  const [text, setText] = useState('');
  const withSteps = selectedParts.filter((p) => p.steps.length > 0);

  const result = useMemo((): ApplyResult | null => {
    if (text.trim() === '') return null;
    const parsed = parseExchange(text);
    if (!parsed.ok) return parsed;
    if (parsed.data.type !== 'science') {
      return { ok: false, errors: ['科学メモのデータではありません。レシピの一覧の「＋レシピ」から取り込んでください'] };
    }
    return applyScience(parsed.data, recipe, allParts, newId, todayStr());
  }, [text, recipe, allParts]);

  const applied = result?.ok ? [...(result.recipe ? [result.recipe] : []), ...result.parts] : [];

  return (
    <Sheet
      title="科学メモを付ける"
      onClose={onClose}
      tall
      footer={
        result?.ok && applied.length > 0 ? (
          <Button
            variant="primary"
            className="w-full"
            onClick={async () => {
              const undo = await commit(db, [
                ...(result.recipe ? [{ store: 'recipes' as const, put: result.recipe }] : []),
                ...result.parts.map((put) => ({ store: 'parts' as const, put })),
              ]);
              notice({ message: '科学メモを付けました', undo });
              onClose();
            }}
          >
            取り込む
          </Button>
        ) : undefined
      }
    >
      <h3 className="font-label text-lg font-semibold">1. Claude に頼む</h3>
      <p className="pt-1 pb-3 text-muted">
        {recipe.name}の手順{withSteps.length > 0 && `と、今選んでいる${withSteps.map((p) => p.name).join('・')}`}
        を分析する依頼文です。Claude に貼り付けて送ります。
      </p>
      <Button
        className="w-full"
        onClick={async () => {
          const ok = await copyText(buildScienceRequest(recipe, selectedParts, nameOf));
          notice({ message: ok ? '依頼文をコピーしました' : 'コピーできませんでした' });
        }}
      >
        依頼文をコピー
      </Button>
      <h3 className="pt-6 pb-2 font-label text-lg font-semibold">2. 答えを貼り付ける</h3>
      <PasteBox value={text} onChange={setText} />
      {result && !result.ok && <ErrorList errors={result.errors} />}
      {result?.ok && (
        <div className="mt-3 rounded-lg border border-line bg-surface px-4 py-3">
          {applied.map((x) => (
            <p key={x.id}>
              {x.name}：{x.science?.stages.length ?? 0}工程
            </p>
          ))}
          {result.notes.map((n, i) => (
            <p key={i} className="pt-1 text-warn">
              {n}
            </p>
          ))}
        </div>
      )}
    </Sheet>
  );
}

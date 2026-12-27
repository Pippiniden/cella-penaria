import { useState } from 'react';
import type { ID, IngredientLine, Recipe, Substitute } from '../../../data/types';
import type { Composed } from '../../../domain/compose';
import type { Kitchen } from '../../../domain/kitchen';
import { judgeIngredient, type Judgement } from '../../../domain/matching';
import { lineText } from '../../../domain/scaling';
import { Button } from '../../components/controls';
import { IconCheck, IconClose, IconSwap } from '../../components/icons';

// 材料の一覧。在庫の有無と、足りないときの代用を出す。docs/spec.md > 画面仕様 > レシピ詳細

const STATE = {
  have: { label: '在庫にある', Icon: IconCheck, className: 'text-ok' },
  omittable: { label: 'なくても作れる', Icon: IconClose, className: 'text-muted' },
  substitute: { label: '代用できる', Icon: IconSwap, className: 'text-ok' },
  missing: { label: '足りない', Icon: IconClose, className: 'text-danger' },
} as const;

interface Props {
  recipe: Recipe;
  groups: Composed['ingredients'];
  k: number;
  kitchen: Kitchen;
  nameOf: (id: ID) => string;
  onShop: (ids: ID[]) => void;
}

export function Ingredients({ recipe, groups, k, kitchen, nameOf, onShop }: Props) {
  const missing = [
    ...new Set(
      groups
        .flatMap((g) => g.lines)
        .filter((l) => judgeIngredient(l, recipe, kitchen).state === 'missing')
        .map((l) => l.ingredientId),
    ),
  ];
  return (
    <>
      <div className="band">
        {groups.map((g) => (
          <section key={g.key}>
            {g.heading && (
              <h3 className="bg-surface-2 px-4 py-1.5 font-label font-semibold">{g.heading}</h3>
            )}
            <ul className="divide-y divide-line">
              {g.lines.map((l) => (
                <Row
                  key={l.id}
                  line={l}
                  k={k}
                  judgement={judgeIngredient(l, recipe, kitchen)}
                  rules={rulesOf(l.ingredientId, recipe, kitchen)}
                  kitchen={kitchen}
                  nameOf={nameOf}
                  onShop={() => onShop([l.ingredientId])}
                />
              ))}
            </ul>
          </section>
        ))}
      </div>
      {missing.length > 0 && (
        <Button className="mt-3 w-full" onClick={() => onShop(missing)}>
          足りない{missing.length}品を買い物リストへ
        </Button>
      )}
    </>
  );
}

function rulesOf(id: ID, recipe: Recipe, kitchen: Kitchen): Substitute[] {
  const o = recipe.overrides.find((x) => x.ingredientId === id);
  if (o?.rule === 'noSubstitute') return [];
  return o?.rule === 'substitute' && o.substitute ? [o.substitute] : kitchen.substitutesOf(id);
}

function Row({
  line,
  k,
  judgement,
  rules,
  kitchen,
  nameOf,
  onShop,
}: {
  line: IngredientLine;
  k: number;
  judgement: Judgement;
  rules: Substitute[];
  kitchen: Kitchen;
  nameOf: (id: ID) => string;
  onShop: () => void;
}) {
  const [open, setOpen] = useState(false);
  const { label, Icon, className } = STATE[judgement.state];
  const body = (
    <>
      <span className={`shrink-0 ${className}`}>
        <Icon className="size-5" />
        <span className="sr-only">{label}：</span>
      </span>
      <span className="min-w-0 flex-1">
        {nameOf(line.ingredientId)}
        {line.optional && <span className="ml-1.5 text-sm text-muted">なくてもよい</span>}
        {judgement.state === 'substitute' && (
          <span className="block text-sm text-muted">
            代わりに {judgement.substitute.items.map((i) => nameOf(i.ingredientId)).join('＋')}
          </span>
        )}
      </span>
      <span className="shrink-0 text-right">{lineText(line, k)}</span>
    </>
  );

  if (judgement.state === 'have') {
    return <li className="flex min-h-12 items-center gap-3 px-4 py-2">{body}</li>;
  }
  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex min-h-12 w-full items-center gap-3 px-4 py-2 text-left"
      >
        {body}
      </button>
      {open && (
        <div className="px-4 pb-3 pl-12">
          {rules.length === 0 ? (
            <p className="pb-2 text-sm text-muted">代用は登録されていません。</p>
          ) : (
            <ul className="space-y-2 pb-3">
              {rules.map((r) => (
                <li key={r.id} className="text-[0.9375rem] leading-relaxed">
                  <p>
                    {r.items.map((i, n) => (
                      <span key={i.ingredientId}>
                        {n > 0 && '＋'}
                        <span className="font-semibold">{nameOf(i.ingredientId)}</span> {i.amountText}
                        {!kitchen.has(i.ingredientId) && <span className="text-sm text-muted">（在庫なし）</span>}
                      </span>
                    ))}
                  </p>
                  {r.note && <p className="text-muted">{r.note}</p>}
                </li>
              ))}
            </ul>
          )}
          <Button onClick={onShop}>買い物リストへ</Button>
        </div>
      )}
    </li>
  );
}

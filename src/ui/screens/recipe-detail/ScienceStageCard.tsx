import { useState } from 'react';
import type { ScienceStage, Step } from '../../../data/types';
import { CONFIDENCE_LABEL, isStageStale, stageRangeLabel } from '../../../domain/science';

// 工程ごとの科学メモ。「起きていること」と「省くと」はいつも出し、残りは開いたときに出す。
// docs/spec.md > 画面仕様 > レシピ詳細

const PRIORITY = {
  must: { label: '必ず守る', className: 'bg-accent text-on-accent font-semibold' },
  flexible: { label: '簡略化できる', className: 'border border-accent/40' },
} as const;

export function ScienceStageCard({ stage, steps }: { stage: ScienceStage; steps: Step[] }) {
  const [open, setOpen] = useState(false);
  const stale = isStageStale(stage, steps);
  const more = [
    ['料理への効果', stage.effect],
    ['簡単にするなら', stage.shortcut],
    ['確度', [CONFIDENCE_LABEL[stage.confidence], stage.confidenceNote].filter(Boolean).join('。')],
  ].filter(([, v]) => v !== '');

  return (
    <aside aria-label={`なぜ：${stage.title}`} className="rounded-lg bg-surface-2 px-4 py-3 text-[0.9375rem] leading-relaxed">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-semibold">{stage.title}</span>
        <span className="text-sm text-muted">{stageRangeLabel(stage, steps)}</span>
        {stage.priority && (
          <span className={`rounded-sm px-1.5 py-0.5 text-xs ${PRIORITY[stage.priority].className}`}>
            {PRIORITY[stage.priority].label}
          </span>
        )}
        {stage.confidence === 'low' && (
          <span className="rounded-sm border border-accent/40 px-1.5 py-0.5 text-xs">確度 低</span>
        )}
      </p>
      {stale && <p className="pt-1 text-sm text-warn">手順を変える前の説明です</p>}
      <p className="pt-1.5">{stage.happening}</p>
      {stage.ifSkipped && (
        <p className="pt-1.5">
          <span className="text-muted">省くと：</span>
          {stage.ifSkipped}
        </p>
      )}
      {open && (
        <dl className="mt-2 space-y-1.5 border-t border-line pt-2">
          {more.map(([k, v]) => (
            <div key={k}>
              <dt className="inline text-muted">{k}：</dt>
              <dd className="inline">{v}</dd>
            </div>
          ))}
        </dl>
      )}
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="-mb-2 flex min-h-11 w-full items-center font-semibold text-accent"
      >
        {open ? '閉じる' : 'くわしく'}
      </button>
    </aside>
  );
}

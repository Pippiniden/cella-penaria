import type { ScienceNote, Step } from '../../../data/types';
import type { StepBlock } from '../../../domain/compose';
import { stagesByLastStep } from '../../../domain/science';
import { ScienceStageCard } from './ScienceStageCard';

// 手順の一覧。パーツの手順は見出しと左の線でまとめる。レシピ詳細と、エディタのプレビューで使う。

export function StepList({
  block,
  note,
  ownerSteps,
}: {
  block: StepBlock;
  /** 科学メモ。出さないときは null */
  note: ScienceNote | null;
  /** 科学メモの手順番号のもとになる、持ち主の全手順 */
  ownerSteps: Step[];
}) {
  const byStep = note ? stagesByLastStep(note, ownerSteps).byStep : null;
  return (
    <section className={block.part ? 'my-5 border-l-3 border-accent pl-3' : ''}>
      {block.part && (
        <h3 className="pb-2 font-label text-lg font-semibold">
          <span className="mr-2 font-sans text-sm font-normal text-muted">{block.slot?.name}</span>
          {block.part.name}
        </h3>
      )}
      <ol className="space-y-4 pb-4">
        {block.steps.map(({ step, no }) => (
          <li key={step.id} className="space-y-2.5">
            <div className="flex gap-3">
              <span className="w-6 shrink-0 text-right font-label text-xl leading-7 font-semibold text-accent tabular-nums">
                {no}
              </span>
              <p className="flex-1 text-[1.0625rem] leading-7">
                {step.text}
                {step.minutes !== null && !/\d\s*分/.test(step.text) && <span className="ml-2 text-sm text-muted">{step.minutes}分</span>}
              </p>
            </div>
            {byStep?.get(step.id)?.map((stage) => (
              <div key={stage.id} className="ml-9">
                <ScienceStageCard stage={stage} steps={ownerSteps} />
              </div>
            ))}
          </li>
        ))}
      </ol>
    </section>
  );
}

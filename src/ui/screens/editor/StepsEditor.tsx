import { useEffect, useRef, type ClipboardEvent, type KeyboardEvent } from 'react';
import { newId } from '../../../data/repos/base';
import type { ID, Slot, Step, StepEntry } from '../../../data/types';
import { blankStep } from '../../../domain/draft';
import { splitSteps } from '../../../domain/line-parse';
import { Button } from '../../components/controls';
import { IconClose } from '../../components/icons';
import { SortableList } from '../../components/SortableList';

// 手順の入力。Enter で次の手順、複数行の貼り付けは手順ごとに分ける。
// スロットの差し込み位置も同じ並びに入れて、つまんで動かせるようにする。

export function StepsEditor({
  entries,
  slots = [],
  onChange,
}: {
  entries: StepEntry[];
  slots?: Slot[];
  onChange: (entries: StepEntry[]) => void;
}) {
  const focus = useRef<ID | null>(null);
  const idOf = (e: StepEntry) => (e.type === 'step' ? e.step.id : e.slotId);
  const numbers = new Map(
    entries.filter((e) => e.type === 'step').map((e, i) => [e.type === 'step' ? e.step.id : '', i + 1]),
  );

  const insertAfter = (id: ID | null, texts: string[]) => {
    const added = texts.map((t): StepEntry => ({ type: 'step', step: blankStep(newId(), t) }));
    const at = id === null ? entries.length : entries.findIndex((e) => idOf(e) === id) + 1;
    const last = added.at(-1);
    if (last?.type === 'step') focus.current = last.step.id;
    onChange([...entries.slice(0, at), ...added, ...entries.slice(at)]);
  };
  const replace = (step: Step) =>
    onChange(entries.map((e) => (e.type === 'step' && e.step.id === step.id ? { type: 'step', step } : e)));

  return (
    <>
      {entries.length > 0 && (
        <SortableList
          items={entries}
          idOf={idOf}
          labelOf={(e) => (e.type === 'step' ? `手順${numbers.get(e.step.id) ?? ''}` : '差し込み位置')}
          onChange={onChange}
        >
          {(entry) =>
            entry.type === 'slot' ? (
              <p className="flex min-h-12 items-center pr-4 font-semibold text-accent">
                ここに「{slots.find((s) => s.id === entry.slotId)?.name ?? '切り替え'}」の手順が入る
              </p>
            ) : (
              <StepRow
                step={entry.step}
                no={numbers.get(entry.step.id) ?? 0}
                autoFocus={focus.current === entry.step.id}
                onChange={replace}
                onNext={() => insertAfter(entry.step.id, [''])}
                onPasteLines={(texts) => {
                  // 空の手順に貼り付けたときは、その行から埋める
                  const [head, ...rest] = texts;
                  if (entry.step.text !== '' || head === undefined) return insertAfter(entry.step.id, texts);
                  const at = entries.indexOf(entry);
                  const added = rest.map((t): StepEntry => ({ type: 'step', step: blankStep(newId(), t) }));
                  onChange([
                    ...entries.slice(0, at),
                    { type: 'step', step: { ...entry.step, text: head } },
                    ...added,
                    ...entries.slice(at + 1),
                  ]);
                }}
                onRemove={() => onChange(entries.filter((e) => e !== entry))}
              />
            )
          }
        </SortableList>
      )}
      <Button className="mt-3 w-full" onClick={() => insertAfter(null, [''])}>
        手順を足す
      </Button>
    </>
  );
}

function StepRow({
  step,
  no,
  autoFocus,
  onChange,
  onNext,
  onPasteLines,
  onRemove,
}: {
  step: Step;
  no: number;
  autoFocus: boolean;
  onChange: (s: Step) => void;
  onNext: () => void;
  onPasteLines: (texts: string[]) => void;
  onRemove: () => void;
}) {
  const area = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (autoFocus) area.current?.focus();
  }, [autoFocus]);
  // 文章の長さに合わせて高さを伸ばす
  useEffect(() => {
    const el = area.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [step.text]);

  const onKeyDown = (e: KeyboardEvent) => {
    // 変換を確定する Enter では進まない
    if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return;
    e.preventDefault();
    if (step.text.trim() !== '') onNext();
  };
  const onPaste = (e: ClipboardEvent) => {
    const texts = splitSteps(e.clipboardData.getData('text'));
    if (texts.length < 2) return;
    e.preventDefault();
    onPasteLines(texts);
  };

  return (
    <div className="flex items-start gap-1 py-1">
      <span className="w-5 pt-2.5 text-right font-label text-lg font-semibold text-accent tabular-nums">{no}</span>
      <div className="min-w-0 flex-1">
        <textarea
          ref={area}
          rows={1}
          aria-label={`手順${no}`}
          placeholder="何をするか"
          enterKeyHint="next"
          className="block w-full resize-none rounded-md bg-transparent px-2 py-2.5 text-base leading-relaxed placeholder:text-muted"
          value={step.text}
          onChange={(e) => onChange({ ...step, text: e.target.value })}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
        />
        <label className="flex items-center gap-1.5 px-2 pb-1.5 text-sm text-muted">
          タイマー
          <input
            inputMode="numeric"
            aria-label={`手順${no}の時間（分）`}
            placeholder="なし"
            className="min-h-9 w-14 rounded-md border border-line bg-surface px-2 text-right text-base text-ink placeholder:text-muted"
            value={step.minutes ?? ''}
            onChange={(e) => {
              const n = Number(e.target.value.normalize('NFKC').replace(/[^\d.]/g, ''));
              onChange({ ...step, minutes: n > 0 ? n : null });
            }}
          />
          分
        </label>
      </div>
      <button
        type="button"
        aria-label={`手順${no}を消す`}
        onClick={onRemove}
        className="grid size-11 shrink-0 place-items-center text-muted"
      >
        <IconClose className="size-5" />
      </button>
    </div>
  );
}

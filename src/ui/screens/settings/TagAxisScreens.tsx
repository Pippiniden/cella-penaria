import { useLiveQuery } from 'dexie-react-hooks';
import { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { db } from '../../../data/db';
import { newId } from '../../../data/repos/base';
import { commit } from '../../../data/repos/commit';
import { listTagAxes } from '../../../data/repos/master';
import type { TagAxis, TagValue } from '../../../data/types';
import { LeaveGuard } from '../../components/Confirm';
import { ActionBar, Button, Field, Section, TextInput } from '../../components/controls';
import { IconClose } from '../../components/icons';
import { ScreenHeader } from '../../components/ScreenHeader';
import { SortableList } from '../../components/SortableList';
import { useNotice } from '../../components/Undo';

// 質問とタグの編集。docs/spec.md > 画面仕様 > エディタ（タグ軸編集）

export function TagAxesScreen() {
  const axes = useLiveQuery(() => listTagAxes(db), []);
  return (
    <>
      <ScreenHeader title="質問とタグ" back right={null} />
      <div className="mx-auto max-w-xl px-4 pb-10">
        <p className="pb-3 text-muted">
          「質問で探す」で聞くことと、レシピに付けるタグです。同じくらい絞り込める質問は、上にあるものから聞きます。
        </p>
        <SortableList
          items={axes ?? []}
          idOf={(a) => a.id}
          labelOf={(a) => a.name}
          onChange={(rows) =>
            void commit(
              db,
              rows.flatMap((put, i) => (put.order === i + 1 ? [] : [{ store: 'tagAxes', put: { ...put, order: i + 1 } }])),
            )
          }
        >
          {(a) => (
            <Link to={`/settings/tags/${a.id}`} className="block py-2.5 pr-4">
              <span className="font-label text-lg font-semibold">{a.question}</span>
              {!a.askable && <span className="ml-2 text-sm text-muted">聞かない</span>}
              <span className="block text-sm text-muted">
                {a.name}：{a.values.map((v) => v.name).join('、')}
              </span>
            </Link>
          )}
        </SortableList>
        <Link
          to="/settings/tags/new"
          className="mt-3 flex min-h-11 items-center justify-center rounded-lg border border-accent/40 bg-surface font-semibold text-accent"
        >
          質問を足す
        </Link>
      </div>
    </>
  );
}

export function TagAxisEditScreen() {
  const { id = '' } = useParams();
  const axes = useLiveQuery(() => listTagAxes(db), []);
  const [blank] = useState(
    (): TagAxis => ({
      id: newId(),
      updatedAt: 0,
      deletedAt: null,
      deviceId: '',
      name: '',
      question: '',
      values: [],
      askable: true,
      order: 0,
      valueSource: 'manual',
      partTaggable: false,
    }),
  );
  if (!axes) return null;
  const axis = id === 'new' ? { ...blank, order: axes.length + 1 } : axes.find((a) => a.id === id);
  return axis ? <Editor key={axis.id} initial={axis} isNew={id === 'new'} /> : <ScreenHeader title="質問" back right={null} />;
}

function Editor({ initial: given, isNew }: { initial: TagAxis; isNew: boolean }) {
  const navigate = useNavigate();
  const notice = useNotice();
  const [initial] = useState(given);
  const [draft, setDraft] = useState(initial);
  const [adding, setAdding] = useState('');
  const [error, setError] = useState('');
  const saved = useRef(false);
  const set = (patch: Partial<TagAxis>) => setDraft({ ...draft, ...patch });
  const byMinutes = draft.valueSource === 'minutes';

  const save = async () => {
    const axis: TagAxis = {
      ...draft,
      name: draft.name.trim(),
      question: draft.question.trim(),
      values: draft.values.map((v) => ({ ...v, name: v.name.trim() })).filter((v) => v.name !== ''),
    };
    if (axis.name === '' || axis.question === '') return setError('名前と質問を入れてください');
    if (axis.values.length < 2) return setError('答えを2つ以上入れてください');
    saved.current = true;
    const undo = await commit(db, [{ store: 'tagAxes', put: axis }]);
    notice({ message: `「${axis.question}」を保存しました`, undo });
    void navigate(-1);
  };

  return (
    <>
      <ScreenHeader title={isNew ? '新しい質問' : initial.name} back right={null} />
      <div className="mx-auto max-w-xl px-4 pb-28">
        <Field label="質問">
          <TextInput
            aria-label="質問"
            placeholder="どんな気分？"
            value={draft.question}
            onChange={(e) => set({ question: e.target.value })}
          />
        </Field>
        <Field label="タグの名前" hint="レシピを編集するときの見出しになります">
          <TextInput aria-label="タグの名前" placeholder="気分" value={draft.name} onChange={(e) => set({ name: e.target.value })} />
        </Field>
        <Section title="答え">
          {draft.values.length > 0 && (
            <SortableList
              items={draft.values}
              idOf={(v) => v.id}
              labelOf={(v) => v.name}
              onChange={(values) => set({ values })}
            >
              {(v) => (
                <ValueRow
                  value={v}
                  byMinutes={byMinutes}
                  onChange={(next) => set({ values: draft.values.map((x) => (x.id === v.id ? next : x)) })}
                  onRemove={() => set({ values: draft.values.filter((x) => x.id !== v.id) })}
                />
              )}
            </SortableList>
          )}
          {!byMinutes && (
            <form
              className="flex gap-2 pt-3"
              onSubmit={(e) => {
                e.preventDefault();
                if (adding.trim() === '') return;
                set({ values: [...draft.values, { id: newId(), name: adding.trim() }] });
                setAdding('');
              }}
            >
              <TextInput aria-label="答えを足す" placeholder="さっぱり" value={adding} onChange={(e) => setAdding(e.target.value)} />
              <Button type="submit" className="shrink-0">
                足す
              </Button>
            </form>
          )}
          {byMinutes && (
            <p className="pt-2 text-sm text-muted">レシピの「かかる時間」から自動で決まるので、タグとしては入力しません。</p>
          )}
        </Section>
        <div className="mt-4">
          <Check label="「質問で探す」で聞く" checked={draft.askable} onChange={(askable) => set({ askable })} />
          {!byMinutes && (
            <Check
              label="ソースなどのパーツにも付ける"
              checked={draft.partTaggable}
              onChange={(partTaggable) => set({ partTaggable })}
            />
          )}
        </div>
        {error && (
          <p role="alert" className="pt-2 text-sm text-danger">
            {error}
          </p>
        )}
        {!isNew && !byMinutes && (
          <Button
            variant="danger"
            className="mt-4 w-full"
            onClick={async () => {
              saved.current = true;
              const undo = await commit(db, [{ store: 'tagAxes', remove: initial.id }]);
              notice({ message: `「${initial.question}」を消しました`, undo });
              void navigate(-1);
            }}
          >
            この質問を消す
          </Button>
        )}
      </div>
      <ActionBar>
        <Button variant="primary" className="flex-1" onClick={() => void save()}>
          保存
        </Button>
      </ActionBar>
      <LeaveGuard dirty={() => !saved.current && JSON.stringify(draft) !== JSON.stringify(initial)} />
    </>
  );
}

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-12 items-center gap-3">
      <input type="checkbox" className="size-5 accent-accent" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

function ValueRow({
  value,
  byMinutes,
  onChange,
  onRemove,
}: {
  value: TagValue;
  byMinutes: boolean;
  onChange: (v: TagValue) => void;
  onRemove: () => void;
}) {
  return (
    <div className="flex items-center gap-1 py-0.5 pr-1">
      <input
        aria-label={`${value.name}の名前`}
        className="min-h-11 min-w-0 flex-1 rounded-md bg-transparent px-2 text-base"
        value={value.name}
        onChange={(e) => onChange({ ...value, name: e.target.value })}
      />
      {byMinutes ? (
        <span className="flex items-center gap-1.5 pr-3 text-sm text-muted">
          {value.maxMinutes === null || value.maxMinutes === undefined ? (
            'それ以上'
          ) : (
            <>
              <input
                inputMode="numeric"
                aria-label={`${value.name}の上限（分）`}
                className="min-h-9 w-14 rounded-md border border-line bg-surface px-2 text-right text-base text-ink"
                value={value.maxMinutes}
                onChange={(e) => onChange({ ...value, maxMinutes: Number(e.target.value.replace(/\D/g, '')) || 1 })}
              />
              分まで
            </>
          )}
        </span>
      ) : (
        <button
          type="button"
          aria-label={`${value.name}を消す`}
          onClick={onRemove}
          className="grid size-11 place-items-center text-muted"
        >
          <IconClose className="size-5" />
        </button>
      )}
    </div>
  );
}

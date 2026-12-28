import { useState } from 'react';
import { sauceFamilies } from '../../../data/sauce-ideas';
import type { Part } from '../../../data/types';
import { toKey } from '../../../domain/normalize';
import { Button, GroupTitle } from '../../components/controls';
import { Sheet } from '../../components/Sheet';

// 定番ソースの候補から、Claude に調べてもらうものを選ぶ。登録済みのものは出さない。

export function SauceIdeas({
  parts,
  value,
  onChange,
}: {
  parts: Part[];
  /** 依頼文に入れる行 */
  value: string[];
  onChange: (v: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const registered = new Set(parts.map((p) => toKey(p.name)));
  const families = sauceFamilies
    .map((f) => ({
      ...f,
      sauces: f.sauces
        .filter((s) => !registered.has(toKey(s.name)))
        .map((s) => ({ ...s, request: `${s.name}（${s.origin}。${f.base}。決め手は${s.key}）` })),
    }))
    .filter((f) => f.sauces.length > 0);
  const chosen = families.flatMap((f) => f.sauces).filter((s) => value.includes(s.request));
  if (families.length === 0) return null;

  return (
    <div className="pb-3">
      <Button className="w-full" onClick={() => setOpen(true)}>
        定番のソースから選ぶ
      </Button>
      {chosen.length > 0 && <p className="pt-2">{chosen.map((s) => s.name).join('、')}</p>}
      {open && (
        <Sheet
          title="定番のソース"
          onClose={() => setOpen(false)}
          tall
          footer={
            <Button variant="primary" className="w-full" onClick={() => setOpen(false)}>
              {chosen.length === 0 ? '閉じる' : `${chosen.length}種を依頼文に入れる`}
            </Button>
          }
        >
          <p className="text-muted">
            同じ系統は土台が共通で、決め手の材料だけが違います。まず系統ごとに1つずつ選ぶと、幅が広がります。
          </p>
          {families.map((f) => (
            <section key={f.name}>
              <GroupTitle>
                {f.name}系：{f.base}
              </GroupTitle>
              <ul className="band">
                {f.sauces.map((s) => (
                  <li key={s.name}>
                    <label className="flex min-h-13 items-center gap-3 px-4 py-2">
                      <input
                        type="checkbox"
                        className="size-5 shrink-0 accent-accent"
                        checked={value.includes(s.request)}
                        onChange={(e) =>
                          onChange(e.target.checked ? [...value, s.request] : value.filter((v) => v !== s.request))
                        }
                      />
                      <span className="min-w-0 flex-1">
                        {s.name}
                        <span className="block text-sm text-muted">{s.key}</span>
                      </span>
                      <span className="shrink-0 text-sm text-muted">{s.origin}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </Sheet>
      )}
    </div>
  );
}

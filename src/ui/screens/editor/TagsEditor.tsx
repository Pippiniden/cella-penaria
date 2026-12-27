import type { TagAxis, Tags } from '../../../data/types';
import { Chip, Field } from '../../components/controls';

// タグの入力。軸ごとに値を選ぶだけ。所要時間から決まる軸は出さない。

export function TagsEditor({ axes, value, onChange }: { axes: TagAxis[]; value: Tags; onChange: (t: Tags) => void }) {
  const toggle = (axisId: string, valueId: string) => {
    const cur = value[axisId] ?? [];
    const next = cur.includes(valueId) ? cur.filter((v) => v !== valueId) : [...cur, valueId];
    const { [axisId]: _, ...rest } = value;
    onChange(next.length > 0 ? { ...rest, [axisId]: next } : rest);
  };
  return axes
    .filter((a) => a.valueSource === 'manual')
    .map((a) => (
      <Field key={a.id} label={a.name} group>
        <div className="flex flex-wrap gap-x-1.5">
          {a.values.map((v) => (
            <Chip key={v.id} selected={value[a.id]?.includes(v.id) ?? false} onClick={() => toggle(a.id, v.id)}>
              {v.name}
            </Chip>
          ))}
        </div>
      </Field>
    ));
}

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { ReactNode } from 'react';
import { IconGrip } from './icons';

// つまみを持って並べ替えられる一覧。キーボードでは、つまみを選んでスペース → 上下キー → スペース。

export function SortableList<T>({
  items,
  idOf,
  labelOf,
  onChange,
  children,
}: {
  items: T[];
  idOf: (item: T) => string;
  labelOf: (item: T, index: number) => string;
  onChange: (items: T[]) => void;
  children: (item: T, index: number) => ReactNode;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const ids = items.map(idOf);
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    onChange(arrayMove(items, ids.indexOf(String(active.id)), ids.indexOf(String(over.id))));
  };
  const nameOf = (id: string | number) => {
    const i = ids.indexOf(String(id));
    const item = items[i];
    return item === undefined ? '' : labelOf(item, i);
  };
  const position = (id: string | number) => `${ids.indexOf(String(id)) + 1}番目`;
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={onDragEnd}
      accessibility={{
        screenReaderInstructions: {
          draggable: 'スペースキーで持ち上げ、上下の矢印キーで動かし、もう一度スペースキーで置きます。Esc でやめます。',
        },
        announcements: {
          onDragStart: ({ active }) => `${nameOf(active.id)}を持ち上げました`,
          onDragOver: ({ over }) => (over ? `${position(over.id)}に動かしています` : ''),
          onDragEnd: ({ active, over }) => (over ? `${nameOf(active.id)}を${position(over.id)}に置きました` : ''),
          onDragCancel: ({ active }) => `${nameOf(active.id)}を元の位置に戻しました`,
        },
      }}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <ul className="band">
          {items.map((item, i) => (
            <Row key={idOf(item)} id={idOf(item)} label={labelOf(item, i)}>
              {children(item, i)}
            </Row>
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  );
}

function Row({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`flex items-start ${isDragging ? 'dragging' : ''}`}
    >
      <button
        ref={setActivatorNodeRef}
        type="button"
        {...attributes}
        {...listeners}
        aria-roledescription="並べ替えのつまみ"
        aria-label={`${label}を並べ替える`}
        className="grid min-h-12 w-11 shrink-0 cursor-grab touch-none place-items-center text-muted"
      >
        <IconGrip className="size-5" />
      </button>
      <div className="min-w-0 flex-1">{children}</div>
    </li>
  );
}

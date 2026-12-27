import { useEffect } from 'react';
import { useBlocker } from 'react-router';
import { Button } from './controls';
import { Sheet } from './Sheet';

// 確認。元に戻せない操作と、エディタの未保存の確認にだけ使う（ふだんは「元に戻す」バーを使う）。

export function Confirm({
  title,
  message,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
}: {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Sheet
      title={title}
      onClose={onCancel}
      footer={
        <div className="grid grid-cols-2 gap-2">
          <Button variant="danger" className="border border-danger/40" onClick={onConfirm}>
            {confirmLabel}
          </Button>
          <Button variant="primary" onClick={onCancel}>
            {cancelLabel}
          </Button>
        </div>
      }
    >
      <p>{message}</p>
    </Sheet>
  );
}

/**
 * 未保存で画面を離れようとしたら確認する。dirty は「今、未保存の変更があるか」を返す関数。
 * 保存して離れるときは、離れる前に dirty が false を返すようにしておく。
 */
export function LeaveGuard({ dirty }: { dirty: () => boolean }) {
  const blocker = useBlocker(({ currentLocation, nextLocation }) => {
    return currentLocation.pathname !== nextLocation.pathname && dirty();
  });

  // タブを閉じる・再読み込みのとき
  useEffect(() => {
    const onUnload = (e: BeforeUnloadEvent) => {
      if (dirty()) e.preventDefault();
    };
    window.addEventListener('beforeunload', onUnload);
    return () => window.removeEventListener('beforeunload', onUnload);
  }, [dirty]);

  if (blocker.state !== 'blocked') return null;
  return (
    <Confirm
      title="保存していない変更があります"
      message="このまま戻ると、変更した内容は消えます。"
      confirmLabel="破棄して戻る"
      cancelLabel="編集を続ける"
      onConfirm={() => blocker.proceed()}
      onCancel={() => blocker.reset()}
    />
  );
}

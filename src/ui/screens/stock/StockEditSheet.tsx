import { useState } from 'react';
import { db } from '../../../data/db';
import { commit } from '../../../data/repos/commit';
import type { StockView } from '../../../data/repos/stock';
import type { Location, StockItem } from '../../../data/types';
import type { StockInput } from '../../../domain/stock-changes';
import { Button } from '../../components/controls';
import { Sheet } from '../../components/Sheet';
import { StockFields } from '../../components/StockFields';
import { useNotice } from '../../components/Undo';

// 在庫の編集シート。docs/spec.md > 画面仕様 > 在庫

/** 在庫から外す。理由（使い切り・廃棄）を残し、元に戻せるように知らせる */
export function useEndStock() {
  const notice = useNotice();
  return async (item: StockView, endReason: StockItem['endReason']) => {
    const undo = await commit(db, [{ store: 'stock', remove: item.id, patch: { endReason } }]);
    const verb = endReason === 'used' ? '使い切りました' : endReason === 'discarded' ? '廃棄しました' : '消しました';
    notice({ message: `${item.name}を${verb}`, undo });
  };
}

export function StockEditSheet({
  item,
  locations,
  onClose,
}: {
  item: StockView;
  locations: Location[];
  onClose: () => void;
}) {
  const { locationId, count, level, expiresOn } = item;
  const [input, setInput] = useState<StockInput>({ locationId, count, level, expiresOn });
  const notice = useNotice();
  const endStock = useEndStock();
  const end = (reason: StockItem['endReason']) => {
    void endStock(item, reason);
    onClose();
  };

  return (
    <Sheet
      title={item.name}
      onClose={onClose}
      footer={
        <Button
          variant="primary"
          className="w-full"
          onClick={async () => {
            const row = await db.stock.get(item.id);
            if (row) {
              const undo = await commit(db, [{ store: 'stock', put: { ...row, ...input } }]);
              notice({ message: `${item.name}を変更しました`, undo });
            }
            onClose();
          }}
        >
          保存
        </Button>
      }
    >
      <StockFields tracking={item.tracking} value={input} locations={locations} onChange={setInput} />
      {item.tracking === 'expiry' && (
        <div className="grid grid-cols-2 gap-2 pt-3">
          <Button onClick={() => end('used')}>使い切った</Button>
          <Button onClick={() => end('discarded')}>廃棄した</Button>
        </div>
      )}
      <Button variant="danger" className="mt-1 w-full" onClick={() => end(null)}>
        在庫の登録を消す
      </Button>
    </Sheet>
  );
}

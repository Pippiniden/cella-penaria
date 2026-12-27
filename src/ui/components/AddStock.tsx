import { createContext, useContext, useState, type ReactNode } from 'react';
import { AddStockSheet } from './AddStockSheet';

// 食材追加シートを、どの画面からでも開けるようにする。

const OpenContext = createContext<() => void>(() => {});
export const useOpenAddStock = () => useContext(OpenContext);

export function AddStockProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <OpenContext value={() => setOpen(true)}>
      {children}
      {open && <AddStockSheet onClose={() => setOpen(false)} />}
    </OpenContext>
  );
}

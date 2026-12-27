import { useState } from 'react';
import { Outlet, ScrollRestoration, useLocation } from 'react-router';
import { AddRecipeSheet } from '../ui/components/AddRecipe';
import { AddStockProvider, useOpenAddStock } from '../ui/components/AddStock';
import { Fab } from '../ui/components/Fab';
import { TabBar } from '../ui/components/TabBar';
import { NoticeProvider } from '../ui/components/Undo';
import { UpdatePrompt } from './sw-register';

// 全画面共通の枠。下部タブと追加ボタンは、4つのタブの最初の画面にだけ出す。
// その先の画面は、戻るボタンと、画面ごとの下の操作（ActionBar）を使う。

const TAB_SCREENS = ['/', '/stock', '/recipes', '/shopping'];
/** 買い物は画面の上に入力欄があるので、追加ボタンを出さない（在庫への追加と紛らわしいため） */
const WITH_FAB = ['/', '/stock', '/recipes'];

export function AppLayout() {
  const { pathname } = useLocation();
  const showTabs = TAB_SCREENS.includes(pathname);

  return (
    <NoticeProvider>
      <AddStockProvider>
        <div className={`min-h-full ${showTabs ? 'pb-[calc(4.5rem+env(safe-area-inset-bottom))]' : ''}`}>
          <Outlet />
          {WITH_FAB.includes(pathname) && <AddButton recipes={pathname === '/recipes'} />}
          {showTabs && <TabBar />}
          <UpdatePrompt />
          <ScrollRestoration />
        </div>
      </AddStockProvider>
    </NoticeProvider>
  );
}

/** 右下の追加ボタン。レシピ一覧だけは、レシピを足す */
function AddButton({ recipes }: { recipes: boolean }) {
  const openAddStock = useOpenAddStock();
  const [open, setOpen] = useState(false);
  if (!recipes) return <Fab text="食材" label="食材を追加" onClick={openAddStock} />;
  return (
    <>
      <Fab text="レシピ" label="レシピを足す" onClick={() => setOpen(true)} />
      {open && <AddRecipeSheet onClose={() => setOpen(false)} />}
    </>
  );
}

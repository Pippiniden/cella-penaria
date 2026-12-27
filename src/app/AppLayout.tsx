import { Outlet, ScrollRestoration, useLocation, useNavigate } from 'react-router';
import { AddStockProvider, useOpenAddStock } from '../ui/components/AddStock';
import { Fab } from '../ui/components/Fab';
import { TabBar } from '../ui/components/TabBar';
import { NoticeProvider } from '../ui/components/Undo';
import { UpdatePrompt } from './sw-register';

// 全画面共通の枠。下部タブと追加ボタンは、4つのタブの最初の画面とレシピ詳細にだけ出す。

const HIDE_TABS = [/^\/settings/, /^\/recipes\/import/, /^\/cook/, /^\/question/, /^\/edit/];
const WITH_FAB = ['/', '/stock', '/shopping'];

export function AppLayout() {
  const { pathname } = useLocation();
  const showTabs = !HIDE_TABS.some((re) => re.test(pathname));

  return (
    <NoticeProvider>
      <AddStockProvider>
        <div className={`min-h-full ${showTabs ? 'pb-[calc(4.5rem+env(safe-area-inset-bottom))]' : ''}`}>
          <Outlet />
          <AddButton pathname={pathname} />
          {showTabs && <TabBar />}
          <UpdatePrompt />
          <ScrollRestoration />
        </div>
      </AddStockProvider>
    </NoticeProvider>
  );
}

/** 右下の追加ボタン。レシピ一覧だけは、レシピの取り込みに役割を変える */
function AddButton({ pathname }: { pathname: string }) {
  const openAddStock = useOpenAddStock();
  const navigate = useNavigate();
  if (WITH_FAB.includes(pathname)) return <Fab label="食材を追加" onClick={openAddStock} />;
  if (pathname === '/recipes') {
    return <Fab label="レシピを取り込む" onClick={() => void navigate('/recipes/import')} />;
  }
  return null;
}

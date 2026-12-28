import { useNavigate } from 'react-router';
import { Sheet } from './Sheet';

// レシピの足し方を選ぶシート。

const WAYS = [
  { to: '/edit/recipe/new', title: '自分で書く', note: '材料欄と手順は、まとめて貼り付けられます' },
  { to: '/recipes/import', title: 'Claude に作ってもらう', note: 'レシピの文章や URL から、「なぜ？」つきで取り込みます' },
  { to: '/edit/part/new', title: 'ソースなどのパーツを作る', note: 'いくつかの料理で使い回せます' },
  { to: '/recipes/import?for=parts', title: 'ソースを Claude に調べてもらう', note: '定番のソースから選んで、まとめて登録できます' },
];

export function AddRecipeSheet({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  return (
    <Sheet title="レシピを足す" onClose={onClose}>
      <ul className="band">
        {WAYS.map((w) => (
          <li key={w.to}>
            <button
              type="button"
              className="block w-full px-4 py-3 text-left"
              onClick={() => {
                onClose();
                void navigate(w.to);
              }}
            >
              <span className="block text-lg font-semibold text-accent">{w.title}</span>
              <span className="block text-[0.9375rem] text-muted">{w.note}</span>
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

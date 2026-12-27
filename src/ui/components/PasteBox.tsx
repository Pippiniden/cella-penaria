import { pasteText } from '../../platform/clipboard';
import { Button } from './controls';
import { useNotice } from './Undo';

// Claude の答えを貼り付ける欄。貼り付けボタンが使えない端末では、長押しで貼り付けてもらう。

export function PasteBox({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const notice = useNotice();
  return (
    <>
      <textarea
        aria-label="Claude の答え"
        rows={5}
        spellCheck={false}
        placeholder="Claude の答えのコードブロックをコピーして、ここに貼り付け"
        className="w-full resize-none rounded-xl border border-line bg-surface p-3 text-base placeholder:text-muted"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <div className="flex gap-2 pt-1">
        <Button
          className="flex-1"
          onClick={async () => {
            const text = await pasteText();
            if (text === null) notice({ message: '入力欄を長押しして貼り付けてください' });
            else if (text.trim() === '') notice({ message: 'コピーされているものがありません' });
            else onChange(text);
          }}
        >
          貼り付け
        </Button>
        {value !== '' && <Button onClick={() => onChange('')}>消す</Button>}
      </div>
    </>
  );
}

export function ErrorList({ errors }: { errors: string[] }) {
  return (
    <div role="alert" className="mt-3 rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger">
      <p className="font-semibold">取り込めませんでした</p>
      <ul className="mt-1 list-disc pl-5">
        {errors.slice(0, 8).map((e, i) => (
          <li key={i}>{e}</li>
        ))}
      </ul>
      {errors.length > 8 && <p className="mt-1">ほか{errors.length - 8}件</p>}
    </div>
  );
}

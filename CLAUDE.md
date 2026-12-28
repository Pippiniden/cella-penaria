# Cella Penaria

冷蔵庫・調味料の在庫管理と、自作レシピの検索・提案を1つにしたスマホ向けPWA。個人用で、GitHub Pages で配信する。
「在庫 → 提案 → 調理 → 在庫の減算」のループを最少の操作で回せることを最優先にする。

- 仕様: [docs/spec.md](docs/spec.md)（「仕様書の節」はこのファイルの見出し名）
- レシピの科学考証とアプリ用 JSON の作成: スキル `recipe-science-breakdown`（.claude/skills/）
- 言語: 画面の文言・コメント・コミットメッセージは日本語

## コマンド

```sh
npm install
npm run dev        # 開発サーバー（http://localhost:5173/cella-penaria/）
npm test           # Vitest（tests/ 以下）
npm run typecheck  # アプリと Service Worker の型チェック
npm run build      # 型チェック → 本番ビルド（dist/）
npm run preview    # ビルド結果の確認（Service Worker も動く）
```

作業の最後に `npm test` と `npm run build` が通ることを確認する。

## 技術スタック

TypeScript / Vite / React / Tailwind CSS v4 / Dexie.js（IndexedDB）/ vite-plugin-pwa（injectManifest）/ react-router（ハッシュ方式）/ dnd-kit（並べ替え）/ @fontsource/klee-one（見出しの書体）/ @jsquash/webp（WebP 変換の予備）/ Vitest

## 構成

上の層から下の層へだけ依存する。計算の変更は domain、保存の変更は data、見た目の変更は ui の中で完結させる。

```
src/
  app/          起動・ルーティング・Service Worker の登録・更新通知
  ui/
    screens/    画面ごとに1フォルダ（home, stock, recipes, recipe-detail, cook, question, editor, shopping, settings）
    components/ 共通部品（controls, Sheet, Undo, ScreenHeader, Fab, TabBar, SortableList, IngredientPicker, RecipeRow, CookedSheet, …）
    actions/    画面の操作を domain と data につなぐ（在庫・買い物・レシピの保存、「作った」の記録）
    hooks/      データの読み出し（useMaster、レシピまわり一式の useRecipeBook、選択と人数の useCookPlan）
    theme/      theme.css（Tailwind の設定と色の変数。ダークモード込み）
  domain/       計算すべて。純粋関数のみ（UI・DB・ネットワークを import しない）
  data/
    types.ts    型の唯一の定義
    db.ts       Dexie の DB
    migrations.ts スキーマの version 定義と同期の schemaVersion
    seed.ts     初期データ（固定ID・updatedAt=0）
    catalog.ts  食材カタログ（未登録の食材の候補と初期値。固定ID）
    food-links.ts カタログの食材と成分表の対応、単位の重さ
    sauce-ideas.ts 定番ソースの候補（名前だけ。Claude に調べてもらうときに選ぶ）
    repos/      読み書き。updatedAt と deviceId の付与はここだけ。まとめて書くのは commit、取り消しは revert
  sync/         マージ、エクスポート・インポート、Google Drive 同期（フェーズ4）
  media/        画像の縮小・WebP 変換（process-image）、保存と読み出し（images）
  platform/     端末機能（スリープ防止、タイマーの音と振動、共有、クリップボード、ファイル、ストレージ保護）
  config/       数値の初期値
  sw/           Service Worker
public/         manifest 用アイコン、foods.json（成分表）
tools/build-foods/ 成分表 Excel → foods.json の変換
tests/          domain・data・sync のテスト
.claude/skills/recipe-science-breakdown/  SKILL.md（考証の手順）、references/science-notes.md（出典つきの値と通説の検証）、references/app-json.md（アプリ用 JSON）、scripts/check.py（JSON の点検）
```

## 変えたいこと → 触る場所

まだ存在しないファイルは、そのフェーズで作るときの置き場所を示す。

| 変えたいこと | 触る場所 | 仕様書の節 | 一緒に確認 |
| --- | --- | --- | --- |
| 数値の初期値（期限の境界、画像サイズ、同期間隔、猶予日数など） | src/config | 各節 | ― |
| 期限区分の分け方 | src/domain/expiry | 期限区分 | 冷蔵庫ビューの見出し（src/ui/screens/stock） |
| 在庫あり・なしの判定、期限が近い食材 | src/domain/kitchen | 在庫の有無 | 照合結果が変わる |
| 照合の段階、代用の判定 | src/domain/matching | 在庫照合 | tests/domain/matching |
| スロットの組み合わせの展開・上限 | src/domain/combinations | 組み合わせの展開 | 照合と栄養の両方 |
| おすすめ順、並べ替えの種類 | src/domain/ranking、src/ui/screens/recipes | 既定のおすすめ順 | ホームの提案も同じ順 |
| 質問の選び方、終了条件 | src/domain/questions | 質問の軸選択 | src/ui/screens/question（答えは URL に持つ） |
| 質問文・タグの初期値 | src/data/seed | 初期データ | 使いながらの変更は設定画面で行う |
| 検索のヒットの仕方 | src/domain/normalize | 表記揺れの正規化 | 食材・食品・レシピの検索すべてに効く |
| まとめて追加の区切り方 | src/domain/bulk-parse | 表記揺れの正規化 | 在庫と買い物リストの両方で使う |
| 人数変更の分量の丸め | src/domain/scaling | 分量の換算 | 栄養計算にも倍率が効く |
| 栄養の計算方法 | src/domain/nutrition | 栄養計算 | tests/domain/nutrition |
| 成分表の食品のさがし方 | src/domain/food-search | 成分表の食品の検索 | src/ui/components/NutritionFields |
| 食材と成分表の対応、1個・大さじの重さ | src/data/food-links | 栄養計算 | 食材を catalog に足したら、ここにも足す（テストが確かめる） |
| 栄養の表示項目を増やす | tools/build-foods/parse.mjs → public/foods.json → src/domain/nutrition → src/ui/screens/recipe-detail/NutritionPanel | 栄養計算、成分表データ変換仕様 | src/data/types の Food |
| 作ったときの在庫の減らし方 | src/domain/deduction、src/ui/components/CookedSheet | 作ったときの在庫減算 | 記録は src/ui/actions/cook。元に戻すの一括取り消し |
| 材料欄の読み取り（貼り付け、分量の書き方） | src/domain/line-parse | 材料の行の読み取り | tests/domain/amounts |
| あるもので作れるソースへの入れ替え | src/domain/swap、src/ui/screens/recipe-detail/SlotField | 入れ替えの候補、レシピ詳細 | 常備品の一覧は src/data/catalog の stapleIds。tests/domain/swap |
| パーツの人数の換算 | src/domain/scaling の partForRecipe | レシピの組み立て | 材料の一覧・栄養・在庫の減算に効く |
| 定番ソースの候補 | src/data/sauce-ideas | 定番ソースの候補 | src/ui/screens/recipes/SauceIdeas |
| 調理モードで手順に添える材料 | src/domain/step-ingredients | 手順に出てくる食材 | tests/domain/step-ingredients |
| 調理モードの表示、タイマー | src/ui/screens/cook、src/platform/beep | 調理モード | ― |
| レシピ・パーツの編集画面 | src/ui/screens/editor | エディタ | 空の下書き・保存前の掃除は src/domain/draft |
| ホームの期限の札 | src/ui/screens/home/ExpiryBoard、theme.css の .fuda | 今日 | ダークモード |
| レシピの1行の書き方（作れる、あと◯品） | src/ui/components/RecipeRow | レシピ一覧 | ホーム・質問の結果と共通 |
| 買い物リストの並び | src/domain/shopping-order | 買い物リストの並び | カテゴリの順はデータ側（設定画面） |
| 保存するデータの項目を増やす・変える | src/data/types → src/data/migrations → 同期の schemaVersion → 該当するエディタ | データ仕様 | 下のルール3 |
| 食材の候補、期限目安の初期値 | src/data/catalog | 食材カタログ | ID は変えない。登録済みの食材には効かない |
| 在庫への追加のしかた、よく使う食材 | src/domain/stock-changes | 在庫への追加 | src/ui/actions/stock |
| 手順ごとの科学メモの見せ方 | src/ui/screens/recipe-detail/ScienceStageCard、src/domain/science | 科学メモ、レシピ詳細 | ― |
| Claude に渡す依頼文（渡す情報：タグ、登録済みのパーツ、家にあるもの） | src/domain/science-request | 依頼文 | 受け渡し形式 |
| 科学考証の手順、値や通説の資料 | .claude/skills/recipe-science-breakdown（SKILL.md、references/science-notes.md） | Claude 連携 | 値を足すときは出典を付ける。アカウント側のスキルの更新が要る |
| Claude の答えの形（JSON） | src/domain/exchange → src/domain/recipe-build → スキルの references/app-json.md と scripts/check.py → science-request | 受け渡し形式 | 下のルール12、tests/domain/skill |
| パーツの差し込み方 | src/domain/compose | レシピの組み立て | 科学メモの手順番号 |
| 初期の保管場所・カテゴリ・タグ | src/data/seed | 初期データ | 既に使っている端末には入らない |
| 1つの画面の表示・配置・操作 | src/ui/screens/画面名 | 画面仕様の該当画面 | ― |
| 追加シート、元に戻すバーなど共通部品 | src/ui/components/部品名 | 共通部品 | 全画面に影響 |
| 色、書体、角丸、帯と札の形 | src/ui/theme/theme.css | 見た目の方針 | ダークモード |
| タブ構成、画面のつながり | src/app/router、src/ui/components/TabBar | 画面遷移 | src/app/AppLayout（タブと追加ボタンを出す画面） |
| 同期のタイミング | src/sync/runner | 同期のタイミング | ― |
| マージの規則 | src/sync/merge | マージ規則 | tests/sync/merge（必須） |
| Google の認証 | src/sync/auth | 認証 | ― |
| 画像の縮小・形式 | src/media/process-image | 画像処理仕様 | 既存の画像は変わらない |
| 使わない画像の削除 | src/sync/orphans | 画像の掃除 | ― |
| エクスポート・インポート | src/sync/export-import | JSONエクスポートとインポート | マージ規則を共有 |
| オフライン時のキャッシュ対象 | src/sw/service-worker、vite.config.ts | キャッシュ戦略 | ― |
| 更新のお知らせの出し方 | src/app/sw-register | 更新 | ― |
| アプリ名、アイコン | vite.config.ts（manifest）、index.html、public/icons | manifest | iOS 用アイコン |
| スリープ防止、共有 | src/platform/wake-lock、src/platform/share | 端末機能 | 非対応端末での動作 |

## 変更時のルール

1. ロジックは src/domain に純粋関数で書く。画面・DB・ネットワークを読み込まない。変更したら tests/domain のテストを追加・更新する
2. 型の定義は src/data/types.ts だけに置く。画面側で同じ形の型を作り直さない
3. 保存するデータの形を変えたら、types、migrations（Dexie の version を1つ追加し、初期値の補完を `upgradeRecord` に書く）、`DATA_SCHEMA_VERSION`（1上げる）の3点を同時に変える。既存の version 定義は書き換えない
4. updatedAt と deviceId は src/data/repos の中だけで設定する（画面からは `commit` を使い、返り値を `useNotice` に渡して元に戻せるようにする）。画面や domain から直接書かない（同期の前提が崩れるため）
5. 削除は必ず deletedAt による論理削除にする。物理削除は同期の180日掃除だけ。一覧表示では `alive()` で除く
6. 画像は書き換えない。差し替えは新しいIDで保存する
7. 数値の初期値は src/config に集め、コードの中に直接書かない
8. 動きを変えたら、docs/spec.md の該当節も同じ作業の中で更新する
9. 初期データとカタログの ID は固定値にし、あとから変えない（端末ごとに投入したものが同期で二重にならないように）
10. 日付は 'YYYY-MM-DD' の文字列で扱い、計算は src/domain/date を使う
11. IndexedDB では boolean をインデックスにできない。checked などは読み込んでから絞り込む
12. Claude との受け渡し形式を変えたら、exchange・スキルの references/app-json.md と scripts/check.py・science-request を同時に変える。タグ軸の初期値を変えたら app-json.md のタグの表も直す（どちらも tests/domain/skill が確かめる）。利用者のアカウントに登録されたスキルは別の写しなので、更新が必要なことを伝える

## 画面づくりの約束

- 一覧は角丸のカードにせず `.band`（画面の端まで届く帯）にする。見出しと、ラベルとして読む名前（料理名など）は `font-label`、それ以外は標準の書体
- 朱（danger）と芥子（warn）は期限と注意だけに使う。飾りには使わない。目立たせるのはホームの期限の札だけにする
- タブと追加ボタンは4つのタブの最初の画面だけ。その先の画面は、戻るボタンと `ActionBar`（下に固定した主な操作）を使う
- スマホ縦画面が基本。頻繁に押すものは画面下半分に置き、タップ領域は最小 44×44px
- 色はテーマの変数（bg / surface / surface-2 / raised / ink / muted / line / accent / danger / warn / ok）だけを使う。直接の色指定はしない
- 色だけに意味を持たせない（期限は「今日」「3日」などの文字も出す）
- 確認ダイアログより「元に戻す」を優先する（エディタの未保存確認だけは例外）
- 空状態は短い説明1行と次の操作のボタン1つだけ
- ノッチ・ホームバーの余白は `pt-safe` / `pb-safe` か `env(safe-area-inset-*)` で取る

## 依頼の書き方（例）

```text
【変えたいこと】おすすめ順で、期限切れの食材を使うレシピを最優先にしたい
【触る場所】src/domain/ranking
【仕様書】ロジック仕様 > 既定のおすすめ順
【確認】tests/domain/ranking を追加し、ホームの提案も同じ順になること
```

## 開発フェーズ

1. 基盤と在庫：食材マスタ、在庫の2タイプ、食材追加シート、買い物リスト、JSONエクスポート（済み）
2. レシピ：Claude の答えからの取り込み、エディタ、写真、在庫照合、おすすめ順、おまかせ、人数変更、科学メモ、調理モード、「作った」での在庫減算（済み）
3. 提案：質問による絞り込み、食材から探す、代用ルールと上書き、期限優先の提案、質問とタグの編集（済み）
4. 同期：Google Drive 連携、論理削除を含むマージ ← 次はここ（Google Cloud のクライアント ID が必要）
5. 栄養：成分表の変換スクリプト、単位換算、栄養計算（済み。全2,538食品を同梱）
6. 以降：レシピテキストの取り込み、バーコード読み取り、スロット間の組み合わせ除外ルールなど

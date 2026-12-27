# build-foods

日本食品標準成分表（八訂）増補2023年を `public/foods.json` に変換する。仕様: docs/spec.md > 成分表データ変換仕様

## 全食品を入れる

1. [文部科学省のページ](https://www.mext.go.jp/a_menu/syokuhinseibun/mext_00001.html)から「第2章（データ）」の Excel（約2MB）をダウンロードする
2. `tools/build-foods/input/` に置く（.gitignore 済み。リポジトリには含めない）
3. `node tools/build-foods/build.mjs` を実行し、`public/foods.json` をコミットする

## カタログの食材に使う分だけ入れる（今の状態）

`node tools/build-foods/build.mjs --catalog` で、`catalog-foods.txt` から作る。
`catalog-foods.txt` は、2026年3月27日更新の Excel を `parse.mjs` と同じ処理で読んだ値。
列は、食品番号、食品名、kcal、たんぱく質、脂質、炭水化物、食物繊維、食塩相当量、100ml の重さ。

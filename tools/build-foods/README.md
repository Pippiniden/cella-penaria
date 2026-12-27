# build-foods

日本食品標準成分表（八訂）増補2023年を `public/foods.json` に変換する。仕様: docs/spec.md > 成分表データ変換仕様

1. [文部科学省のページ](https://www.mext.go.jp/a_menu/syokuhinseibun/mext_00001.html)から「第2章（データ）」の Excel（約2MB）をダウンロードする
2. `tools/build-foods/input/` に1つだけ置く（.gitignore 済み。リポジトリには含めない）
3. `node tools/build-foods/build.mjs` を実行する
4. `npm test` を通し、`public/foods.json` をコミットする

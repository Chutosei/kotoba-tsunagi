# ことばつなぎ

Chainle に着想を得た、日本語の言葉つなぎゲーム。1日5問。

- `public/index.html` … ゲーム本体(1ファイル。問題・効果音を埋め込み済み)
- `public/words.json`, `public/vec.json` … 単語リストと単語ベクトル(chiVe 由来、Apache License 2.0)
- `src/worker.js` … 点数の保存と分布を返す API(`/api/score`, `/api/dist`)
- `wrangler.jsonc` … Cloudflare Workers の設定(静的アセット + D1 `kotoba-tsunagi`)

main ブランチに push すると Cloudflare Workers Builds が自動でデプロイする。

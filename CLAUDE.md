# このリポジトリでの作業ルール

## デザイン・試作品 → Figma を更新する
- LP・予約フォーム・ツール画面・広告クリエイティブなど、**デザインや試作品を作ったり直したりしたら、Figma にも反映する**（オーナーの指示）。
- 置き場所：`docs/design/figma.md` に書いた Figma ファイル（ページ構成もそこに記載）。
- 書き出し：`funnel-hub/` で `npm run figma:export` → Figma MCP の `html_to_figma`（`cssSelector: ".screen"`）。
- Figma 上は編集できるレイヤーで作る（スクリーンショットの貼り付けにしない）。フォントは Noto Sans JP。

## 構成
- `funnel-hub/`：LP・4ステップ予約フォーム・広告予算シミュレーター・週次PDCA（Next.js）。`npm test` / `npm run typecheck` / `npm run check:ads`
- `docs/`：戦略・広告・運用の資料。全体の地図は `docs/README.md`
- `kankocho-v2/`：補助金の採択可能性診断（結果から予約フォームへ引継ぎ）

## 表現の注意
- 「No.1」「必ず」など根拠のない表現、収入の保証は書かない。お客様の声は実在・掲載許可ありのものだけ（`docs/strategy/15_compliance.md`）。
- 補助金の申請書類の作成で報酬を受けるのは行政書士の業務。マールテルは集客・相談まで。

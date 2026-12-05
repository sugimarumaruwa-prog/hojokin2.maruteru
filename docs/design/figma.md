# Figma（デザインの置き場所）

**ルール：デザインや試作品を作ったら、Figmaも更新する。**

## ファイル
- **Funnel Hub 画面デザイン（海丸・マールテル・スクール）**
  https://www.figma.com/design/b4HQdzzkIpm05sussCy4bP
- 中の文字はすべて編集できるレイヤーです（画像の貼り付けではない）。フォントは Noto Sans JP。

| ページ | 中身 |
|---|---|
| 01 LP（スマホ 390px） | 名義変更・免許更新・登記登録・顧問・マールテル・スクールの6LP＋スクロール途中の1画面（下部の追従ボタンが出た状態） |
| 02 予約フロー（1/4→完了） | 海丸：1/4 内容 → 2/4 状況 → 3/4 連絡先 → 4/4 日時 → 完了。補助金診断からの引継ぎ（2/4から開始）、マールテルのブランド色 |
| 03 ツール・PC表示 | 管理用ハブ、広告予算シミュレーター、週次PDCAボード（空の状態と、その下に1週間分の入力例＝判定バッジつき）、LPのPC表示（海丸・マールテル） |
| 04 広告・販促物 | Meta広告ストーリーズ3本（免許更新・名義変更・マールテル）、8コマ漫画広告のネーム2本、店頭チラシA5（元データ：`docs/design/creatives.html`） |
| 05 補助金 採択可能性診断（スマホ） | `kankocho-v2` の画面：トップ、質問（Q1・回答選択）、結果S・結果B（「日程を選んで相談を予約する」ボタンつき）。見出しはアプリと同じ Noto Serif JP |

## 更新のしかた（画面を直したとき）
1. `funnel-hub/` でビルドしてデモモードで起動
   ```bash
   npm run build
   BOOKING_ALLOW_DEMO=true npx next start -p 3123 &
   npm run figma:export        # → funnel-hub/.figma-export/ に3つのHTML
   ```
   補助金診断（05ページ）も書き出すときは、`kankocho-v2` を予約URLつきでビルドして別ポートで起動し、URLを渡す：
   ```bash
   (cd ../kankocho-v2 && NEXT_PUBLIC_BOOKING_BASE_URL=http://localhost:3123 npm run build && npx next start -p 3124 &)
   KANKOCHO_BASE=http://localhost:3124 npm run figma:export   # → e-kankocho-mobile.html も出る
   ```
2. Figma MCP の `html_to_figma` に `cssSelector: ".screen"` を指定し、返ってきたURLに各HTMLを POST
   （`Content-Type: text/html`）。1画面が1フレームになり、新しいページに入る。
3. 古いフレームを消して、新しいフレームを該当ページに移す（ページ名・フレーム名はそのまま使える）。
   取り込んだフレームは名前が「Section - …(Funnel Hub)」になり、01ページに入るので、名前を整えて該当ページへ移す。

- 予約フローは自動で 1/4→完了 まで進めて、各ステップを記録します（入力値はサンプル）。
- LP下部の追従ボタンは、LP全体の書き出しでは外し、別に「スクロール後の1画面」（844px）として書き出します。
- 週次PDCAボードは、空の状態に加えてサンプルの数字を入れた状態も書き出します（判定バッジ・改善案の見え方の確認用）。
- クラウド環境から送る場合、ネットワークで `mcp.figma.com` を許可しておく必要があります。

## 広告・販促物（04ページ）を直すとき
- 元データは `docs/design/creatives.html`（1ファイルに6点）。文言は 06章（Meta広告・漫画台本）と 07章（チラシ）から。
- 直したら `html_to_figma` に `cssSelector: ".screen"` でこのファイルを POST → 04ページの古いフレームと差し替え。
- ストーリーズは上下250pxに文字を置かない（スマホのUIに隠れるため）。漫画のグレーの枠は作画待ち（AI画像やイラストを入れる場所）。
- 取り込み後に、文中の一部だけ色を変えた見出し（チラシの「前の持ち主」など）がずれることがあるので、Figmaで1つのテキストにまとめ直す。

## Figmaで直したデザインをコードに戻すとき
Figmaのフレームのリンク（`?node-id=…` 付き）を渡して「このデザインに合わせて」と頼めば、
`funnel-hub/app/globals.css` と各コンポーネントに反映します。

# Figma（デザインの置き場所）

**ルール：デザインや試作品を作ったら、Figmaも更新する。**

## ファイル
- **Funnel Hub 画面デザイン（海丸・マールテル・スクール）**
  https://www.figma.com/design/b4HQdzzkIpm05sussCy4bP
- 中の文字はすべて編集できるレイヤーです（画像の貼り付けではない）。フォントは Noto Sans JP。

| ページ | 中身 |
|---|---|
| 01 LP（スマホ 390px） | 名義変更・免許更新・登記登録・顧問・マールテル・スクールの6LP |
| 02 予約フロー（1/4→完了） | 海丸：1/4 内容 → 2/4 状況 → 3/4 連絡先 → 4/4 日時 → 完了。補助金診断からの引継ぎ（2/4から開始）、マールテルのブランド色 |
| 03 ツール・PC表示 | 管理用ハブ、広告予算シミュレーター、週次PDCAボード、LPのPC表示（海丸・マールテル） |

## 更新のしかた（画面を直したとき）
1. `funnel-hub/` でビルドしてデモモードで起動
   ```bash
   npm run build
   BOOKING_ALLOW_DEMO=true npx next start -p 3123 &
   npm run figma:export        # → funnel-hub/.figma-export/ に3つのHTML
   ```
2. Figma MCP の `html_to_figma` に `cssSelector: ".screen"` を指定し、返ってきたURLに各HTMLを POST
   （`Content-Type: text/html`）。1画面が1フレームになり、新しいページに入る。
3. 古いフレームを消して、新しいフレームを該当ページに移す（ページ名・フレーム名はそのまま使える）。

- 予約フローは自動で 1/4→完了 まで進めて、各ステップを記録します（入力値はサンプル）。
- LP下部の追従ボタンは、スクロール後に出る部品なので書き出しでは外しています。
- クラウド環境から送る場合、ネットワークで `mcp.figma.com` を許可しておく必要があります。

## Figmaで直したデザインをコードに戻すとき
Figmaのフレームのリンク（`?node-id=…` 付き）を渡して「このデザインに合わせて」と頼めば、
`funnel-hub/app/globals.css` と各コンポーネントに反映します。

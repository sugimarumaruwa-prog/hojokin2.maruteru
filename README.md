# hojokin2.maruteru

マールテル合同会社／海丸海事代理士事務所の集客・商品化プロジェクト。

| フォルダ | 内容 |
|---|---|
| [`docs/`](docs/README.md) | **戦略マップ（まずここから）**：一本の筋・商品ラダー・90日ロードマップ・全16章の実行計画 |
| [`docs/ads/`](docs/ads/) | リスティング広告のキーワード・除外キーワード・広告文（文字数チェック済み） |
| [`funnel-hub/`](funnel-hub/README.md) | LP（6本）・4ステップ予約フォーム・Googleカレンダー自動予約・広告費逆算シミュレーター・週次PDCAボード（Next.js） |
| [`docs/design/figma.md`](docs/design/figma.md) | **Figma**：LP・予約フロー・ツール・補助金診断の25画面＋広告・チラシ6点（編集できるレイヤー）と更新手順 |
| `kankocho-v2/` | 観光庁補助金 採択可能性診断（Next.js）。`NEXT_PUBLIC_BOOKING_BASE_URL` を設定すると結果画面から funnel-hub の予約へつながる |

```bash
cd funnel-hub && npm install && npm run dev   # http://localhost:3000
npm test                                      # 39件のテスト
```

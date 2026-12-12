# マールテル コンテンツ工場

マールテル合同会社の情報発信（5 ライン）と会議の後処理（議事録 → タスク → 予定）を、工程ごとの AI ロボットが進める「工場」の設計書と、実装の出発点です。
人がやるのは撮影と承認だけ。進み具合は 3D の工場・ボード・カレンダーで見えます。

## 中身

| ファイル | 何か |
|---|---|
| `docs/SPEC.md` | 設計書（何を作るか）。**まずこれ** |
| `docs/MILESTONES.md` | 作る順番と受け入れ条件。各段階に Codex へ貼る文が付いている |
| `config/lines.yaml` | 6 本のラインと部屋の定義。画面も worker もここから作られる |
| `config/settings.yaml` | 作業時間、通知の時刻、カレンダーなど |
| `config/schemas/` | 議事録とタスク候補の出力の形 |
| `db/schema.sql` | DB の形 |
| `prompts/` | 各ロボへの指示書 |
| `prototype/factory.html` | 3D 工場の見た目の試作（ブラウザで開ける） |
| `AGENTS.md` / `CLAUDE.md` | Codex / Claude Code がこのフォルダで守るルール |

## Codex（または Claude Code）での進め方

1. このフォルダがあるリポジトリとブランチを Codex で開く。
2. `docs/MILESTONES.md` の **M0 の「貼る文」** をそのまま貼る。
3. 終わったら `docs/PROGRESS.md` を見て、✅ がそろっていれば次の M1 へ。❌ があれば「❌ のところを直して」と返す。
4. 仕様を変えたいときは `docs/SPEC.md` と `config/` を先に直してから、次のマイルストーンを頼む。

Codex は `AGENTS.md` を、Claude Code は `CLAUDE.md`（中身は `AGENTS.md` の読み込み）を自動で読みます。どちらに頼んでも同じルールで進みます。

## 決まっていないこと

`docs/SPEC.md` の §14「要確認リスト」と、`config/` の `TODO(要確認)`。決まったら `config/` を書き換えるだけで反映されるように作ってあります。

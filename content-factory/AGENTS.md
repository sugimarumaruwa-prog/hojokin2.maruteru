# AGENTS.md — このフォルダで作業する AI（Codex / Claude Code）への指示

## 最初に読むもの（正本）
1. `docs/SPEC.md` — 何を作るか
2. `config/lines.yaml` — ラインと部屋の定義（画面も worker もここから作る）
3. `db/schema.sql` — DB の形
4. `docs/MILESTONES.md` — 作る順番と、それぞれの受け入れ条件

仕様と食い違うコードを書きたくなったら、コードを書かずに `docs/DECISIONS.md` に「何を・なぜ変えたいか」を書いて止まること。小さな判断（ライブラリの細かい選び方など）は自分で決めて、同じファイルに 1 行で記録する。

## 進め方
- 1 回の作業 = `docs/MILESTONES.md` のマイルストーン 1 つ。前のマイルストーンの受け入れ条件が通っている前提で進める。
- 終わったら、受け入れ条件を 1 つずつ自分で確かめる（コマンドを実行する）。結果を `docs/PROGRESS.md` に書く（✅ / ❌ と、実行したコマンド）。
- 決まっていない値（`TODO(要確認)`）で止まらない。仮の値で実装し、設定ファイルで差し替えられるようにして、`docs/PROGRESS.md` の「要確認」に足す。
- **mock ランナーだけで、工場全体が API キーなしで動く状態を、いつも保つ。**
- マイルストーンは `docs/MILESTONES.md` の「実行順」で進める。頼まれていないフェーズのラインや機能を、先回りして作らない。

## 技術の選択（変えない）
- pnpm workspaces のモノレポ / TypeScript（strict）/ Node 22
- `apps/web`：Next.js（App Router）+ React Three Fiber（3D）+ CSS Modules
- `apps/worker`：Node の常駐プロセス、node-cron、chokidar
- `packages/core`：zod、Drizzle ORM + better-sqlite3、yaml
- `services/transcribe`：Python 3.11 + faster-whisper（CLI。入力: 音声パス、出力: transcript.json）
- テスト：vitest。E2E が必要なら Playwright
- 日付：date-fns と date-fns-tz。タイムゾーンは `Asia/Tokyo`。DB には UTC の ISO 文字列で保存する

## コマンド（M0 で用意する）
```
pnpm i
pnpm dev          # web と worker を同時に起動（mock ランナー）
pnpm test         # vitest
pnpm lint && pnpm typecheck
pnpm db:reset     # data/factory.db を作り直し、lines.yaml を同期し、サンプルカードを入れる
```

## 絶対に守ること
1. **外に出る処理（投稿・送信・予定の登録・LINE の送信）は、必ず `packages/core/src/integrations/` のアダプタを通す。** アダプタの手前で `assertApproved(cardId | targetId, kind)` を呼ぶ。承認がなければ例外にする。UI の確認だけで済ませない。
2. 外に出る処理は全部 `DRY_RUN` に従う（既定は `true`）。DRY_RUN でも `outbound_log` に送る内容を残す。
3. 秘密の値はコミットしない。`.env` は git 管理外。新しい環境変数を足したら `.env.example` にも書く。
4. 画面の文字は日本語。短く、分かりやすく書く。
5. ロボの出力は zod で検証してから次の部屋に渡す。検証に失敗したら、その実行は失敗にする。
6. 状態遷移（SPEC §4）と枠探し（SPEC §5.7）と「つくりすぎない」判定（SPEC §4 ルール 6）は、純粋な関数にしてテストを書く。
7. `publish` の承認は、v1 ではいつでも任せる段階 1（人が承認）。自動で通す設定やコードを書かない（SPEC §4 ルール 7）。
8. L7 案件ラインは、申請書類を作らず、提出もしない（行政書士法。SPEC §3 L7）。`ai_consent` が `yes` でないカードの情報を外の AI に送らない。社外秘の会議も同じ（SPEC §5.10）。
9. リード台帳に連絡先（電話・メール・住所）の欄を作らない（SPEC §7.1）。

## Claude API を呼ぶときの注意（古い書き方で書かないこと）
- SDK は `@anthropic-ai/sdk`。モデル ID は `claude-opus-5-5`（文章・議事録・分析）、`claude-haiku-5-5`（分類・キャプションなど軽い処理）、`claude-sonnet-5-5`（中くらい）。日付を付けない。
- 構造化出力は `client.messages.parse({ ..., output_config: { format: zodOutputFormat(Schema) } })` を使う（`import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod"`）。`response.parsed_output` が `null` なら失敗として扱う。
- `claude-opus-5-5` では `thinking` を書かない（常に adaptive）。`thinking: { type: "disabled" }` や `budget_tokens` を送ると 400 になる。考える深さは `output_config: { effort: "low" | "medium" | "high" }` で決める（既定は `medium`）。
- アシスタントの先頭を埋める prefill は使えない（400）。
- `tool_choice` の `any` や `tool` での強制は使えない（400）。`auto` を使う。
- 長い出力（議事録・記事）は streaming で受け取る（`client.messages.stream(...).finalMessage()`）。
- 必ず `stop_reason` を見る。`"refusal"` ならやり直さず、カードを修理ステーションへ送る。`"max_tokens"` なら `max_tokens` を上げて 1 回だけやり直す。
- 使ったトークン（`usage`）を `runs` に記録する。

## CLI ランナー（`claude-code` / `codex`）
- 作業フォルダ `data/work/<cardId>/<stationKey>/` を作り、そこで起動する。入力は `input.json`、指示（差し込み済み）は `prompt.md` として置く。差し込みのルールは SPEC §9.1。
- `claude-code`：`claude -p` に指示を渡し、`--output-format stream-json` の出力を読んで進捗とトークンを記録する。使える道具は部屋ごとに `--allowedTools` で絞る。
- `codex`：`codex exec` を使う。フラグは `codex exec --help` で確かめてから書く。
- どちらも、終わったら `output.json` があるか、形が正しいかを確かめる。ないか違えば失敗。
- タイムアウトは部屋ごと（既定 30 分）。超えたらプロセスを止めて失敗にする。

## 完了の定義
- 受け入れ条件がすべて ✅
- `pnpm lint && pnpm typecheck && pnpm test` が通る
- `pnpm dev` で、mock のまま工場が動く
- `docs/PROGRESS.md` を更新した

# 作る順番（マイルストーン）

1 つのマイルストーン = Codex（または Claude Code）に投げる 1 回分。上から順に進める。
各マイルストーンの最後にある「貼る文」を、そのまま Codex に貼ればよい。

先に **会議室（M4）** を動かす順番にしてある。外部の審査が要らず、毎週すぐ役に立つから。

| # | 名前 | できあがると | 目安 |
|---|---|---|---|
| M0 | 土台 | リポジトリが動き、テストとリンターが通る | 半日 |
| M1 | データと設定 | lines.yaml と DB がつながり、カードが状態遷移する | 1〜2 日 |
| M2 | ボードとあなたの机 | ブラウザでカードの流れが見え、承認ボタンが押せる | 1〜2 日 |
| M3 | worker とロボ | mock のロボがカードを部屋から部屋へ運ぶ。本物のランナーも差し替えられる | 2〜3 日 |
| M4 | 会議室 | 録音を置くと議事録・タスク候補ができ、承認すると予定の候補が出て、カレンダーに入る | 3〜5 日 |
| M5 | LINE で承認 | スマホの LINE で「必要ですか？」に答えられる | 1〜2 日 |
| M6 | 3D 工場 | プロトタイプが本物のデータで動く | 3〜5 日 |
| M7 | 発信ライン | L3 → L2 → L4 → L1 → L5 の順に本物にする | 1 ライン 2〜5 日 |
| M8 | 学びのループ | 結果の数字が毎週学びメモになり、次の企画に使われる | 2 日 |
| M9 | 運用 | Mac で常駐し、止まったら知らせ、毎日バックアップ | 1 日 |

目安は AI に任せたときの暦の日数（確認やつまずきを含む）。

---

## M0 土台

**作るもの**
- `content-factory/` を pnpm workspaces のモノレポにする：`apps/web`、`apps/worker`、`packages/core`、`services/transcribe`（中身は空の CLI で可）
- TypeScript strict、ESLint、Prettier、vitest
- `pnpm dev` で web と worker を同時に起動（`concurrently` など）
- `.env.example`（このフォルダにある）を読む仕組み。`.gitignore` に `data/` と `.env`
- `docs/PROGRESS.md` と `docs/DECISIONS.md` を作る

**受け入れ条件**
- [ ] `pnpm i && pnpm lint && pnpm typecheck && pnpm test` が通る（テストは 1 本以上）
- [ ] `pnpm dev` で `http://localhost:3000` に「コンテンツ工場」と表示され、worker のログに「worker started」と出る
- [ ] `git status` に `data/` と `.env` が出ない

**貼る文**
```
content-factory/AGENTS.md と content-factory/docs/SPEC.md を読んでから、
content-factory/docs/MILESTONES.md の M0 を実装して。
受け入れ条件を全部コマンドで確かめて、結果を docs/PROGRESS.md に書いて。
```

---

## M1 データと設定

**作るもの**
- `packages/core/src/config/`：`config/lines.yaml` と `config/settings.yaml` を読み、zod で検証する（形は lines.yaml 冒頭のコメントのとおり）
- `packages/core/src/db/`：`db/schema.sql` と同じ形の Drizzle スキーマ、マイグレーション、`pnpm db:reset`（DB を作り直し、yaml のラインと部屋を同期し、各ラインにサンプルカードを 3〜6 枚入れる）
- `packages/core/src/flow/`：状態遷移（SPEC §4）を純粋な関数で。`nextStation()`、`onRunSucceeded()`、`onRunFailed()`、`onApproved()`、`onRejected()`、`assertApproved()`
- `apps/web` の API：`GET /api/lines`、`GET /api/cards?line=`、`GET /api/cards/:id`、`POST /api/cards`（手動でカードを作る）、`GET /api/stream`（SSE。`events` テーブルの新しい行を流す）

**受け入れ条件**
- [ ] lines.yaml の部屋の id を 1 つ壊すと、起動時に「どのラインのどこが悪いか」が分かるエラーで止まる
- [ ] `pnpm db:reset` のあと `GET /api/lines` が 6 ラインを返す
- [ ] 状態遷移のテスト：成功 → 次の部屋、2 回失敗 → やり直し、3 回目 → repair、差し戻し → `on_reject` の部屋に `reject_note` 付きで戻る、`skip_if` が真なら飛ばす、最後の部屋 → archived
- [ ] `assertApproved()` のテスト：承認がない・却下・別のカードの承認では例外になる
- [ ] `curl -N localhost:3000/api/stream` を開いたまま `POST /api/cards` すると、イベントが届く

**貼る文**
```
content-factory/AGENTS.md を読んでから、docs/MILESTONES.md の M1 を実装して。
DB は db/schema.sql、設定は config/lines.yaml と config/settings.yaml が正。
状態遷移は SPEC §4 のとおり純粋関数にしてテストを書いて。
受け入れ条件を確かめて docs/PROGRESS.md に書いて。
```

---

## M2 ボードとあなたの机

**作るもの**
- `/board`：ラインを切り替えるタブと、部屋ごとの列のカンバン。カードには状態（作業中 / あなた待ち / 順番待ち / 修理）、進み具合のバー、残り時間を出す。SSE で自動更新する
- `/inbox`：承認待ちを古い順に 1 件ずつ出す。［承認］［差し戻し（メモ必須）］［直して承認］。キーボード操作（A / R / E）
- `/lines/:line/:station`：部屋の詳細（今のカード、順番待ち、作業ログ、最近の実行）
- スマホ幅（400px）で崩れない

**受け入れ条件**
- [ ] 2 つのブラウザで `/board` を開き、片方で承認すると、もう片方も 2 秒以内に変わる
- [ ] 差し戻しでメモが空なら送れない
- [ ] Playwright で：`/inbox` → 承認 → カードが次の部屋に進む、のテストが通る
- [ ] 400px 幅で横にスクロールしない（`/inbox`）

**貼る文**
```
content-factory/AGENTS.md を読んでから、docs/MILESTONES.md の M2 を実装して。
画面の見た目は prototype/factory.html の色づかい（暗い背景、ラインごとの色、
作業中=緑、あなた待ち=黄）に合わせて。受け入れ条件を確かめて docs/PROGRESS.md に書いて。
```

---

## M3 worker とロボ

**作るもの**
- `apps/worker`：1 秒ごとに各部屋を見て、空いていれば順番待ちの先頭を取り出し、ランナーで実行する（`concurrency` を守る）
- ランナー 5 種（SPEC §9.1）：`mock`、`code`、`claude-api`、`claude-code`、`codex`。まず `mock` と `code` を完成させる。残り 3 つは、キーがなければ「未設定」でカードを止めるところまででよい
- 指示書の読み込みと差し込み（SPEC §9.1 の記号すべて）と、`context` の関数（まずは `transcript`、`open_tasks`、`projects`、`previous_minutes`、`recent_posts`、`recent_titles` の入れ物だけ）
- `output.json` の検証（lines.yaml の `outputs`）→ 次の部屋の `inputs_json` にまとめる
- 残り時間（過去の中央値 − 経過時間）、トークンとコストの記録
- やり直し（1 分後・5 分後）と修理ステーション。修理に入ったらあなたの机に `repair` の承認を出す
- `ideation_cron` でネタ出しのカードを作る。`trigger: youtube_rss` と `meeting_inbox` の監視は M4・M7 で中身を作るので、ここでは差し込み口だけ用意する

**受け入れ条件**
- [ ] `DRY_RUN=true` かつ全部 mock の状態で 10 分動かすと、どのラインでもカードが人の部屋まで進み、あなたの机に承認が出る
- [ ] 承認するとカードが最後まで進んで archived になり、`outbound_log` に `dry_run=1` の記録が残る
- [ ] mock の部屋を「必ず失敗」にすると、2 回やり直して repair に入る
- [ ] worker を途中で止めて起動し直しても、running のまま残るカードがない（起動時に running を queued に戻す）
- [ ] `claude-api` ランナー：`ANTHROPIC_API_KEY` があるとき、`meeting:minutes` にサンプルの文字起こしを流すと、スキーマどおりの議事録ができる（キーがなければスキップされるテストでよい）

**貼る文**
```
content-factory/AGENTS.md を読んでから、docs/MILESTONES.md の M3 を実装して。
ランナーは SPEC §9.1 のインターフェースで。Claude API は AGENTS.md の注意どおりに書いて
（messages.parse + zodOutputFormat、thinking は書かない、stop_reason を見る）。
受け入れ条件を確かめて docs/PROGRESS.md に書いて。
```

---

## M4 会議室（議事録 → タスク → 予定）

**作るもの**
- 受付：`MEETING_INBOX_DIR` を chokidar で監視（書き込みが終わるまで待つ）。sha256 で同じ録音を 2 回処理しない。`/meetings` へのドラッグ＆ドロップでも受け付ける
- 文字起こし：`services/transcribe`（faster-whisper large-v3、10 分ごとに区切る、タイムスタンプ付き）。`TRANSCRIBER=external` のときの差し込み口も作る
- 議事録・分析・タスク抽出：`prompts/meeting-minutes.md`、`prompts/meeting-analyze.md`、`prompts/task-extract.md` と `config/schemas/*.json`
- タスク承認：タスク 1 件ごとに `task` の承認。新規プロジェクトは `project` の承認
- 予定の提案：`packages/core/src/schedule/propose.ts`（SPEC §5.7 の純粋関数）＋ Google カレンダーの freebusy
- 予定の承認 → Google カレンダーに登録（`calendars.task_calendar`）、議事録の Markdown を `MEETING_OUTPUT_DIR` に保存
- `/meetings`：会議の一覧、議事録の表示、タスク候補（根拠の発言とタイムスタンプ付き）、プロジェクト一覧

**受け入れ条件**
- [ ] `fixtures/meeting-sample.m4a`（2〜3 分の自作の録音）をフォルダに置くと、議事録とタスク候補があなたの机に届く
- [ ] 同じファイルをもう一度置いても、2 枚目のカードはできない
- [ ] 枠探しのテスト：昼休みと既存の予定を避ける、前後 15 分あける、締切の前日までに置く、90 分を超えるタスクは分ける、土日に置かない
- [ ] `DRY_RUN=true` では Google カレンダーに登録せず、`outbound_log` に予定の中身が残る
- [ ] `DRY_RUN=false` で、承認した予定だけが「工場タスク」カレンダーに入る（手で確かめて PROGRESS に書く）

**貼る文**
```
content-factory/AGENTS.md を読んでから、docs/MILESTONES.md の M4 を実装して。
仕様は SPEC §5。枠探しは AI に任せず propose.ts の純粋関数で、テストを先に書いて。
受け入れ条件を確かめて docs/PROGRESS.md に書いて。
```

---

## M5 LINE で承認

**作るもの**
- `packages/core/src/integrations/line.ts`：Messaging API の push（Flex Message、ボタンは postback）
- `apps/web/app/api/line/webhook`：署名を検証し、postback を承認に反映する。`settings.yaml` の承認者以外は無視する
- まとめ通知（朝 9 時・夕方 17 時）、急ぎの即時通知、締切前日のリマインド
- 通知には Web の詳細へのリンクを付ける

**受け入れ条件**
- [ ] 署名が違う webhook は 401
- [ ] 承認者でない userId の postback は無視され、ログに残る
- [ ] 同じボタンを 2 回押しても、承認は 1 回だけ（2 回目は「すでに処理済み」と返す）
- [ ] 実機の LINE でタスクの承認 → `/inbox` から消える（手で確かめて PROGRESS に書く）

**貼る文**
```
content-factory/AGENTS.md を読んでから、docs/MILESTONES.md の M5 を実装して。
LINE Notify は終わっているので Messaging API を使って。webhook の署名検証は必須。
受け入れ条件を確かめて docs/PROGRESS.md に書いて。
```

---

## M6 3D 工場

**作るもの**
- `prototype/factory.html` を `apps/web` の `/` に React Three Fiber で移植する
- ラインと部屋は `/api/lines` から自動で並べる（部屋の数がラインごとに違ってよい）。L5 は `formats` の数だけ段を分ける
- 会議室（左奥のガラス張りの部屋）、あなたの机（正面手前。承認待ちの件数だけ書類が積まれ、ランプが点く）、修理ステーション（赤ランプ）、右の壁のカレンダー（投稿とタスクの 1 週間）
- 作業中の部屋だけロボが出て「〇〇中・残り何分」。部屋をクリックで `/lines/:line/:station`
- 奥の窓は時刻で朝・昼・夕方・夜。大画面に今週の公開本数・あなた待ち・今月のコスト
- `prefers-reduced-motion` のときは動きを止める。スマホではボードに誘導する

**受け入れ条件**
- [ ] mock で動かしている間、ボードと 3D 工場の「作業中の部屋」が一致する
- [ ] 承認待ちを 1 件増やすと、机の書類が 1 枚増える
- [ ] ライン数を 7 にしても、重ならずに並ぶ
- [ ] 一般的なノート PC で 30fps 以上（Chrome の Performance で確かめて PROGRESS に書く）

**貼る文**
```
content-factory/AGENTS.md を読んでから、docs/MILESTONES.md の M6 を実装して。
prototype/factory.html の見た目と動き（ロボの出入り、時刻での空の変化、右の壁のカレンダー）を
React Three Fiber で本物のデータにつないで。受け入れ条件を確かめて docs/PROGRESS.md に書いて。
```

---

## M7 発信ライン（1 ラインずつ）

順番：**L3 HP・Web 記事 → L2 海まるコラム → L4 事務所 Instagram → L1 沖縄キャリア → L5 YouTube**
（API の審査が要らない・作業が文章だけ、のものから）

ラインごとに作るもの
- 各部屋の指示書（`prompts/`）を仕上げ、`runner` を mock から本物に切り替える
- 投稿のアダプタ：`wordpress`（下書き → 承認後に公開）、`manual_copy`（note など：本文をコピーするボタン）、`instagram`（v1 は半自動：書き出したリールとキャプションを LINE で送り、人が投稿したら URL を登録。Meta の審査が通ったら Graph API に切り替え）、`youtube`（v1 は手動でアップロードして URL を登録。新着の検知は RSS）
- 結果の取得：WordPress / Search Console / Instagram / YouTube

受け入れ条件（ラインごと）
- [ ] 本物のランナーで 1 本、最初の部屋から承認まで通り、出力が人が読んで使える品質
- [ ] 承認なしでは、どの投稿アダプタも動かない（テスト）
- [ ] 公開の 1 日後に、metrics に数字が入る

**貼る文（L3 の例。ライン名を替えて使う）**
```
content-factory/AGENTS.md を読んでから、docs/MILESTONES.md の M7 を L3（web-articles）だけ実装して。
WordPress は DRY_RUN=true で下書き入稿の中身をログに出すところまで確かめ、
本番の接続は .env の値が入ったら動くようにして。受け入れ条件を確かめて docs/PROGRESS.md に書いて。
```

---

## M8 学びのループ

**作るもの**
- 毎週月曜 8 時、ライン別に「学びロボ」（`prompts/learnings.md`）が直近 4 週間の結果を読み、`data/learnings/<line>.md` に書き足す
- 各ラインのネタ出しの部屋は `{{learnings}}` で最新の学びメモを読む
- 実験タグ別の比較表（ボードの「結果」タブ）
- 週次レポートを LINE と工場の大画面に出す

**受け入れ条件**
- [ ] ダミーの metrics を入れて実行すると、伸びた投稿と伸びなかった投稿を挙げ、次に試すことが 3 つ書かれる
- [ ] 次のネタ出しの `prompt.md`（作業フォルダに残る）に、学びメモの内容が入っている

**貼る文**
```
content-factory/AGENTS.md を読んでから、docs/MILESTONES.md の M8 を実装して。
受け入れ条件を確かめて docs/PROGRESS.md に書いて。
```

---

## M9 運用

**作るもの**
- macOS の launchd（または pm2）で web と worker を常駐させる。Mac の再起動後も自動で起動する
- 毎晩 3 時に DB と `data/learnings/` をバックアップ（7 日分残す）
- worker が 5 分止まったら、または修理ステーションに 3 枚たまったら LINE で知らせる
- 月のコスト上限（`.env` の `MONTHLY_BUDGET_USD`）を超えそうなら、AI を使う部屋を止めて知らせる
- 外から見るのは Tailscale。LINE の webhook だけ Cloudflare Tunnel（または Tailscale Funnel）で公開

**受け入れ条件**
- [ ] Mac を再起動すると、工場が自動で動き出す
- [ ] worker のプロセスを止めると、5 分以内に LINE が届く
- [ ] バックアップから DB を戻して、同じ状態で起動できる

**貼る文**
```
content-factory/AGENTS.md を読んでから、docs/MILESTONES.md の M9 を実装して。
受け入れ条件を確かめて docs/PROGRESS.md に書いて。
```

# 作る順番（マイルストーン）

1 つのマイルストーン = Codex（または Claude Code）に投げる 1 回分。上から順に進める。
各マイルストーンの最後にある「貼る文」を、そのまま Codex に貼ればよい。

**番号の順ではなく、下の「実行順」の順に進める。** フェーズごとに区切り、次のフェーズに進むかは数字を見て社長が決める（SPEC §1.1、理由は `docs/REVIEW.md`）。

| # | 名前 | できあがると | 目安 |
|---|---|---|---|
| M0 | 土台 | リポジトリが動き、テストとリンターが通る | 半日 |
| M1 | データと設定 | lines.yaml と DB がつながり、カードが状態遷移する。フェーズ外のラインは動かない | 1〜2 日 |
| M2 | ボードとあなたの机 | ブラウザでカードの流れが見え、承認ボタンが押せる | 1〜2 日 |
| M3 | worker とロボ | mock のロボがカードを部屋から部屋へ運ぶ。在庫の上限と社長の処理能力を守る | 2〜3 日 |
| M4 | 会議室 | 録音を置くと議事録・タスク候補ができ、まとめて承認すると予定の候補が出て、カレンダーに入る | 3〜5 日 |
| M5 | LINE で承認 | スマホの LINE で「必要ですか？」に答えられる | 1〜2 日 |
| M6 | 3D 工場 | プロトタイプが本物のデータで動く | 3〜5 日 |
| M7 | 発信ライン | フェーズの順に、ラインを 1 本ずつ本物にする | 1 ライン 2〜5 日 |
| M8 | 学びのループ | 結果の数字（相談につながったか優先）が毎週学びメモになる。任せる段階の提案 | 2〜3 日 |
| M9 | 運用 | Mac で常駐し、止まったら知らせ、毎日バックアップ（Mac の外にも） | 1 日 |
| M10 | 売上の線 | 追跡コード、無料診断の計測、リード台帳。大画面に相談・受注・浮いた時間 | 2〜3 日 |
| M11 | L7 案件ライン | （行政書士の件が決まったら）受注した案件の段取り | 3〜4 日 |

目安は AI に任せたときの暦の日数（確認やつまずきを含む）。

### 実行順

| フェーズ | 順番 | ゲート（次に進む前に社長が見る） |
|---|---|---|
| 1 | M0 → M1 → M2 → M3 → M4 → M5 → M7（L3）→ M10 → M9 | 8〜12 週回して：会議 1 回の後処理が 15 分以下 ／ 記事経由の相談が 1 件以上、か診断開始が増え続けている。`settings.yaml` の `rollout.current_phase` を 2 にする |
| 2 | M6 → M7（L5）→ M7（L4）→ M8 | 撮影の枠を守れている ／ SNS 経由の LINE 友だち追加が測れている。`current_phase` を 3 に |
| 3 | M7（L2）→ M11（決めたら） | SPEC §14 の行政書士・粗利が決まった。`current_phase` を 4 に |
| 4 | M7（L1） | 沖縄キャリアの事業の形と届出・許可の確認が終わり、手作業で 8 週回して手応えがある |

フェーズ 1 の最後に M9 を置いているのは、フェーズ 1 から本番で毎日使うから。3D 工場（M6）は楽しく価値もあるが、売上には直接効かないのでフェーズ 2 にした。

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
- [ ] `pnpm db:reset` のあと `GET /api/lines` が 7 ラインを返す（L7 は `enabled: false`）
- [ ] 状態遷移のテスト：成功 → 次の部屋、2 回失敗 → やり直し、3 回目 → repair、差し戻し → `on_reject` の部屋に `reject_note` 付きで戻る、`skip_if` が真なら飛ばす、最後の部屋 → archived
- [ ] `assertApproved()` のテスト：承認がない・却下・別のカードの承認では例外になる
- [ ] `curl -N localhost:3000/api/stream` を開いたまま `POST /api/cards` すると、イベントが届く
- [ ] `rollout.current_phase: 1` のとき、`GET /api/lines` の各ラインに `active` が付き、phase 1 のライン（meeting・web-articles）だけが `active: true`。`enabled: false` のライン（subsidy-cases）は `active: false`
- [ ] `approval: publish` の部屋に `autonomy: 2` を書くと、起動時にエラーで止まる（テスト）
- [ ] `station_overrides` に行があると、その値が `lines.yaml` より優先される（テスト）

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
- つくりすぎない仕組み（SPEC §4 ルール 6）と、あんどん（ルール 8）。フェーズ外のラインを動かさない（SPEC §1.1）
- 浮いた時間の集計（`manual_min`）と `GET /api/stats`
- `ideation_cron` でネタ出しのカードを作る。`trigger: youtube_rss` と `meeting_inbox` の監視は M4・M7 で中身を作るので、ここでは差し込み口だけ用意する

**受け入れ条件**
- [ ] `DRY_RUN=true` かつ全部 mock の状態で 10 分動かすと、どのラインでもカードが人の部屋まで進み、あなたの机に承認が出る
- [ ] 承認するとカードが最後まで進んで archived になり、`outbound_log` に `dry_run=1` の記録が残る
- [ ] mock の部屋を「必ず失敗」にすると、2 回やり直して repair に入る
- [ ] worker を途中で止めて起動し直しても、running のまま残るカードがない（起動時に running を queued に戻す）
- [ ] `claude-api` ランナー：`ANTHROPIC_API_KEY` があるとき、`meeting:minutes` にサンプルの文字起こしを流すと、スキーマどおりの議事録ができる（キーがなければスキップされるテストでよい）
- [ ] **つくりすぎない**（SPEC §4 ルール 6。純粋関数 `canStartNewCard()` にしてテスト）：公開前のカードが `wip_limit` に達したライン、未処理の承認が `capacity.approvals_per_day` 以上のとき、撮影の枠が残っていないとき（`needs_recording` のライン）は、ネタ出しのカードを作らず、`events` に理由が残る。会議の録音と手動のカードは止まらない
- [ ] フェーズ外のライン（`active: false`）では、ネタ出しも監視も動かない
- [ ] **あんどん**：コンプラ確認の部屋を 3 回続けて `ok: false` にすると、そのラインのネタ出しが止まり、あなたの机に `repair` が出る
- [ ] ロボが終えた部屋の `manual_min` が、月ごとの「浮いた時間」として集計できる（`GET /api/stats` に出る）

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
- タスク承認：タスク 1 件ごとに `task` の承認。新規プロジェクトは `project` の承認。**まとめて承認**（SPEC §5.6）：1 会議分を 1 枚にまとめ、［全部必要］［選んで決める］［全部不要］。予定は［第 1 候補で全部 OK］
- 社外秘の会議（SPEC §5.10）：ファイル名の `_社外秘` で `confidential = 1`。外の AI に送る部屋の前で `review` の承認を出して止まる
- 予定の提案：`packages/core/src/schedule/propose.ts`（SPEC §5.7 の純粋関数）＋ Google カレンダーの freebusy
- 予定の承認 → Google カレンダーに登録（`calendars.task_calendar`）、議事録の Markdown を `MEETING_OUTPUT_DIR` に保存
- `/meetings`：会議の一覧、議事録の表示、タスク候補（根拠の発言とタイムスタンプ付き）、プロジェクト一覧

**受け入れ条件**
- [ ] `fixtures/meeting-sample.m4a`（2〜3 分の自作の録音）をフォルダに置くと、議事録とタスク候補があなたの机に届く
- [ ] 同じファイルをもう一度置いても、2 枚目のカードはできない
- [ ] 枠探しのテスト：昼休みと既存の予定を避ける、前後 15 分あける、締切の前日までに置く、90 分を超えるタスクは分ける、土日に置かない
- [ ] `DRY_RUN=true` では Google カレンダーに登録せず、`outbound_log` に予定の中身が残る
- [ ] `DRY_RUN=false` で、承認した予定だけが「工場タスク」カレンダーに入る（手で確かめて PROGRESS に書く）
- [ ] ［全部必要］を 1 回押すと、その会議のタスクが全部 `approved` になり、承認の行は 1 件ずつ・同じ `batch_id` で残る
- [ ] ［第 1 候補で全部 OK］を 1 回押すと、全タスクの第 1 候補が `accepted` になる
- [ ] `2026-01-15_顧客打合せ_社外秘.m4a` を置くと、文字起こしまで進み、議事録の部屋の前で止まって `review` の承認が出る。［送らない］なら議事録は作らない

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
- **工場専用のチャネル**を使う（お客さん用の LINE 公式アカウントとは分ける。SPEC §6）。ボタンへの返事は reply で返し、push はまとめ通知・急ぎ・リマインドだけ
- 承認者ごとの担当（`approvers[].kinds`・`lines`）。担当外の承認はその人に送らない。押されても無視する
- `checklist` の付いた承認は LINE から承認できない（Web へのリンクだけを出す）

**受け入れ条件**
- [ ] 署名が違う webhook は 401
- [ ] 承認者でない userId の postback は無視され、ログに残る
- [ ] 同じボタンを 2 回押しても、承認は 1 回だけ（2 回目は「すでに処理済み」と返す）
- [ ] 実機の LINE でタスクの承認 → `/inbox` から消える（手で確かめて PROGRESS に書く）
- [ ] 担当外の種類の postback（例：`kinds: [record]` の人が `publish` を押す）は無視され、ログに残る
- [ ] `checklist` の付いた承認の通知に、承認ボタンが付いていない（テスト）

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

順番：**フェーズ 1：L3 HP・Web 記事 → フェーズ 2：L5 YouTube → L4 事務所 Instagram → フェーズ 3：L2 海まるコラム → フェーズ 4：L1 沖縄キャリア**
（売上に近く、審査が要らないものから。L4 は L5 の動画を使うので L5 の後。L1 は別事業なので最後）

ラインごとに作るもの
- 各部屋の指示書（`prompts/`）を仕上げ、`runner` を mock から本物に切り替える
- 投稿のアダプタ：`wordpress`（下書き → 承認後に公開）、`manual_copy`（note など：本文をコピーするボタン）、`instagram`（v1 は半自動：書き出したリールとキャプションを LINE で送り、人が投稿したら URL を登録。Meta の審査が通ったら Graph API に切り替え）、`youtube`（v1 は手動でアップロードして URL を登録。新着の検知は RSS）
- 結果の取得：WordPress / Search Console / Instagram / YouTube
- リンクの書き換え：公開の部屋が、本文・キャプション・概要欄の診断や LINE へのリンクに追跡コード（`posts.utm_code`）を付ける（SPEC §7.1）

L3 だけで作るもの
- 事実の表（`facts`）と、承認画面のチェック（`checklist: [facts_checked]`。出典の URL をリンクで並べる）
- 公募ウォッチ（`trigger: kobo_watch`）：`kobo_watch.urls` を毎朝取り、本文を抜き出して `kobo_snapshots` と比べる。変わっていたら企画カード（差分を inputs に入れる）と、その制度を扱った記事の見直しカードを作り、即時に知らせる
- 棚卸し（`refresh`）：公開から 180 日たった記事に、`write` の部屋から見直しのカードを作る

受け入れ条件（ラインごと）
- [ ] 本物のランナーで 1 本、最初の部屋から承認まで通り、出力が人が読んで使える品質
- [ ] 承認なしでは、どの投稿アダプタも動かない（テスト）
- [ ] 公開の 1 日後に、metrics に数字が入る
- [ ] 公開した本文の中の診断・LINE へのリンクに、すべて `utm_campaign=<utm_code>` が付いている（テスト）
- [ ] （L3）チェックを付けないと［承認］が押せない
- [ ] （L3）公募ウォッチ：保存した HTML を 2 つ用意し、締切の日付だけ変えたものを読ませると、企画カードと見直しカードができる（テスト）。同じ中身なら何もしない
- [ ] （L3）`published_at` を 181 日前にした投稿があると、見直しのカードが 1 枚だけできる

**貼る文（L3 の例。ライン名を替えて使う）**
```
content-factory/AGENTS.md を読んでから、docs/MILESTONES.md の M7 を L3（web-articles）だけ実装して。
WordPress は DRY_RUN=true で下書き入稿の中身をログに出すところまで確かめ、
本番の接続は .env の値が入ったら動くようにして。受け入れ条件を確かめて docs/PROGRESS.md に書いて。
```

---

## M8 学びのループ

**作るもの**
- 毎週月曜 8 時、ライン別に「学びロボ」（`prompts/learnings.md`）が直近 4 週間の結果を読み、`data/learnings/<line>.md` に書き足す。結果には、リード台帳から追跡コードで数えた相談・受注を入れる（`posts_with_metrics` に含める）
- 任せる段階の提案（SPEC §4 ルール 7）：直近 20 回の決定で差し戻し・修正が 1 回以下の部屋に、`autonomy` の承認を出す。承認されたら `station_overrides` に書く。上げたあと直近 10 回で 2 回差し戻されたら自動で 1 に戻す
- 12 週ごとの「このラインを続けますか？」（SPEC §1.1）：ライン別の 12 週の数字をまとめて `review` の承認を出す
- 各ラインのネタ出しの部屋は `{{learnings}}` で最新の学びメモを読む
- 実験タグ別の比較表（ボードの「結果」タブ）
- 週次レポートを LINE と工場の大画面に出す

**受け入れ条件**
- [ ] ダミーの metrics を入れて実行すると、伸びた投稿と伸びなかった投稿を挙げ、次に試すことが 3 つ書かれる
- [ ] 次のネタ出しの `prompt.md`（作業フォルダに残る）に、学びメモの内容が入っている
- [ ] 再生数が一番多い投稿と、相談が 1 件来た投稿があるダミーデータでは、相談が来た投稿を「伸びた投稿」の 1 番目に挙げる
- [ ] 差し戻し 0 回の決定が 20 回続いた `task` の部屋に、段階を上げる提案が出る。`publish` の部屋には出ない（テスト）

**貼る文**
```
content-factory/AGENTS.md を読んでから、docs/MILESTONES.md の M8 を実装して。
受け入れ条件を確かめて docs/PROGRESS.md に書いて。
```

---

## M9 運用

**作るもの**
- macOS の launchd（または pm2）で web と worker を常駐させる。Mac の再起動後も自動で起動する
- 毎晩 3 時に DB と `data/learnings/` をバックアップ（7 日分残す）。`BACKUP_OFFSITE_DIR`（Google ドライブの同期フォルダなど、Mac の外）にも 1 部置く
- worker が 5 分止まったら、または修理ステーションに 3 枚たまったら LINE で知らせる
- 月のコスト上限（`.env` の `MONTHLY_BUDGET_USD`）を超えそうなら、AI を使う部屋を止めて知らせる
- 外から見るのは Tailscale。LINE の webhook だけ Cloudflare Tunnel（または Tailscale Funnel）で公開

**受け入れ条件**
- [ ] Mac を再起動すると、工場が自動で動き出す
- [ ] worker のプロセスを止めると、5 分以内に LINE が届く
- [ ] バックアップから DB を戻して、同じ状態で起動できる
- [ ] `BACKUP_OFFSITE_DIR` にも、その夜のバックアップがある

**貼る文**
```
content-factory/AGENTS.md を読んでから、docs/MILESTONES.md の M9 を実装して。
受け入れ条件を確かめて docs/PROGRESS.md に書いて。
```

---

## M10 売上の線（計測とリード台帳）

**作るもの**（SPEC §7.1）
- 追跡コード：投稿を作るときに短いコードを振る（`posts.utm_code`）。リンクの書き換えは M7 の公開の部屋と共通の関数にする
- `kankocho-v2`（同じリポジトリの無料診断）の変更
  - 着地したときの `utm_source`・`utm_medium`・`utm_campaign` を sessionStorage に保存し、診断の最後まで持ち回る
  - GA4 の `quiz_start`・`quiz_complete`・`line_cta_click` に `source`・`campaign` を入れる
  - LINE ボタンの URL を、来た元ごとに切り替えられるようにする（環境変数で `NEXT_PUBLIC_LINE_URL_WEB` などを足し、なければ今の `NEXT_PUBLIC_LINE_URL`）
  - 今の見た目と文言は変えない
- GA4 の取り込み：毎日 1 回、追跡コード別の `quiz_start`・`line_cta_click` を取り、`metrics` に入れる（`GA4_PROPERTY_ID`）
- リード台帳 `/leads`：一覧、追加（呼び名・来た元・追跡コード）、段階を 1 タップで進める、受注のときだけ金額。LINE から「相談が来た」を 1 タップで記録できるボタン（M5 の通知に追加）
- 大画面と週次レポートの数字：今月の相談・受注（件数と金額）、浮いた時間、相談 1 件あたりの費用（AI の費用 ＋ 承認件数 × `capacity.approve_minutes_per_item` × 時給）

**受け入れ条件**
- [ ] `kankocho-v2` に `?utm_source=web&utm_medium=web-articles&utm_campaign=w3k9` で入って診断を終え、LINE ボタンを押すと、GA4 の `line_cta_click` に `campaign: w3k9` が入る（GA4 の DebugView か、`gtag` の呼び出しを見るテストで確かめる）
- [ ] `kankocho-v2` の `npm run build` が通り、utm なしで入ったときの動きと見た目が今と同じ
- [ ] `/leads` で、リードを追加 → 面談 → 提案 → 受注（金額入り）と進められる。受注にすると、L7 が動いていれば案件のカードができる
- [ ] `GET /api/stats` に、今月の相談件数・受注額・浮いた時間・相談 1 件あたりの費用が出る
- [ ] リード台帳に、電話番号やメールアドレスの欄がない

**貼る文**
```
content-factory/AGENTS.md を読んでから、docs/MILESTONES.md の M10 を実装して。
仕様は SPEC §7.1。kankocho-v2 は見た目と文言を変えずに、utm の持ち回りと GA4 のイベントだけ足して。
受け入れ条件を確かめて docs/PROGRESS.md に書いて。
```

---

## M11 L7 案件ライン（社長が決めてから）

**始める条件**：SPEC §14 の「社内に行政書士がいるか、提携しているか」が決まり、`lines.yaml` の `subsidy-cases` を `enabled: true` にしたとき。決まっていなければ、この M はやらない。

**作るもの**（SPEC §3 L7）
- `cases.intake`：リードの受注（`trigger: lead_won`）か手動でカードを作る。制度名・締切・顧客の呼び名・AI 利用の同意（`ai_consent`）を入力する画面
- ヒアリングの文字起こしは会議室と同じ関数を使う
- 指示書：`prompts/case-requirements.md`、`prompts/case-plan-draft.md`
- `cases.followup`：交付決定の内容から、実績報告などの期限をタスク候補にし、会議室と同じタスク承認に回す
- 工場は申請書類を作らず、提出もしない（行政書士法）。顧客への送信もしない（依頼文は人が送る）

**受け入れ条件**
- [ ] `ai_consent` が `no` のカードは、AI の部屋（要件チェック・依頼文・骨子）を飛ばす。Claude API が 1 回も呼ばれない（テスト）
- [ ] リードを「受注」にすると、案件のカードが受付の部屋にできる
- [ ] 内容確認で差し戻すと、計画の骨子の部屋にメモ付きで戻る
- [ ] どの部屋にも、jGrants などへの提出や、顧客へのメール送信をするアダプタがない

**貼る文**
```
content-factory/AGENTS.md を読んでから、docs/MILESTONES.md の M11 を実装して。
SPEC §3 L7 の法令の注意を必ず守って（申請書類は作らない・提出しない・ai_consent がなければ AI を使わない）。
受け入れ条件を確かめて docs/PROGRESS.md に書いて。
```

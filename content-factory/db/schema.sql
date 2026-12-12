-- コンテンツ工場 DB スキーマ（SQLite）。これが正本。Drizzle のスキーマはこれに合わせて書く。
-- 時刻は ISO 8601 の UTC 文字列。id は ULID の文字列。JSON は TEXT に入れる。
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

-- ライン・部屋は config/lines.yaml から起動時に同期する（yaml が正）
CREATE TABLE lines (
  id          TEXT PRIMARY KEY,           -- 'okinawa-career' など
  name        TEXT NOT NULL,
  color       TEXT NOT NULL,
  enabled     INTEGER NOT NULL DEFAULT 1,
  config_json TEXT NOT NULL               -- yaml のライン定義そのまま
);

CREATE TABLE stations (
  id          TEXT PRIMARY KEY,           -- '<line>:<station>' 例 'meeting:minutes'
  line_id     TEXT NOT NULL REFERENCES lines(id),
  idx         INTEGER NOT NULL,           -- ライン内の順番 0..
  key         TEXT NOT NULL,              -- 'minutes'
  name        TEXT NOT NULL,
  actor       TEXT NOT NULL CHECK (actor IN ('robot','human')),
  config_json TEXT NOT NULL,
  UNIQUE (line_id, idx)
);

CREATE TABLE cards (
  id           TEXT PRIMARY KEY,
  line_id      TEXT NOT NULL REFERENCES lines(id),
  station_key  TEXT NOT NULL,             -- 今いる部屋
  title        TEXT NOT NULL,
  format       TEXT,                      -- 'long' | 'short' | 'carousel' | 'reel' など
  status       TEXT NOT NULL CHECK (status IN ('queued','running','waiting_human','failed','repair','archived')),
  attempts     INTEGER NOT NULL DEFAULT 0, -- 今の部屋での失敗回数
  inputs_json  TEXT NOT NULL DEFAULT '{}', -- 前の部屋までの出力をまとめたもの
  reject_note  TEXT,                      -- 差し戻しのメモ（次の実行で読む）
  experiment_json TEXT,                   -- 実験タグ（フックの型、尺、投稿時間帯など）
  source       TEXT,                      -- 'ideation' | 'youtube_rss' | 'meeting_inbox' | 'kobo_watch' | 'refresh' | 'lead_won' | 'manual'
  refresh_of_post_id TEXT,                -- 見直しのカードなら、元の投稿（posts.id）
  queued_at    TEXT NOT NULL,             -- 今の部屋に入った時刻（先入れ先出しに使う）
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL
);
CREATE INDEX cards_by_station ON cards (line_id, station_key, status, queued_at);

CREATE TABLE runs (
  id           TEXT PRIMARY KEY,
  card_id      TEXT NOT NULL REFERENCES cards(id),
  station_id   TEXT NOT NULL REFERENCES stations(id),
  runner       TEXT NOT NULL,             -- mock | code | claude-api | claude-code | codex
  model        TEXT,
  status       TEXT NOT NULL CHECK (status IN ('running','succeeded','failed','refused','canceled')),
  started_at   TEXT NOT NULL,
  ended_at     TEXT,
  eta_at       TEXT,
  tokens_in    INTEGER,
  tokens_out   INTEGER,
  cost_usd     REAL,
  work_dir     TEXT,
  log_path     TEXT,
  error        TEXT
);
CREATE INDEX runs_by_station ON runs (station_id, status, ended_at);

CREATE TABLE artifacts (
  id          TEXT PRIMARY KEY,
  card_id     TEXT NOT NULL REFERENCES cards(id),
  station_key TEXT NOT NULL,
  kind        TEXT NOT NULL,              -- script | draft | video | image | json | minutes | transcript
  path        TEXT NOT NULL,
  version     INTEGER NOT NULL DEFAULT 1,
  created_at  TEXT NOT NULL
);

CREATE TABLE approvals (
  id           TEXT PRIMARY KEY,
  kind         TEXT NOT NULL CHECK (kind IN ('publish','task','schedule','project','record','repair','review','autonomy')),
  target_type  TEXT NOT NULL CHECK (target_type IN ('card','task','schedule_proposal','project','station','line')),
  target_id    TEXT NOT NULL,
  card_id      TEXT REFERENCES cards(id),
  question     TEXT NOT NULL,             -- 「タスクが発生しました：… 必要ですか？」
  context_json TEXT NOT NULL DEFAULT '{}',-- 根拠の発言、プレビュー URL など
  status       TEXT NOT NULL CHECK (status IN ('pending','approved','rejected','edited','expired')),
  decided_at   TEXT,
  decided_by   TEXT,
  channel      TEXT CHECK (channel IN ('web','line')),
  note         TEXT,                      -- 差し戻し・修正のメモ
  edit_json    TEXT,                      -- 「直して承認」の修正内容
  batch_id     TEXT,                      -- まとめて承認（SPEC §5.6）。同じ通知で出した承認は同じ値
  checklist_json TEXT,                    -- 承認時に印を付けた項目 {"facts_checked": true}
  auto         INTEGER NOT NULL DEFAULT 0,-- 任せる段階 2 以上で自動で通ったもの（24 時間は取り消せる）
  created_at   TEXT NOT NULL
);
CREATE INDEX approvals_pending ON approvals (status, created_at);
CREATE INDEX approvals_by_batch ON approvals (batch_id);

CREATE TABLE meetings (
  id              TEXT PRIMARY KEY,
  card_id         TEXT NOT NULL REFERENCES cards(id),
  title           TEXT NOT NULL,
  recorded_at     TEXT,
  source_path     TEXT NOT NULL,
  sha256          TEXT NOT NULL UNIQUE,   -- 同じ録音を 2 回処理しない
  duration_sec    INTEGER,
  transcript_path TEXT,
  minutes_json    TEXT,
  minutes_md_path TEXT,
  audio_deleted_at TEXT,
  confidential    INTEGER NOT NULL DEFAULT 0, -- 社外秘（SPEC §5.10）。外の AI に送る前に確かめる
  created_at      TEXT NOT NULL
);

CREATE TABLE projects (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL UNIQUE,
  goal        TEXT,
  status      TEXT NOT NULL CHECK (status IN ('proposed','active','paused','done','rejected')),
  meeting_id  TEXT REFERENCES meetings(id),
  created_at  TEXT NOT NULL
);

CREATE TABLE tasks (
  id            TEXT PRIMARY KEY,
  project_id    TEXT REFERENCES projects(id),
  meeting_id    TEXT REFERENCES meetings(id),
  title         TEXT NOT NULL,
  detail        TEXT,
  owner         TEXT,
  due_date      TEXT,                     -- YYYY-MM-DD
  estimate_min  INTEGER NOT NULL,
  priority      TEXT NOT NULL CHECK (priority IN ('high','mid','low')),
  status        TEXT NOT NULL CHECK (status IN ('proposed','approved','rejected','scheduled','done','canceled')),
  source_quote  TEXT,
  source_time   TEXT,
  confidence    REAL,
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL
);

CREATE TABLE schedule_proposals (
  id            TEXT PRIMARY KEY,
  task_id       TEXT NOT NULL REFERENCES tasks(id),
  rank          INTEGER NOT NULL,         -- 1..3
  start_at      TEXT NOT NULL,
  end_at        TEXT NOT NULL,
  reason        TEXT NOT NULL,            -- 「締切の 2 日前・午前の空き」など
  status        TEXT NOT NULL CHECK (status IN ('proposed','accepted','rejected','superseded')),
  gcal_event_id TEXT,
  created_at    TEXT NOT NULL
);

CREATE TABLE posts (
  id            TEXT PRIMARY KEY,
  card_id       TEXT NOT NULL REFERENCES cards(id),
  platform      TEXT NOT NULL,            -- instagram | youtube | wordpress | note | tiktok
  account       TEXT,
  scheduled_at  TEXT,
  published_at  TEXT,
  external_id   TEXT,
  url           TEXT,
  utm_code      TEXT UNIQUE,              -- 追跡コード（SPEC §7.1）。リンクの utm_campaign に入れる
  review_after  TEXT,                     -- この日を過ぎたら見直しのカードを作る（line.refresh）
  topics_json   TEXT,                     -- 扱った制度名など。公募ウォッチの変更と照らす
  status        TEXT NOT NULL CHECK (status IN ('draft','scheduled','ready_manual','published','failed'))
);

CREATE TABLE metrics (
  id          TEXT PRIMARY KEY,
  post_id     TEXT NOT NULL REFERENCES posts(id),
  day_after   INTEGER NOT NULL,           -- 1 | 7 | 28
  captured_at TEXT NOT NULL,
  data_json   TEXT NOT NULL,              -- views, saves, clicks, line_friends_added など媒体ごと
  UNIQUE (post_id, day_after)
);

CREATE TABLE leads (                      -- リード台帳（SPEC §7.1）。個人情報は最小限
  id            TEXT PRIMARY KEY,
  label         TEXT NOT NULL,            -- 会社名か呼び名だけ。連絡先は入れない
  source_post_id TEXT REFERENCES posts(id),
  source_line_id TEXT REFERENCES lines(id),
  channel       TEXT,                     -- web | instagram | youtube | line | referral | unknown
  utm_json      TEXT,                     -- 分かれば utm_source / utm_medium / utm_campaign
  status        TEXT NOT NULL CHECK (status IN ('inquiry','meeting','proposal','won','lost')),
  amount_yen    INTEGER,                  -- 受注のときだけ
  lost_reason   TEXT,
  case_card_id  TEXT REFERENCES cards(id),-- 受注して L7 のカードができたら
  first_touch_at TEXT NOT NULL,
  updated_at    TEXT NOT NULL
);
CREATE INDEX leads_by_status ON leads (status, updated_at);

CREATE TABLE station_overrides (          -- 設定画面での上書き。lines.yaml より優先（SPEC §8）
  station_id  TEXT PRIMARY KEY REFERENCES stations(id),
  runner      TEXT,
  model       TEXT,
  autonomy    INTEGER CHECK (autonomy BETWEEN 1 AND 3),
  reason      TEXT,                     -- 「直近 20 回で差し戻し 0」など
  approval_id TEXT REFERENCES approvals(id),
  updated_at  TEXT NOT NULL
);

CREATE TABLE kobo_snapshots (             -- 公募ウォッチの前回の中身（差分を取るため）
  url         TEXT PRIMARY KEY,
  fetched_at  TEXT NOT NULL,
  sha256      TEXT NOT NULL,
  text_path   TEXT NOT NULL               -- 本文を抜き出したテキストの保存先
);

CREATE TABLE events (                     -- 画面へのリアルタイム配信（SSE）用
  seq       INTEGER PRIMARY KEY AUTOINCREMENT,
  ts        TEXT NOT NULL,
  type      TEXT NOT NULL,                -- card.moved | run.started | run.progress | run.finished | approval.created | approval.decided ...
  payload_json TEXT NOT NULL
);

CREATE TABLE outbound_log (               -- 外に出る処理の記録（DRY_RUN のときも残す）
  id          TEXT PRIMARY KEY,
  ts          TEXT NOT NULL,
  integration TEXT NOT NULL,              -- instagram | wordpress | gcal | line | youtube | anthropic（社外秘の確認後に送ったもの）
  action      TEXT NOT NULL,
  approval_id TEXT REFERENCES approvals(id),
  dry_run     INTEGER NOT NULL,
  request_json TEXT NOT NULL,
  response_json TEXT,
  ok          INTEGER
);

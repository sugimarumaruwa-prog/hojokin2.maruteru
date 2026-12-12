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
  source       TEXT,                      -- 'ideation' | 'youtube_rss' | 'meeting_inbox' | 'manual'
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
  kind         TEXT NOT NULL CHECK (kind IN ('publish','task','schedule','project','record','repair')),
  target_type  TEXT NOT NULL CHECK (target_type IN ('card','task','schedule_proposal','project')),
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
  created_at   TEXT NOT NULL
);
CREATE INDEX approvals_pending ON approvals (status, created_at);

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

CREATE TABLE events (                     -- 画面へのリアルタイム配信（SSE）用
  seq       INTEGER PRIMARY KEY AUTOINCREMENT,
  ts        TEXT NOT NULL,
  type      TEXT NOT NULL,                -- card.moved | run.started | run.progress | run.finished | approval.created | approval.decided ...
  payload_json TEXT NOT NULL
);

CREATE TABLE outbound_log (               -- 外に出る処理の記録（DRY_RUN のときも残す）
  id          TEXT PRIMARY KEY,
  ts          TEXT NOT NULL,
  integration TEXT NOT NULL,              -- instagram | wordpress | gcal | line | youtube
  action      TEXT NOT NULL,
  approval_id TEXT REFERENCES approvals(id),
  dry_run     INTEGER NOT NULL,
  request_json TEXT NOT NULL,
  response_json TEXT,
  ok          INTEGER
);

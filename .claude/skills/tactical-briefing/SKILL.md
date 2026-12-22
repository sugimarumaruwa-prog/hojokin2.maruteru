---
name: tactical-briefing
description: SF・軍事ゲームの「作戦ブリーフィング」風の動画（暗い画面、HUD、上空・ドローン視点の地図、データ索引カード、目標リスト、人物ファイル、タイプ表示の字幕、効果音）をHTML/Canvasで作り、MP4と共有用HTMLに書き出すスキル。事業説明・サービス紹介・会社紹介・採用・提案資料を「かっこよく、要点だけ」見せたいとき、ニュースや戦術マップのように「どこに何があるか・誰がどこにいるか」を俯瞰で見せたいとき、オリジナルのゲームや物語のミッション説明／カットシーンを作りたいときは必ず使う。「ブリーフィング風」「作戦説明みたいな」「SFっぽい動画」「ミッション説明」「コールオブデューティーみたいな」「ドローン視点」「HUD」「戦術マップ」「事業説明動画をかっこよく」などの言い方でも、動画という言葉がなくても使う。
---

# Tactical Briefing（作戦ブリーフィング風動画）

暗い背景に地図と HUD、字幕がタイプされていく「ミッション前のブリーフィング」形式で、
事業や物語の要点を 45〜90 秒の動画にする。すべて時刻 t の関数として描くので、
ブラウザのプレビューと MP4 書き出しが 1 フレーム単位で一致する。

```
tactical-briefing/
├── SKILL.md                  ← いまここ（手順）
├── engine/                   ← 描画エンジン（core.js / world.js / shots.js / player.html）
├── scripts/render.cjs        ← MP4・静止画・コンタクトシート・共有HTMLの書き出し
├── scripts/geojson_to_pack.py← 実在の地図データ（OSM/PLATEAU/国土数値情報のGeoJSON）を取り込む
├── assets/geo/japan.js       ← 日本の海岸線・都道府県（Natural Earth, パブリックドメイン）
├── templates/story-template.js ← 台本（story.js）のひな形。全ショット入り
└── references/               ← 必要なときだけ読む
    ├── storytelling.md       ← 事業説明→作戦説明への翻訳、構成、字幕の書き方
    ├── shots.md              ← ショット種類と全パラメータ、カメラ、地図オーバーレイ
    ├── design-language.md    ← 色・文字・動き・レイアウトのルール
    └── open-data.md          ← 使える公開データと出典の書き方
```

## 作り方（この順で進める）

### 1. 中身を集める（作り話はしない）
- 事業の事実は、リポジトリ・Drive・ユーザーの資料・過去の会話から集める。数字・実績・顧客の声を**作らない**。
  分からないところは `【仮】` と書いた仮の値にして、最後にユーザーへ確認する。
- 地図に出す場所（本社、店舗、対象エリア、港など）の緯度経度を決める。正確な位置が不明なら市区町村の代表点でよい。
- 物語・ゲーム用なら、登場人物・場所・目的・時間制限・リスクを 1 行ずつ決める（オリジナルの設定で）。

### 2. 絵コンテを書く（`references/storytelling.md` を読む）
軍の作戦命令の型 **SMEAC**（状況→任務→実行→支援→指揮）に当てはめると、事業説明がそのままブリーフィングになる。
6〜10 ショット、合計 45〜90 秒が目安。1 ショット = 1 メッセージ。

| 型 | ショット例 | 事業説明での中身 |
|---|---|---|
| 導入 | `title` | 作戦名（=プロジェクト名）、発行元、日付 |
| SITUATION 状況 | `map` / `intel` / `statement` / `photo` | 市場・課題・お客様の悩み、どこで起きているか |
| MISSION 任務 | `statement` | 一文で「誰に何を届けるか」 |
| INTEL 情報 | `grid` / `stats` | 根拠になるデータ、診断項目、数字 |
| EXECUTION 実行 | `flow` / `timeline` / `map`（routes） | サービスの流れ、スケジュール、動線 |
| ASSETS 戦力 | `dossier` / `map`（drone） | チーム・拠点・パートナー |
| OBJECTIVES 目標 | `objectives` | お客様がやること／達成条件 |
| 指揮・連絡 | `end` | 行動の呼びかけ（LINE登録・無料診断など）と連絡先 |

### 3. `story.js` を書く
`templates/story-template.js` を `briefings/<名前>/story.js`（リポジトリ直下）にコピーして書き換える。
ショットの全パラメータは `references/shots.md`。最低限のルール:
- `say`（字幕）は 1 セグメント 30 文字前後まで。長いときは配列で分ける。ショットの長さは省略すると字幕の量から自動で決まる（7.5 文字/秒）。
- 地図を使うなら `places` に地名と `[経度, 緯度]` を登録し、`world.geo: ['japan']` を入れる。
- 街の 3D（`world.city`）は**演出用の自動生成**。実在の街並みではないので `meta.credits` にそう書く（テンプレートに文例あり）。
  実在の街を見せたいときは `scripts/geojson_to_pack.py` で実データを取り込む（`references/open-data.md`）。
- 色は `meta.theme`: `amber`（標準・オレンジ）/ `cyan` / `red` / `green` / `honey`（食べ物・暮らし）。縦動画は `meta.size: '9:16'`。
- 写真が主役のとき（商品・人物・料理）は `photo` ショットと `meta.photo: 'color'`。地図がなくても `bgImg` でぼかした写真を背景にできる。
- Google Drive の素材は `download_file_content` で取れる（1 ファイル 10MB まで）。それより大きい動画は取れないので、写真と文字起こし（`read_file_content` で動画の文字起こしが読める）で組み立て、取れなかった素材をユーザーに伝える。人物写真などの素材は `briefings/<名前>/media/` に置く（`.gitignore` 済み）。

### 4. 下書きを見て直す（必ずやる）
```bash
S=.claude/skills/tactical-briefing/scripts/render.cjs
node $S briefings/<名前>/story.js --sheet            # 全ショットの一覧画像 → out/<名前>-sheet.png
node $S briefings/<名前>/story.js --still 12.5       # 気になる時刻を原寸で確認
```
出力された PNG を Read で開いて目で確認する。見るポイント: 文字のはみ出し・重なり、字幕と下のパネルの衝突、
地図の範囲（マーカーが画面外に出ていないか）、明るさ（暗すぎないか）、ショット順の流れ。直したら再度確認。

### 5. 書き出す
```bash
node $S briefings/<名前>/story.js                    # → briefings/<名前>/out/<名前>.mp4（効果音つき）
node $S briefings/<名前>/story.js --audio voice.m4a  # ナレーションやBGMを重ねる（効果音は自動で小さくなる）
node $S briefings/<名前>/story.js --size 9:16        # 縦動画（リール/TikTok）に切り替えて書き出す
node $S briefings/<名前>/story.js --bundle           # 1ファイルで再生できる HTML（スマホで見せる・共有用）
```
- 60 秒・1080p で数分かかる。急ぐときは `--scale 0.5`（半分の解像度の下書き）。`--from 20 --to 30` で一部だけ。
- 必要なもの: Node.js、Playwright の Chromium、ffmpeg。フォントは Google Fonts から読むので初回はネット接続が要る。
- `out/` は `.gitignore` 済み。完成した MP4 はユーザーにファイルで渡す（このリポジトリには入れない）。

### 6. 渡す
MP4 を送り、`--bundle` の HTML は必要ならアーティファクトとして公開してスマホで見られるようにする。
仮の値・自動生成した街・確認が必要な事実を、短く一覧にして伝える。

## デザインの芯（詳しくは `references/design-language.md`）
- ほぼ黒の背景 + 白い文字 + アクセント 1 色（標準はオレンジ #ff8a1f）。アクセントは「いちばん見てほしい 1 か所」にだけ使う。
- 英字のラベルは等幅・大文字・字間広め（`SITUATION`, `INTEL // CHECKPOINTS`）。日本語の見出しは太く短く。
- 情報は「出てくる → 読ませる → 次へ」。同時に動くのは 1〜2 要素まで。字幕は画面下中央、話者ラベル付き。
- 地図は上空（pitch 90）で全体 → 寄りながら傾ける（pitch 45〜60）とドローン視点になる。`view: 'drone'` で照準・高度計の HUD が付く。

## 守ること
- 実在のゲーム（Call of Duty など）のロゴ・UI・キャラクター・音を写さない。参考にするのは「ブリーフィング」というジャンルの作法だけ。
- 実在の人物・会社の発言や実績を作らない。お客様の声を使うなら、本人の許可がある実際の声だけ。
- 公開データを使ったら `meta.credits` に出典を書く（`references/open-data.md` に書き方）。
- 自動生成の街並み・地形は「演出用」と明記する。

## うまくいかないとき
| 症状 | 対処 |
|---|---|
| `Playwright not found` | `npm i -D playwright && npx playwright install chromium` |
| 文字が豆腐（□）や別フォント | ネット接続を確認（Google Fonts）。オフラインなら Noto Sans JP をOSに入れる |
| `unknown place "xxx"` | `places` に `xxx: [経度, 緯度]` を足す |
| 地図が真っ暗・何も映らない | `cam.at` と `dist` を確認。日本全体 ≈ 2.5e6、県 ≈ 3e5、街 ≈ 3e3（メートル） |
| 書き出しが遅い | `--scale 0.5` で下書き、`--workers 2` など CPU に合わせる |
| 共有 HTML で地図が出ない | `--bundle` は geo データも埋め込む。story の `world.geo` を確認 |

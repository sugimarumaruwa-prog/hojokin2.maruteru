# ショットとパラメータ一覧

## 目次
1. story の全体構造（meta / places / world / shots）
2. 全ショット共通のフィールド
3. カメラ（cam）
4. 地図オーバーレイ（markers / routes / arcs / rings / regions / highlight）
5. ショット別: title / map / grid / stats / flow / objectives / dossier / intel / timeline / statement / end
6. エンジンを拡張するとき

座標は `[経度, 緯度]`、地名（`places` のキー）、`{at:'地名', x:メートル東, y:メートル北}` のどれでも書ける。
サイズ・位置の数値は 1080p 基準（縦動画でも自動で拡縮）。時刻 `t` はショット内の秒。

## 1. story の全体構造
```js
window.STORY = {
  meta: {
    title, org, op, code, classification, speaker,   // 表示テキスト
    size: '16:9' | '9:16' | '1:1' | '4:5' | [w,h],
    fps: 30, theme: 'amber'|'cyan'|'red'|'green'|'honey', colors: { accent: '#ff8a1f', ... },
    photo: 'duo'|'color'|'mono',   // 写真の見せ方の既定（duo=白黒+アクセント色 / color=カラーのまま / mono=白黒）
    credits: '出典・注記（画面下に常時表示）',
    readCps: 7.5,   // 字幕から尺を自動計算するときの読む速さ
    typeCps: 22,    // 字幕のタイプ速度
  },
  places: { 名前: [lon, lat], ... },
  world: {
    origin: [lon, lat],              // 3D空間の原点（主役の場所の近く）
    geo: ['japan', './town.js'],     // 'japan' 同梱 / './x.js' story と同じフォルダの geo パック
    city: { at, size: 2800, block: 120, rot: 12, seed: 7, river: true, coast: null|角度, density: 1, height: 1 },  // 演出用の街
    terrain: { at, size: 9000, res: 70, seed: 3, levels: [...] },   // 演出用の等高線
    features: [{ type: 'line'|'poly', coords: [[lon,lat],...], style: 'road'|'rail'|'river'|'coast'|'zone', name }],
  },
  shots: [ ... ],
};
```
`city` の `coast`: 海がある方向の角度（0=東, 90=北, 180=西, 270=南）。海沿いの街・港になる。

## 2. 全ショット共通
| フィールド | 内容 |
|---|---|
| `type` | ショットの種類（下の一覧） |
| `dur` | 秒。省略 or `'auto'` で字幕の長さから自動（最小値はショットごと） |
| `say` | 字幕。文字列 / 配列 / `[{text, who, at, dur}]` |
| `speaker` | 字幕の話者ラベル（meta.speaker を上書き） |
| `section`, `label`, `title`, `titleEn`, `big`, `bigSuffix` | 左上の見出し（`[01] SITUATION` / 大見出し / オレンジの大きな数字） |
| `stats` | 見出し右の数値ボックス `[{k:'DATASETS', v:'09', accent:true}]` |
| `header: false` | 見出しを出さない |
| `chrome: false` | 上下の枠（作戦名・タイムコード・進捗バー）を出さない |
| `in` | 入りの遷移 `'glitch'`(既定) / `'flash'` / `'static'` / `'cut'` / `'fade'` |
| `cam`, `view`, `bgAlpha`, `grid:false` | 背景の地図。`view: 'map'|'drone'|'ir'` |
| `bgImg`, `bgImgAlpha`, `bgBlur`, `bgFocus` | 背景にぼかした写真（地図を使わない商品・人物の動画向け）。`bgFocus: [x, y]` は 0〜1 |
| `look` | このショットの写真の見せ方（`'color'` / `'mono'` / `'duo'`）。カードや写真ごとにも書ける |

## 3. カメラ（cam）
```js
cam: { at: 'hq', dist: 3000, hdg: 0, pitch: 90, fov: 38 }          // 固定
cam: { at: 'hq', dist: 3000, pitch: 55, orbit: 4, push: 0.7 }       // 毎秒4°回る / 終わりに距離0.7倍
cam: { from: {...}, to: {...}, ease: 'inOut' }                      // A→B（距離は対数で補間＝宇宙から寄る感じ）
cam: [{ t: 0, ... }, { t: 3, ... }, { t: 6, ... }]                  // キーフレーム（省略した項目は前を引き継ぐ）
```
- `dist`（m）の目安: 日本全体 2.5e6 / 地方 8e5 / 府県 3e5 / 市 3e4 / 街 3e3 / 建物 8e2。
- `pitch`: 90 = 真上、60 = 斜め上、45 = ドローン、20 以下 = 地平線が見える。
- `hdg`: 0 = 北が上。90 で東を向く。
- ease: `linear` `in` `out` `inOut` `sine` `expoOut` `expoInOut` `backOut`。
- 表示の切り替わり（自動）: 都道府県境は 6e6 以下で出て 2e4 で消える。街の道路は 5e4、建物は 1.6e4 から出る。

## 4. 地図オーバーレイ
```js
markers: [{ at, kind: 'hq'|'target'|'unit'|'alert'|'ship'|'point', label, sub, t, color, dx, dy, side: 1|-1, z: 高さm, size }]
routes:  [{ path: [p, p, ...], t, dur: 2, color, label, ghost: true, dash: false, width: 3 }]   // 線が伸びていく
arcs:    [{ from, to, t, dur: 1.4, h: 0.25, color, label }]                                      // 弧で結ぶ（全国の拠点間など）
rings:   [{ at, r: メートル, t, grow: 1.2, label, sweep: true, fill: 0.06, dash: false, color }]  // 範囲・レーダー
regions: [{ name: 'Osaka' | '大阪府' | '大阪', t, label, color }]                                 // 都道府県 or features の name
highlight: ['hq', [lon,lat], 12]                                                                  // 近くのビルを光らせる（idでも可）
```
`label` は自動で左右を選ぶ（画面右寄りなら左に出す）。`dx/dy` で引き出し線の向きを調整。

## 5. ショット別

### title — 冒頭
`kicker`, `title`（英字推奨・`titleSize`）, `sub`（日本語）, `meta: [['DATE','…'], ...]`（最大4つ）, `cam`（背景）。最小 5s。

### map — 地図が主役
共通の地図オーバーレイ + `panel: { title, items: ['…'|{text,t,color}], at: 'left'|'right', t, stagger, w, size }`。
`view: 'drone'` で照準・方位テープ・高度計・REC、`view: 'ir'` で白黒の赤外線風。`readouts: false` で座標表示を消す。最小 5s。

### grid — 索引カード（参考画像の「使った公開データ 9 つ」）
`cards: [{ idx, kicker:'DATA', meta:'右上の小さい文字', title, titleSize, sub: '…'|['…'], tags: [{t, o:true(枠線)} | '文字'], raw: '等幅のデータ行', value, unit, hl, thumb, cam, markers, regions, rings, routes, highlight, img }]`
`cols`（横の枚数。縦動画では `colsPortrait`）、`t`（最初のカードが出る秒）、`stagger`。
`thumb`: `'map'`（`cam` 必須・地図のミニ画面）/ `'bars'` / `'heat'` / `'wave'` / `'scatter'` / `'rings'` / `'text'`。`img` で写真（白黒+アクセント色）。最小 6s。

### stats — 大きな数字
`items: [{ k, v (数値なら数え上がる), prefix, unit, decimals, note, bar: 0..1, hl, size, countDur }]`。最小 5s。

### flow — 手順
`steps: [{ n, k: 'STEP 01', t: '見出し', d: '説明', size }]`。順番に点灯して線がつながる。`t`, `stagger`。最小 6s。

### objectives — チェックリスト
`items: [{ t, sub, tag: 'PRIMARY'|'SECONDARY'|…, status, done: 秒|true }]`。`done` の秒でチェックが付き COMPLETE になる。最小 6s。

### photo — 写真を照準つきで見せる（人物・商品・現場）
```js
{ type: 'photo', layout: 'center'|'right'|'left', panel: {...},   // right/left は panel（箇条書き）と並べる
  photos: [{ img, look: 'color'|'mono', tag: 'BEFORE', tagColor, id, fx, fy, zoom: [1, 1.07], t,
    target:   { x, y, w, h, label, sub, t, color, k: 'TARGET LOCKED', labelSide: 'r' },   // 照準が寄ってロックする
    callouts: [{ x, y, text, k: 'Q.01', sub, side: 'l'|'r', ly, t, color }],           // 点→引き出し線→ラベル
    stamp: 'MISSION COMPLETE', stampColor, stampAt, stampSize }] }
```
- `x, y, w, h, ly` は写真の中の位置（0〜1、左上が 0,0）。ゆっくり寄っても位置はずれない。
- 写真は上から走査線で現れ、ゆっくり寄る（`zoom`）。2 枚並べると before → after になる（BEFORE は `look: 'mono'`）。
- 横に余白がないとき（縦動画など）、callouts のラベルは自動で写真の内側に入る。
- 写真は縦長でもよい。素材が大きいときは長辺 1600px 程度に縮めてから使う（書き出しが速くなる）。最小 5s。

### dossier — 人物・拠点ファイル
`cards: [{ name, nameSize, role, img, id, fields: [['項目','値'], ...], status: 'ACTIVE', statusColor, hl }]`（1〜3枚）。最小 6s。

### intel — 傍受記録・現場の声
`source`, `lines: [{ who, text, at, gap, color }]`, `cps`（タイプ速度）, `size`。右に声紋の波形。最小 6s。

### timeline — フェーズ
`phases: [{ k: 'PHASE 1', when: '1月', t: '見出し', d: '説明' }]`。再生ヘッドが左から右へ進む。最小 6s。

### statement — 一文で言い切る
`kicker`, `text`（大きな文字・改行可）, `sub`, `hl: 行番号`（その行をアクセント色に）, `size`。最小 4s。

### end — 締め・行動の呼びかけ
`kicker`, `title`, `titleSize`, `sub`, `cta`（ボタン風の枠）, `contact`。最小 5s。

## 6. エンジンを拡張するとき
- 新しいショットは `engine/shots.js` に `SH.<name> = { min, draw(ctx, S, env), cues(S) }` を足す。
  `env.tl` がショット内の時刻。アニメーションは必ず `prog(tl, 開始, 長さ, ease)` で時刻から計算する
  （`Math.random()` や `Date.now()` を使うと書き出しで毎回変わる。乱数は `BR.h2(x, y, seed)`）。
- 共通部品: `txt`（decode/type/glow 付きの文字）, `para`（折り返し）, `panel`, `tag`, `brackets`, `dataThumb`, `header`, `content(S)`（本文エリア）。
- `cues(S)` は効果音のタイミング `[{t, k:'blip'|'tick'|'ok'|'stamp'|'type'}]`。

# 公開データと出典

## 同梱データ
| ファイル | 中身 | ライセンス | 出典の書き方 |
|---|---|---|---|
| `assets/geo/japan.js` | 日本と周辺の陸地の輪郭、47 都道府県の境界（1:10m を簡略化） | Natural Earth（パブリックドメイン） | `地図: Natural Earth` |

作り直すとき: Natural Earth の `ne_10m_land.geojson` と `ne_10m_admin_1_states_provinces.geojson`
（GitHub: nvkelso/natural-earth-vector の geojson フォルダ）を取って
`python3 scripts/build_geo_japan.py <geojsonのフォルダ> assets/geo/japan.js`（shapely が必要）。

## 実在の街・港を出す（geojson_to_pack.py）
1. GeoJSON を用意する（下の表）。範囲は 2〜3km 四方まで（建物が多すぎると重い）。
2. `python3 .claude/skills/tactical-briefing/scripts/geojson_to_pack.py 入力.geojson --name umeda --out briefings/<名前>/umeda.js --source "© OpenStreetMap contributors"`
   （ファイル名と `--name` を同じにする）
3. story に `world: { geo: ['japan', './umeda.js'] }`。`world.city` は外す（演出用の街と重なるため）。
4. `meta.credits` に出典を書く。

OpenStreetMap を取る例（overpass-turbo.eu で実行 → Export → GeoJSON）:
```
[out:json][timeout:60];
(
  way["building"](34.695,135.490,34.710,135.505);
  way["highway"](34.695,135.490,34.710,135.505);
  way["railway"](34.695,135.490,34.710,135.505);
  way["waterway"](34.695,135.490,34.710,135.505);
  way["natural"="water"](34.695,135.490,34.710,135.505);
);
out geom;
```
（Overpass API の JSON をそのまま渡しても読める）

## 参考動画で使われていたデータ（画面の表記より）
ユーザーが共有した参考画面「LUNCH MISSION で使った公開データ 9 つ」に出ていたもの。
**使う前に必ず各提供元の利用規約を確認する**（下の規約名は画面の表記の書き写しで、最新とは限らない）。

| # | データ | 提供元 | 画面の表記 | 使いどころ |
|---|---|---|---|---|
| 01 | PLATEAU 3D都市モデル | 国土交通省 | 公共データ利用規約 1.0・出典と加工を書く | 実在の建物の高さ（`measuredHeight`）→ 3D のビル |
| 02 | 標高タイル（DEM10B） | 国土地理院 | 出典を書く（申請なし） | 地形・等高線 |
| 03 | 国勢調査 250m メッシュ | 総務省統計局（e-Stat） | 政府標準利用規約 2.0・出典と加工を書く | 人口の分布（heat カード） |
| 04 | 駅別乗降客数 | 国土数値情報 | CC BY 4.0・出典を書く | 駅の大きさ・人の流れ |
| 05 | 鉄道 | 国土数値情報 | 出典を書く | 路線（rail） |
| 06 | OpenStreetMap | OpenStreetMap の投稿者 | ODbL・© OpenStreetMap contributors | 道路・建物・水域・施設 |
| 07 | 都営地下鉄の列車時刻表 | 東京都交通局・公共交通オープンデータ協議会 | CC BY 4.0・出典と加工を書く | 時刻・本数（timeline / stats） |
| 08 | 新宿駅周辺の施設情報 | 東京都 | CC BY 4.0・出典と加工を書く | 施設の位置（markers） |
| 09 | 駅の中の通路（GTFS Pathway） | 東京都交通局・公共交通オープンデータ協議会 | CC BY 4.0・出典と加工を書く | 構内の動線（routes） |

この「索引カード」の画面そのものは `grid` ショットで作れる（templates の INTEL 例）。

## 出典の書き方（meta.credits）
- 形: `出典: 提供元「データ名」（ライセンス）を加工して作成`。複数は ` ／ ` でつなぐ。
- 例: `地図: Natural Earth ／ 建物: 国土交通省 PLATEAU を加工 ／ 道路: © OpenStreetMap contributors (ODbL)`
- 自動生成の街を使ったら必ず: `市街地の3D表示は演出用に自動生成したもので、実在の街並みではありません。`
- 動画の説明欄（YouTube 等）にも同じ出典を書くとよい。

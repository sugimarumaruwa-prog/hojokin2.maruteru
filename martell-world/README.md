# マールテルワールド

ブラウザで動く3Dオープンワールド。`web/` をそのまま静的サーバーに置けば動きます（ビルド不要）。

- 手元で開く: `cd web && python3 -m http.server 8000` → http://localhost:8000
- 画面の検品: `NODE_PATH=$(npm root -g) node tools/shots.cjs <出力の接頭辞> <場面.js> [幅x高さ] [touch]`
- 3Dデータを書き出し直したら、必ず `python3 tools/pack_bin.py web/assets` を実行する（`.bin` を `.txt` に変える）

- 画面の言葉を変えたら、`python3 tools/pop_font.py <japanese.woff2> <latin.woff2>` で見出しの文字を作り直す（fontTools が必要。字は @fontsource/mochiy-pop-one）
- 読み込み画面の絵は `tools/load_art.py`、ヨガやサウナの姿勢は `tools/yoga.py` で作る

設計は `docs/spec.md`、事例調べは `docs/cases.md`、作業ルールは `CLAUDE.md`、権利表記は `NOTICE.md`。

## まだのこと

- iPhone / iPad の実機では未確認（パソコン内の仮想ブラウザでのみ確認）
- 御宿キャメルのラクダは未配置

# マールテルワールド

ブラウザで動く3Dオープンワールド。`web/` をそのまま静的サーバーに置けば動きます（ビルド不要）。

- 手元で開く: `cd web && python3 -m http.server 8000` → http://localhost:8000
- 画面の検品: `NODE_PATH=$(npm root -g) node tools/shots.cjs <出力の接頭辞> <場面.js> [幅x高さ] [touch]`
- 3Dデータを書き出し直したら、必ず `python3 tools/pack_bin.py web/assets` を実行する（`.bin` を `.txt` に変える）

設計は `docs/spec.md`、作業ルールは `CLAUDE.md`、権利表記は `NOTICE.md`。

## まだのこと
- 街の光は下書きの焼き込み。仕上げの焼き込みに差しかえる
- iPhone / iPad の実機では未確認（パソコン内の仮想ブラウザでのみ確認）
- 御宿キャメルの夜のゴルフ場が暗い。ラクダは未配置

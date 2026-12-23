# マールテルワールドの作り方（AIへの指示書）
- 作る前に docs/spec.md を直す。設計書が正。足りなければ作業を止めて報告する
- Blender は端末に入れない。`pip install bpy` で画面なしのBlenderを使う（tools/build_world.py）
- 順番: 設計書 → 質感 (tools/textures.html) → 形と配置 (build_world.py) → 光の焼き込み → ゲーム (web/) → 検品
- 街のデータを書き換える担当は同時に1つだけ
- 検品: `python3 tools/check_world.py` が全部OK、そのあと `node tools/shots.cjs` の画像を目で見る（原則4枚、上限8枚）
- 同じ失敗を2回したら、この書類か検品スクリプトを直す
- 実在企業の商標、出典のない数字、作り話の実績を入れない

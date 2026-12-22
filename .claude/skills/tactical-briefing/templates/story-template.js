/* =====================================================================
 * story.js テンプレート — tactical-briefing
 * コピー先: briefings/<名前>/story.js   書き出し: node .claude/skills/tactical-briefing/scripts/render.cjs briefings/<名前>/story.js
 * 全ショットの種類を 1 つずつ入れてある。使わないショットは消す。【仮】は必ず本物に差し替える。
 * 位置は [経度, 緯度]（Googleマップの「緯度, 経度」と順番が逆なので注意）。
 * ===================================================================== */
window.STORY = {
  meta: {
    title: '【仮】〇〇 事業ブリーフィング',   // タブ名・共有HTMLのタイトル
    org: 'COMPANY NAME',                    // 左上の発行元（英字推奨）
    op: 'OPERATION NAME',                   // 作戦名 = プロジェクト名（英字推奨）
    code: 'OPS',                            // 右下の短いコード
    classification: 'CLIENT BRIEFING',      // 右上の区分表示
    speaker: 'BRIEFER',                     // 字幕の話者ラベル（ショットごとに speaker で上書き可）
    size: '16:9',                           // '16:9' | '9:16'（縦動画）| '1:1' | '4:5'
    fps: 30,
    theme: 'amber',                         // 'amber' | 'cyan' | 'red' | 'green'   colors:{accent:'#..'} で個別上書き
    // 出典・注記（使ったデータは必ず書く）
    credits: '地図: Natural Earth（パブリックドメイン）／ 市街地の3D表示は演出用に自動生成したもので、実在の街並みではありません。',
  },

  // 地名 → [経度, 緯度]。cam.at / markers.at / routes.path などで名前で呼べる
  places: {
    hq: [135.5023, 34.6937],      // 【仮】本社（大阪駅付近）
    tokyo: [139.7671, 35.6812],
    japan: [136.4, 36.6],         // 日本全体を映すときの中心
  },

  world: {
    origin: [135.5023, 34.6937],  // 3D空間の原点（だいたい主役の場所）
    geo: ['japan'],               // 日本の海岸線と都道府県。実データは './mytown.js'（scripts/geojson_to_pack.py で作成）
    city: { at: 'hq', size: 2800, seed: 7 },      // 演出用の自動生成の街（seed を変えると別の街）。coast: 200 で海沿い（角度）
    terrain: { at: 'hq', size: 9000, seed: 3 },   // 等高線（演出用）
  },

  shots: [
    // ---- 導入: タイトル --------------------------------------------------
    {
      type: 'title',
      kicker: 'COMPANY  //  BRIEFING 001',
      title: 'OPERATION NAME',
      sub: '【仮】一行で、何の説明か',
      meta: [['DATE', '2026.01.01'], ['ISSUED BY', '【仮】会社名'], ['TARGET', '【仮】対象'], ['STATUS', 'OPEN']],
      cam: { at: 'japan', dist: 2.6e6, hdg: -10, pitch: 58, orbit: 1.5 },   // 背景の地図（orbit: 毎秒の回転角）
      say: '【仮】これより、〇〇の作戦を説明する。',
    },

    // ---- SITUATION: 地図で状況を見せる ---------------------------------------
    {
      type: 'map',
      section: '01', label: 'SITUATION', title: '状況',
      cam: { from: { at: 'japan', dist: 2.7e6, pitch: 90 }, to: { at: 'hq', dist: 3.0e5, pitch: 62, hdg: 14 }, ease: 'inOut' },
      regions: [{ name: 'Osaka', t: 4, label: '大阪府' }],                         // 都道府県を光らせる（英語名 or 日本語名）
      markers: [{ at: 'hq', kind: 'hq', label: '【仮】本社', sub: 'HQ // OSAKA', t: 5 }],   // kind: hq|target|unit|alert|ship|point
      arcs: [{ from: 'hq', to: 'tokyo', t: 6, label: 'LINK' }],                    // 拠点同士を弧で結ぶ
      panel: { title: 'SITREP', t: 1.2, items: ['【仮】市場で起きていること', '【仮】お客様の困りごと', '【仮】放っておくとどうなるか'] },
      say: '【仮】いま、〇〇で△△が起きている。',
      dur: 9,
    },

    // ---- MISSION: 一文で言い切る --------------------------------------------
    {
      type: 'statement',
      label: 'MISSION', section: '02',
      kicker: 'MISSION',
      text: '【仮】〇〇な人に、△△を届ける。',
      sub: '【仮】補足を一行',
      cam: { at: 'hq', dist: 6000, pitch: 90, orbit: 1 },
      say: '【仮】任務は一つ。〇〇に△△を届けることだ。',
    },

    // ---- INTEL: データ索引カード（参考動画の「使った公開データ9つ」型） -----------
    {
      type: 'grid',
      section: '03', label: 'INTEL // DATA', title: '使ったデータ', big: '4', bigSuffix: 'つ',
      stats: [{ k: 'DATASETS', v: '04' }, { k: 'COST', v: '¥0', accent: true }, { k: 'CONDITION', v: '出典を書く' }],
      cols: 4,
      cards: [
        // thumb: 'map'（cam が必要）| 'bars' | 'heat' | 'wave' | 'scatter' | 'rings' | 'text'   img: './photo.jpg' で写真
        { title: '【仮】データ名', sub: ['提供元', '内容'], tags: [{ t: 'CC BY 4.0', o: true }, '出典を書く'], raw: '{"key": 123, ...}', cam: { at: 'hq', dist: 4000, pitch: 55, hdg: 30 } },
        { title: '【仮】データ名', sub: ['提供元'], tags: [{ t: 'ODbL', o: true }], raw: 'lat,lon,value', thumb: 'scatter' },
        { title: '【仮】データ名', sub: ['提供元'], raw: '…', thumb: 'bars', hl: true },
        { title: '【仮】結果', kicker: 'RESULT', value: '12', unit: '件', thumb: 'heat' },
      ],
      say: ['【仮】使ったデータは4つ。', 'どれも無料。使うときは出典を書く。'],
    },

    // ---- INTEL: 大きな数字 ---------------------------------------------------
    {
      type: 'stats',
      section: '04', label: 'ASSESSMENT', title: '【仮】数字で見る',
      items: [
        { k: '【仮】指標A', v: 120, unit: '件', note: '【仮】補足' },          // 数値は0から数え上がる。decimals:1 で小数
        { k: '【仮】指標B', v: 3.5, decimals: 1, unit: '倍', bar: 0.7 },
        { k: '【仮】指標C', v: 0, prefix: '¥', note: '【仮】無料' },
      ],
      say: '【仮】数字で見ると、こうなる。',
    },

    // ---- EXECUTION: 流れ ----------------------------------------------------
    {
      type: 'flow',
      section: '05', label: 'EXECUTION', title: '進め方',
      steps: [
        { k: 'STEP 01', t: '【仮】申込', d: '【仮】説明' },
        { k: 'STEP 02', t: '【仮】診断', d: '【仮】説明' },
        { k: 'STEP 03', t: '【仮】実行', d: '【仮】説明' },
        { k: 'STEP 04', t: '【仮】完了', d: '【仮】説明' },
      ],
      cam: { at: 'hq', dist: 9000, pitch: 90, orbit: 0.6 },
      say: '【仮】流れは4段階。',
    },

    // ---- EXECUTION: スケジュール ---------------------------------------------
    {
      type: 'timeline',
      section: '06', label: 'TIMELINE', title: 'スケジュール',
      phases: [
        { k: 'PHASE 1', when: '1月', t: '【仮】準備', d: '【仮】説明' },
        { k: 'PHASE 2', when: '2〜3月', t: '【仮】実行', d: '【仮】説明' },
        { k: 'PHASE 3', when: '4月', t: '【仮】検証', d: '【仮】説明' },
      ],
      say: '【仮】3つのフェーズで進める。',
    },

    // ---- INTEL: 現場の声（ターミナル風） ----------------------------------------
    {
      type: 'intel',
      section: '07', label: 'INTERCEPT', title: '現場の声',
      source: 'FIELD REPORT  //  INTERVIEW 03',
      lines: [
        { who: 'CLIENT A', text: '【仮】実際にいただいた声だけを使う（許可を取る）。' },
        { who: 'CLIENT B', text: '【仮】作った声は使わない。' },
      ],
      say: '【仮】現場からは、こんな声が届いている。',
    },

    // ---- ASSETS: チーム・パートナー ------------------------------------------
    {
      type: 'dossier',
      section: '08', label: 'PERSONNEL', title: 'チーム',
      cards: [
        { name: '【仮】氏名', role: '【仮】役割', img: null, fields: [['所属', '【仮】'], ['拠点', 'OSAKA'], ['担当', '【仮】']], status: 'ACTIVE' },
        { name: '【仮】氏名', role: '【仮】役割', fields: [['所属', '【仮】'], ['担当', '【仮】']], status: 'STANDBY', statusColor: '#62d2f2' },
      ],
      say: '【仮】このチームで動く。',
    },

    // ---- 写真を照準つきで見せる（商品・人物・現場。before → after にも） ------------
    // 写真は story と同じフォルダの media/ に置く（.gitignore 済み）。x, y は写真の中の位置 0〜1。
    {
      type: 'photo',
      section: '09', label: 'TARGET', title: '【仮】主役の写真', layout: 'right',
      photos: [{
        img: 'media/【仮】product.jpg', look: 'color', tag: 'TARGET',
        target: { x: 0.4, y: 0.3, w: 0.25, h: 0.25, label: '【仮】商品名', sub: '【仮】ひとこと', t: 1.4 },
        callouts: [{ x: 0.7, y: 0.6, side: 'r', k: 'POINT 01', text: '【仮】見てほしい所' }],
      }],
      panel: { title: 'BRIEF', items: ['【仮】特徴 1', '【仮】特徴 2'] },
      say: '【仮】これが今回の主役。',
    },

    // ---- ASSETS: ドローン視点で拠点を見せる -------------------------------------
    {
      type: 'map', view: 'drone',            // 'ir' で白黒の赤外線風
      section: '09', label: 'HQ // OSAKA', title: '作戦拠点',
      cam: { from: { at: 'hq', dist: 4200, pitch: 58, hdg: 10 }, to: { at: 'hq', dist: 2100, pitch: 46, hdg: 48 } },
      markers: [{ at: 'hq', kind: 'target', label: '【仮】本社', sub: 'HQ // OSAKA', t: 1.2 }],
      rings: [{ at: 'hq', r: 650, t: 0.6, label: 'AO  650M', sweep: true }],
      routes: [{ path: ['hq', { at: 'hq', x: 900, y: 500 }], t: 2, dur: 2, label: 'ROUTE A' }],   // {at, x, y}: 地点からのずれ（メートル）
      highlight: ['hq'],                      // いちばん近いビルを光らせる
      say: '【仮】拠点はここだ。',
      dur: 7,
    },

    // ---- OBJECTIVES: やること ------------------------------------------------
    {
      type: 'objectives',
      section: '10', label: 'OBJECTIVES', title: 'やること',
      items: [
        { t: '【仮】目標1', tag: 'PRIMARY', done: 2.5 },   // done: その秒でチェックが付く
        { t: '【仮】目標2', tag: 'PRIMARY', done: 3.7 },
        { t: '【仮】目標3', tag: 'SECONDARY', sub: '【仮】補足' },
      ],
      cam: { at: 'hq', dist: 3200, pitch: 52, hdg: 200, orbit: 3 },
      say: '【仮】やることは3つ。',
    },

    // ---- 指揮・連絡: 行動の呼びかけ ---------------------------------------------
    {
      type: 'end',
      kicker: 'END OF BRIEFING',
      title: 'MISSION START',
      sub: '【仮】まずは〇〇から。',
      cta: '【仮】LINEで「診断」と送る',
      contact: '【仮】会社名　サービス名',
      cam: { at: 'japan', dist: 2.4e6, pitch: 70, hdg: 8, orbit: -1 },
      say: '【仮】作戦開始だ。',
      dur: 6,
    },
  ],
};

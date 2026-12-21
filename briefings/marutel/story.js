/* マールテル合同会社 — 観光庁補助金 無料診断のブリーフィング（デモ）
 * 内容は kankocho-v2（観光庁補助金 採択可能性診断LP）の設問・判定ロジックから作成。
 * Render:  node .claude/skills/tactical-briefing/scripts/render.cjs briefings/marutel/story.js
 */
window.STORY = {
  meta: {
    title: '観光庁補助金 採択準備ブリーフィング',
    org: 'MARUTEL LLC',
    op: 'OPERATION KANKO',
    code: 'MRT',
    classification: 'CLIENT BRIEFING',
    speaker: 'MARUTEL',
    size: '16:9',
    fps: 30,
    theme: 'amber',
    credits: '地図: Natural Earth（パブリックドメイン）／ 市街地の3D表示は演出用に自動生成したもので、実在の街並みではありません。',
  },

  places: {
    osaka: [135.5023, 34.6937],
    japan: [136.4, 36.6],
    kansai: [135.55, 34.75],
  },

  world: {
    origin: [135.5023, 34.6937],
    geo: ['japan'],
    city: { at: 'osaka', size: 2800, seed: 11, block: 115 },
    terrain: { at: 'osaka', size: 9000, seed: 4 },
  },

  shots: [
    {
      type: 'title',
      kicker: 'MARUTEL  //  BRIEFING 001',
      title: 'OPERATION KANKO',
      sub: '観光庁補助金　採択準備ブリーフィング',
      meta: [['DATE', '2026.12.21'], ['ISSUED BY', 'マールテル合同会社'], ['TARGET', '観光庁補助金'], ['STATUS', 'OPEN']],
      cam: { at: 'japan', dist: 2.6e6, hdg: -10, pitch: 58, orbit: 1.5 },
      say: 'これより、観光庁補助金の採択に向けた作戦を説明する。',
    },
    {
      type: 'map',
      section: '01', label: 'SITUATION', title: '状況',
      cam: { from: { at: 'japan', dist: 2.7e6, pitch: 90, hdg: 0 }, to: { at: 'kansai', dist: 3.2e5, pitch: 62, hdg: 14 }, ease: 'inOut' },
      regions: [{ name: 'Osaka', t: 4.2, label: '大阪府' }],
      markers: [{ at: 'osaka', kind: 'hq', label: 'マールテル合同会社', sub: 'HQ // OSAKA', t: 5.0 }],
      panel: {
        title: 'SITREP', t: 1.2,
        items: ['採択の可能性は、事前の準備で大きく変わる', '見られるのは「事業」「地域」「計画」「資金」', '公募が始まる前に、申請書の骨子を固めておく'],
      },
      say: '観光庁の補助金。採択の可能性は、事前の準備で大きく変わる。',
      dur: 9,
    },
    {
      type: 'grid',
      section: '02', label: 'INTEL // CHECKPOINTS', title: '診断で見る', big: '7', bigSuffix: 'つの項目',
      stats: [{ k: 'QUESTIONS', v: '07' }, { k: 'TIME', v: '2 MIN' }, { k: 'COST', v: '¥0', accent: true }],
      cols: 4,
      cards: [
        { title: '事業規模', sub: '観光関連の年間売上', kicker: 'CHECK', tags: [{ t: 'A〜D 4択', o: true }], raw: 'A:5,000万円以上  B:1,000万〜5,000万円  C:300万〜1,000万円  D:300万円未満', thumb: 'bars' },
        { title: 'インバウンド対応', sub: '外国人旅行者への対応状況', kicker: 'CHECK', tags: [{ t: 'A〜D 4択', o: true }], raw: 'A:多言語対応  B:英語のみ  C:翻訳ツールで対応  D:ほぼ未対応', thumb: 'scatter' },
        { title: '地域連携', sub: '自治体・DMO・観光協会', kicker: 'CHECK', tags: [{ t: 'A〜D 4択', o: true }], raw: 'A:共同事業あり  B:過去に実績  C:連絡のみ  D:繋がりなし',
          cam: { at: 'kansai', dist: 2.4e5, pitch: 70, hdg: 10 }, regions: [{ name: 'Osaka' }], rings: [{ at: 'osaka', r: 40000 }] },
        { title: 'DX・デジタル化', sub: '予約・キャッシュレス・SNS', kicker: 'CHECK', tags: [{ t: 'A〜D 4択', o: true }], raw: 'A:活用中  B:一部導入  C:検討中  D:未着手', thumb: 'wave' },
        { title: '事業計画', sub: '申請に向けた計画の整備', kicker: 'CHECK', tags: [{ t: 'A〜D 4択', o: true }], raw: 'A:KPI付き3ヵ年計画  B:概要レベル  C:アイデアのみ  D:未検討', thumb: 'text' },
        { title: '自治体同意', sub: '市区町村の同意書の見込み', kicker: 'CHECK', hl: true, tags: [{ t: '最重要', o: true }], raw: 'A:取得見込み十分  B:前向きな反応  C:これから打診  D:見通しなし',
          cam: { at: 'osaka', dist: 5200, pitch: 55, hdg: 30 }, highlight: ['osaka'] },
        { title: '資金調達', sub: '自己負担分の用意', kicker: 'CHECK', tags: [{ t: 'A〜D 4択', o: true }], raw: 'A:問題なし  B:調達の見通しあり  C:一部不足  D:目処なし', thumb: 'rings' },
        { title: '4段階で判定', sub: '合計スコア 7〜28点', kicker: 'RESULT', value: 'S/A/B/C', thumb: 'heat', raw: 'S:23点以上  A:17〜22  B:11〜16  C:10以下' },
      ],
      say: ['診断で見るのは7つ。', '事業規模、インバウンド、地域連携、デジタル化、計画、自治体の同意、そして資金。'],
      dur: 10,
    },
    {
      type: 'stats',
      section: '03', label: 'ASSESSMENT', title: '無料診断のスペック',
      items: [
        { k: '質問数', v: 7, unit: '問', note: '観光庁補助金の準備状況を7つの面から確認' },
        { k: '所要時間', v: 2, unit: '分', note: 'スマホで、その場で回答できる' },
        { k: '費用', v: 0, prefix: '¥', note: '診断は無料' },
        { k: '判定', v: 4, unit: '段階', note: 'Tier S・A・B・C で可能性を判定' },
      ],
      say: '質問は7つ、所要時間は2分。費用はかからない。結果は4段階で判定する。',
    },
    {
      type: 'flow',
      section: '04', label: 'EXECUTION', title: '進め方',
      steps: [
        { k: 'STEP 01', t: '無料診断', d: '7つの質問に答える（約2分）' },
        { k: 'STEP 02', t: '4段階で判定', d: '合計スコアから Tier S〜C を判定' },
        { k: 'STEP 03', t: '弱点を特定', d: '足りない項目と、その対策を明確にする' },
        { k: 'STEP 04', t: '申請準備へ', d: '計画づくりと自治体との協議を前に進める' },
      ],
      cam: { at: 'osaka', dist: 9000, pitch: 90, hdg: 0, orbit: 0.6 },
      say: '診断、判定、弱点の特定。そこから、申請の準備を最短でスタートする。',
    },
    {
      type: 'objectives',
      section: '05', label: 'OBJECTIVES', title: '採択までにやること',
      items: [
        { t: '自治体の同意書を、最優先で取りにいく', tag: 'PRIMARY', done: 3.2 },
        { t: 'KPIを数字で書き、計画に説得力を持たせる', tag: 'PRIMARY', done: 4.4 },
        { t: '公募が始まる前に、申請書の骨子を完成させる', tag: 'PRIMARY', done: 5.6 },
        { t: '必要に応じて、行政書士など専門家と連携する', tag: 'SECONDARY' },
      ],
      cam: { at: 'osaka', dist: 3200, pitch: 52, hdg: 200, orbit: 3 },
      say: '自治体の同意、数字で書いた計画、公募前の骨子づくり。やることは明確だ。',
      dur: 8,
    },
    {
      type: 'map', view: 'drone',
      section: '06', label: 'HQ // OSAKA', title: '作戦拠点',
      cam: { from: { at: 'osaka', dist: 4200, pitch: 58, hdg: 10 }, to: { at: 'osaka', dist: 2100, pitch: 46, hdg: 48 }, ease: 'inOut' },
      markers: [{ at: 'osaka', kind: 'target', label: 'マールテル合同会社', sub: 'HQ // OSAKA', t: 1.2 }],
      rings: [{ at: 'osaka', r: 650, t: 0.6, label: 'AO  650M', sweep: true }],
      highlight: ['osaka'],
      say: '拠点は大阪。補助金の準備を、診断から一緒に進める。',
      dur: 7,
    },
    {
      type: 'end',
      kicker: 'END OF BRIEFING',
      title: 'MISSION START',
      sub: 'まずは無料診断から。7つの質問、2分で。',
      cta: '無料診断をはじめる',
      contact: 'マールテル合同会社　補助金コンサルティング',
      cam: { at: 'japan', dist: 2.4e6, pitch: 70, hdg: 8, orbit: -1 },
      say: 'まずは無料診断から。作戦開始だ。',
      dur: 6,
    },
  ],
};

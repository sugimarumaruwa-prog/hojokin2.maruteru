// まゆパン「蜂蜜塩パン」PR ブリーフィング
// 事実の出典: Drive「⭐️【作成中】試作レシピ」
//   - 1稿0805まゆぱん.mp4 の文字起こし（工程・ポイント・仕上がり）
//   - 材料 0805 / 作り方POINT 0805（分量・時間・温度）
//   - 【指示書】蜂蜜塩バターパン（「初心者が間違いやすい所を POINT で強調」）
//   - 編集ポイントのスクショ（はちみつ1プッシュ何g / 1次発酵どこまで / 塩は小麦粉のあと）
// 写真は media/（.gitignore 済み。Drive から取得した撮影素材）
window.STORY = {
  meta: {
    title: 'OPERATION HONEY SALT',
    org: 'MAYUPAN',
    op: 'OPERATION HONEY SALT',
    code: 'MYP',
    classification: 'RECIPE BRIEFING',
    speaker: 'MAYUPAN',
    theme: 'honey',
    photo: 'color',
    colors: { alert: '#ff5a4a', ok: '#5fe08a' },
    credits: '写真・レシピ: まゆパン（撮影素材より）',
  },

  shots: [
    // ---- 導入 ----
    {
      type: 'title',
      bgImg: 'media/img/after.jpg', bgImgAlpha: 0.55, bgFocus: [0.5, 0.42],
      kicker: 'MAYUPAN // RECIPE BRIEFING 01',
      title: 'OPERATION HONEY SALT',
      sub: '蜂蜜塩パン　作戦ブリーフィング',
      meta: [['RECIPE', '蜂蜜塩パン'], ['YIELD', '6個'], ['BAKE', '210°C / 15分'], ['FOR', 'パン作り初心者']],
      say: 'これより、蜂蜜塩パンの作戦を説明する。',
      dur: 6,
    },

    // ---- SITUATION: つまずき（編集メモの3つの疑問） ----
    {
      type: 'photo', section: '01', label: 'SITUATION', title: 'パン作りの壁',
      photos: [{
        img: 'media/img/before.jpg', look: 'mono', tag: 'BEFORE', tagColor: '#ff5a4a', id: 'SUBJECT-01', fy: 0.38,
        callouts: [
          { x: 0.40, y: 0.31, side: 'l', ly: 0.16, k: 'Q.01', text: 'はちみつ1プッシュは何g？', color: '#ff5a4a' },
          { x: 0.63, y: 0.31, side: 'r', ly: 0.36, k: 'Q.02', text: '発酵、どこまで待つ？', color: '#ff5a4a' },
          { x: 0.50, y: 0.43, side: 'l', ly: 0.62, k: 'Q.03', text: '塩はいつ入れる？', color: '#ff5a4a' },
        ],
      }],
      say: ['パン作りは、迷うところが多い。', '量り方、発酵の見極め、入れる順番。'],
      dur: 8,
    },

    // ---- MISSION: 目標の一個 ----
    {
      type: 'photo', section: '02', label: 'MISSION', title: '目標：蜂蜜塩パン', layout: 'right',
      photos: [
        { img: 'media/img/after.jpg', tag: 'TARGET', id: 'IMG-7647', fy: 0.4, zoom: [1.0, 1.06], t: 0.4,
          target: { x: 0.64, y: 0.30, w: 0.22, h: 0.22, label: '蜂蜜塩パン', sub: '6個分', t: 1.6 } },
        { img: 'media/img/bread.jpg', tag: 'ENHANCE ×3.8', id: 'IMG-7647 / CROP', zoom: [1.0, 1.12], t: 2.8 },
      ],
      panel: { title: 'MISSION BRIEF', items: ['外はカリッと香ばしく', '生地はふわふわ', '中に蜂蜜バターをたっぷり包む'], t: 1.0, stagger: 1.2 },
      say: ['今回の目標は、蜂蜜塩パン。', '外はカリッと、生地はふわふわ。中には蜂蜜バター。'],
      dur: 8,
    },

    // ---- INTEL: 材料（ベーカーズ％は強力粉250g=100%で計算） ----
    {
      type: 'grid', section: '03', label: 'INTEL // INGREDIENTS', title: '材料', big: '7', bigSuffix: 'つで6個分',
      stats: [{ k: 'ITEMS', v: '07' }, { k: 'YIELD', v: '6個', accent: true }, { k: 'FLOUR', v: '250g' }],
      cols: 4, colsPortrait: 2,
      cards: [
        { idx: '01', kicker: 'BASE', title: '強力粉', value: '250', unit: 'g', raw: 'BREAD FLOUR / RATIO 100%' },
        { idx: '02', kicker: 'WATER', title: 'ぬるま湯', value: '160', unit: 'cc', raw: 'WARM WATER / RATIO 64%' },
        { idx: '03', kicker: 'YEAST', title: 'ドライイースト', value: '3', unit: 'g', raw: 'DRY YEAST / RATIO 1.2%' },
        { idx: '04', kicker: 'SWEET', title: 'はちみつ', value: '10', unit: 'g', raw: 'HONEY / RATIO 4%' },
        { idx: '05', kicker: 'SWEET', title: '砂糖', value: '10', unit: 'g', raw: 'SUGAR / RATIO 4%' },
        { idx: '06', kicker: 'SALT', title: '塩', value: '4', unit: 'g', raw: 'SALT / RATIO 1.6%' },
        { idx: '07', kicker: 'FAT', title: '無塩バター', value: '20', unit: 'g', raw: 'UNSALTED BUTTER / RATIO 8%' },
        { idx: '08', kicker: 'OUTPUT', title: '蜂蜜塩パン', value: '6', unit: '個', hl: true, sub: '蜂蜜バターを6等分して包む', img: 'media/img/bread.jpg' },
      ],
      say: '材料は7つ。これで6個分。',
      dur: 7,
    },

    // ---- EXECUTION: 工程（作り方POINT 0805） ----
    {
      type: 'timeline', section: '04', label: 'EXECUTION', title: '作戦の流れ',
      phases: [
        { k: 'PHASE 1', when: '16分', t: 'こね', d: '途中でバターを加える' },
        { k: 'PHASE 2', when: '30°C / 60分', t: '一次発酵', d: '待つ間に蜂蜜バターを作り冷凍' },
        { k: 'PHASE 3', when: '15分', t: 'ベンチタイム', d: '生地を休ませ成形しやすく' },
        { k: 'PHASE 4', when: '30°C / 30分', t: '成形・二次発酵', d: '蜂蜜バターを包んで巻く' },
        { k: 'PHASE 5', when: '210°C / 15分', t: '焼き', d: 'オリーブオイルと岩塩をのせて' },
      ],
      say: ['こねて、発酵、成形、焼き。', '時間と温度は、ぜんぶ数字で決まっている。'],
      dur: 9,
    },

    // ---- INTEL: 迷いやすいポイント（指示書「POINTを強調」＋文字起こし） ----
    {
      type: 'grid', section: '05', label: 'INTEL // POINTS', title: '迷う所を', big: '6', bigSuffix: 'つ先回り',
      cols: 3, colsPortrait: 2,
      cards: [
        { idx: '01', kicker: 'POINT', title: '塩は粉のあと', sub: 'イーストに直接ふれると働きが弱まる', img: 'media/img/pt-salt.jpg', fy: 0.45 },
        { idx: '02', kicker: 'POINT', title: 'はちみつ 10g', sub: 'ぬるま湯でイーストを溶かしてから', img: 'media/img/pt-honey.jpg' },
        { idx: '03', kicker: 'POINT', title: '発酵は2倍まで', sub: '時間より、生地の大きさを目安に', img: 'media/img/pt-ferment.jpg' },
        { idx: '04', kicker: 'POINT', title: 'フィンガーテスト', sub: '粉をつけた指で穴。すぐ戻れば発酵不足', thumb: 'rings' },
        { idx: '05', kicker: 'POINT', title: '蜂蜜バターは冷凍', sub: '30分以上。固めると包みやすい', thumb: 'heat' },
        { idx: '06', kicker: 'POINT', title: '仕上げに塗る', sub: '流れた蜂蜜バターで艶と香りアップ', thumb: 'wave', hl: true },
      ],
      say: ['初心者が迷う所は、ポイントで止めて説明する。', '塩の順番、発酵の見極め、仕上げまで。'],
      dur: 9,
    },

    // ---- ASSETS: 人と一個 ----
    {
      type: 'dossier', section: '06', label: 'ASSETS', title: 'チーム',
      cards: [
        { name: 'まゆ', role: 'まゆパン / レシピ・出演', img: 'media/img/mayu.jpg', id: 'MAYUPAN-01',
          fields: [['PROJECT', 'まゆパン'], ['RECIPE', '蜂蜜塩パン'], ['OVEN', '発酵機能つきオーブン'], ['FOR', 'パン作り初心者']], status: 'ACTIVE' },
        { name: '蜂蜜塩パン', role: '外カリッ・中ふわっ', img: 'media/img/bread.jpg', id: 'TARGET-06', hl: true,
          fields: [['FILLING', '蜂蜜バター'], ['TOP', 'オリーブオイル・岩塩'], ['BAKE', '210°C / 15分'], ['YIELD', '6個']], status: 'TARGET' },
      ],
      say: 'レシピを案内するのは、まゆ。目標は、この一個。',
      dur: 7,
    },

    // ---- RESULT: before → after ----
    {
      type: 'photo', section: '07', label: 'RESULT', title: '焼きたて',
      photos: [
        { img: 'media/img/before-alt.jpg', look: 'mono', tag: 'BEFORE', tagColor: '#ff5a4a', id: 'SUBJECT-01', t: 0.4 },
        { img: 'media/img/after-alt.jpg', tag: 'AFTER', tagColor: '#5fe08a', id: 'SUBJECT-01', t: 1.6,
          stamp: 'MISSION COMPLETE', stampColor: '#5fe08a', stampAt: 3.0, stampSize: 30 },
      ],
      say: ['焼きたては、バターがじわっと。', '流れ出た蜂蜜バターは、キャラメルみたい。'],
      dur: 8,
    },

    // ---- 締め ----
    {
      type: 'end',
      bgImg: 'media/img/bread.jpg', bgImgAlpha: 0.5,
      kicker: 'END OF BRIEFING',
      title: 'MISSION START',
      sub: '蜂蜜塩パン、いっしょに作ろう。',
      cta: '【仮】販売ページ・URL',
      contact: 'まゆパン',
      say: '蜂蜜塩パン、作戦開始。',
      dur: 6,
    },
  ],
};

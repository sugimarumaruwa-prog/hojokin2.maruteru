export type QuestionId = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type Answer = "A" | "B" | "C" | "D";

export interface Question {
  id: QuestionId;
  category: string;
  text: string;
  options: { value: Answer; label: string }[];
}

export interface ResultType {
  id: string;
  label: string;
  subtitle: string;
  scoreColor: string;
  description: string;
  strengths: string[];
  actions: string[];
}

export const questions: Question[] = [
  {
    id: 1,
    category: "事業規模",
    text: "貴社の観光関連売上（年間）はどの程度ですか？",
    options: [
      { value: "A", label: "5,000万円以上" },
      { value: "B", label: "1,000万〜5,000万円未満" },
      { value: "C", label: "300万〜1,000万円未満" },
      { value: "D", label: "300万円未満 / これから開始" },
    ],
  },
  {
    id: 2,
    category: "インバウンド対応",
    text: "外国人旅行者向けの対応状況は？",
    options: [
      { value: "A", label: "多言語対応・外国人スタッフ在籍あり" },
      { value: "B", label: "英語対応のみ可能" },
      { value: "C", label: "翻訳ツール等で対応しているが不十分" },
      { value: "D", label: "ほぼ対応できていない" },
    ],
  },
  {
    id: 3,
    category: "地域連携",
    text: "自治体・DMO・観光協会との連携状況は？",
    options: [
      { value: "A", label: "定期的に連携・共同事業あり" },
      { value: "B", label: "過去に連携実績あり" },
      { value: "C", label: "連絡はあるが実績はない" },
      { value: "D", label: "ほぼ繋がりがない" },
    ],
  },
  {
    id: 4,
    category: "DX・デジタル化",
    text: "予約システム・デジタルツールの活用状況は？",
    options: [
      { value: "A", label: "オンライン予約・キャッシュレス・SNS集客を活用中" },
      { value: "B", label: "一部導入済みだが活用しきれていない" },
      { value: "C", label: "検討中または導入準備段階" },
      { value: "D", label: "アナログ中心でデジタル化は未着手" },
    ],
  },
  {
    id: 5,
    category: "事業計画",
    text: "補助金申請に向けた事業計画の整備状況は？",
    options: [
      { value: "A", label: "KPI付き3ヵ年計画が整備済み" },
      { value: "B", label: "概要レベルの計画はある" },
      { value: "C", label: "アイデアはあるが文書化されていない" },
      { value: "D", label: "特に考えていない" },
    ],
  },
  {
    id: 6,
    category: "自治体同意",
    text: "自治体（市区町村）の同意書を取得できる見込みは？",
    options: [
      { value: "A", label: "担当者と関係があり取得見込み十分" },
      { value: "B", label: "問い合わせ済みで前向きな反応あり" },
      { value: "C", label: "これから打診するが可能性は不明" },
      { value: "D", label: "全く見通しが立たない" },
    ],
  },
  {
    id: 7,
    category: "資金調達",
    text: "補助金の対象経費（自己負担分）を用意できますか？",
    options: [
      { value: "A", label: "自己資金・融資枠ともに問題なし" },
      { value: "B", label: "融資申請中または調達の見通しあり" },
      { value: "C", label: "一部は確保できるが不足する可能性あり" },
      { value: "D", label: "資金確保の目処が立っていない" },
    ],
  },
];

const scoreMap: Record<Answer, number> = { A: 4, B: 3, C: 2, D: 1 };

export function calcScore(answers: Record<QuestionId, Answer>): number {
  return Object.values(answers).reduce((sum, a) => sum + scoreMap[a as Answer], 0);
}

export const resultTypes: ResultType[] = [
  {
    id: "S",
    label: "採択最有力",
    subtitle: "Tier S — 今すぐ申請準備を",
    scoreColor: "#C9922A",
    description: "貴社はインバウンド対応・地域連携・事業計画のいずれも高水準です。観光庁補助金の採択基準を多くの面で満たしており、適切な申請書作成で採択の可能性は非常に高いと判断されます。",
    strengths: ["自治体との連携実績が評価加点になる", "DX推進実績がKPI設定の説得力を高める", "インバウンド対応がテーマ訴求力を補強"],
    actions: ["公募開始前に申請書骨子を完成させる", "自治体同意書を最優先で取得する", "補助事業者（行政書士等）との連携を検討"],
  },
  {
    id: "A",
    label: "採択有望",
    subtitle: "Tier A — 2〜3点の強化で一気に射程圏",
    scoreColor: "#2A6EC9",
    description: "総合力は高く、採択圏に十分入れる水準です。ただしいくつかの弱点を補強することで採択確率が大きく向上します。",
    strengths: ["事業規模・資金調達面で一定の基盤がある", "計画書のブラッシュアップで加点を狙える", "地域との関係強化が差別化につながる"],
    actions: ["自治体との協議を加速し同意書取得を確定させる", "KPI設定を数値化・具体化する", "申請書の審査員視点チェックを依頼する"],
  },
  {
    id: "B",
    label: "要準備",
    subtitle: "Tier B — 基盤づくりから始めれば次回採択を狙える",
    scoreColor: "#2AC97E",
    description: "現時点では採択に至るまでにいくつかの課題があります。適切な準備を3〜6ヵ月進めることで、次回公募での採択を現実的に狙える水準です。",
    strengths: ["事業ポテンシャル自体は十分にある", "今から準備することで競合より優位に立てる", "専門家サポートで課題を最短で解消できる"],
    actions: ["自治体窓口への初回コンタクトを行う", "事業計画書の骨子をゼロから作成する", "デジタル化・インバウンド対応の優先順位を決める"],
  },
  {
    id: "C",
    label: "準備段階",
    subtitle: "Tier C — 土台構築フェーズ。焦らず着実に",
    scoreColor: "#888888",
    description: "現状では補助金申請に必要な要件を複数満たしていない段階です。基盤整備を体系的に進めれば補助金採択は十分に視野に入ります。",
    strengths: ["スタート地点が明確なのは強み", "今から取り組めば1〜2年で採択水準に到達可能", "補助金以外の支援制度も活用できる"],
    actions: ["自治体の観光振興担当課と関係構築を始める", "小規模補助金（持続化補助金等）から実績を積む", "事業モデルの観光庁訴求点を整理する"],
  },
];

export function getResultType(score: number): ResultType {
  if (score >= 23) return resultTypes[0];
  if (score >= 17) return resultTypes[1];
  if (score >= 11) return resultTypes[2];
  return resultTypes[3];
}

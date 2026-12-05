/**
 * 予約フォーム（4ステップ）の定義。
 * ステップ1〜3で質問 → ステップ4でカレンダーから日時を選ぶ → 予約確定。
 * 1問目は「タップするだけ」で進める選択式にして、離脱を減らす（多段階フォームの定石）。
 */
import type { BrandId } from "./site";
import { DEFAULT_SLOT_CONFIG, type SlotConfig } from "./slots";

export interface Choice {
  value: string;
  label: string;
}

export type StepField =
  | { type: "choice"; name: string; label: string; options: Choice[] }
  | {
      type: "text" | "email" | "tel" | "textarea";
      name: string;
      label: string;
      placeholder?: string;
      required?: boolean;
      autoComplete?: string;
    };

export interface FormStep {
  title: string;
  description?: string;
  fields: StepField[];
}

export interface Funnel {
  slug: string;
  brand: BrandId;
  /** 予約画面の見出し */
  title: string;
  /** カレンダーに登録される予定名・メールの件名に使う */
  meetingLabel: string;
  /** 完了画面・メールでの案内 */
  meetingNote: string;
  steps: FormStep[];
  slot: SlotConfig;
  /** 予約画面の下に出す注意書き */
  notice?: string;
}

const contactStep = (extra: StepField[] = []): FormStep => ({
  title: "ご連絡先を教えてください",
  description: "予約確認メールをお送りします。営業電話はいたしません。",
  fields: [
    ...extra,
    { type: "text", name: "name", label: "お名前", placeholder: "例：山田 太郎", required: true, autoComplete: "name" },
    { type: "email", name: "email", label: "メールアドレス", placeholder: "例：taro@example.com", required: true, autoComplete: "email" },
    { type: "tel", name: "tel", label: "電話番号", placeholder: "例：090-1234-5678", required: true, autoComplete: "tel" },
    {
      type: "choice",
      name: "method",
      label: "ご希望の相談方法",
      options: [
        { value: "online", label: "オンライン（Zoom / Google Meet）" },
        { value: "phone", label: "お電話" },
        { value: "visit", label: "来所（事前にご案内します）" },
      ],
    },
    { type: "textarea", name: "message", label: "事前に伝えたいこと（任意）", placeholder: "例：中古ボートを個人から購入予定です" },
  ],
});

export const funnels: Funnel[] = [
  {
    slug: "umimaru",
    brand: "umimaru",
    title: "船の手続き 無料相談のご予約",
    meetingLabel: "無料相談（30分）",
    meetingNote: "当日は、船検証・登録票など船の書類がお手元にあるとスムーズです（なくても大丈夫です）。",
    steps: [
      {
        title: "ご相談の内容は？",
        description: "当てはまるものをタップしてください",
        fields: [
          {
            type: "choice",
            name: "topic",
            label: "ご相談の内容",
            options: [
              { value: "meigi", label: "船の名義変更（売買・譲渡）" },
              { value: "souzoku", label: "船の相続・廃船（抹消）" },
              { value: "touki", label: "船舶の登記・登録（新規・変更）" },
              { value: "menkyo", label: "小型船舶免許の更新・失効" },
              { value: "komon", label: "法人の海事顧問（継続して相談したい）" },
              { value: "other", label: "その他・わからない" },
            ],
          },
        ],
      },
      {
        title: "船と状況について",
        fields: [
          {
            type: "choice",
            name: "vessel",
            label: "船の種類",
            options: [
              { value: "pleasure", label: "プレジャーボート" },
              { value: "pwc", label: "水上オートバイ" },
              { value: "fishing", label: "漁船" },
              { value: "yacht", label: "ヨット" },
              { value: "business", label: "事業用の船（旅客・貨物など）" },
              { value: "unknown", label: "その他・まだ決まっていない" },
            ],
          },
          {
            type: "choice",
            name: "timing",
            label: "いつまでに手続きしたいですか？",
            options: [
              { value: "asap", label: "急ぎ（1ヶ月以内）" },
              { value: "3m", label: "3ヶ月以内" },
              { value: "info", label: "まずは情報収集" },
            ],
          },
        ],
      },
      contactStep(),
    ],
    slot: { ...DEFAULT_SLOT_CONFIG, weekdays: [1, 2, 3, 4, 5, 6], slotMinutes: 30 },
    notice: "※ 無料相談では、手続きの流れ・必要書類・費用の目安をご案内します。ご依頼いただくかはその後ご判断ください。",
  },
  {
    slug: "maruteru",
    brand: "maruteru",
    title: "無料 集客診断（オンライン60分）のご予約",
    meetingLabel: "無料集客診断（60分）",
    meetingNote: "当日は、現在のホームページURLと、直近3ヶ月の問い合わせ件数がわかるとより具体的な診断ができます。",
    steps: [
      {
        title: "いちばんの課題は？",
        description: "当てはまるものをタップしてください",
        fields: [
          {
            type: "choice",
            name: "topic",
            label: "いちばんの課題",
            options: [
              { value: "few-leads", label: "問い合わせ・予約が少ない" },
              { value: "ads-fail", label: "広告を出したが成果が出ない" },
              { value: "no-lp", label: "LP・ホームページが古い／ない" },
              { value: "no-sns", label: "SNS・YouTubeを運用できていない" },
              { value: "pr", label: "広報・プレスリリースを始めたい" },
              { value: "unknown", label: "何から手をつければいいかわからない" },
            ],
          },
        ],
      },
      {
        title: "会社について",
        fields: [
          {
            type: "choice",
            name: "industry",
            label: "業種",
            options: [
              { value: "shigyo", label: "士業・専門家" },
              { value: "store", label: "店舗・サロン・飲食" },
              { value: "maker", label: "メーカー・EC・通販" },
              { value: "hr", label: "人材・採用" },
              { value: "construction", label: "建設・不動産" },
              { value: "other", label: "その他" },
            ],
          },
          {
            type: "choice",
            name: "budget",
            label: "月の広告・集客予算",
            options: [
              { value: "0", label: "まだない" },
              { value: "50k", label: "〜5万円" },
              { value: "200k", label: "5〜20万円" },
              { value: "200k+", label: "20万円以上" },
            ],
          },
        ],
      },
      contactStep([{ type: "text", name: "company", label: "会社名・屋号", placeholder: "例：株式会社〇〇", required: true, autoComplete: "organization" }]),
    ],
    slot: { ...DEFAULT_SLOT_CONFIG, slotMinutes: 60 },
    notice: "※ 診断後に無理な営業はいたしません。診断シートはご依頼の有無にかかわらずお渡しします。",
  },
  {
    slug: "school",
    brand: "school",
    title: "個別説明会（オンライン30分）のご予約",
    meetingLabel: "スクール個別説明会（30分）",
    meetingNote: "当日は、いまの仕事・やりたい発信について簡単に伺い、あなたに合う学び方をご提案します。",
    steps: [
      {
        title: "いちばん興味があるのは？",
        description: "当てはまるものをタップしてください",
        fields: [
          {
            type: "choice",
            name: "topic",
            label: "興味があること",
            options: [
              { value: "sns", label: "自社のSNS・YouTubeを伸ばしたい" },
              { value: "ads", label: "LP・広告で問い合わせを増やしたい" },
              { value: "ai", label: "AIを仕事・集客に使いこなしたい" },
              { value: "pr", label: "広報・プレスリリースを自分でやりたい" },
              { value: "training", label: "社員研修として受けたい" },
            ],
          },
        ],
      },
      {
        title: "あなたについて",
        fields: [
          {
            type: "choice",
            name: "role",
            label: "いまの立場",
            options: [
              { value: "solo", label: "個人事業主・フリーランス" },
              { value: "shigyo", label: "士業・専門家" },
              { value: "owner", label: "会社経営者" },
              { value: "staff", label: "会社員（マーケ・広報・人事など）" },
              { value: "other", label: "その他" },
            ],
          },
          {
            type: "choice",
            name: "age",
            label: "年代",
            options: [
              { value: "20s", label: "20代" },
              { value: "30s", label: "30代" },
              { value: "40s", label: "40代" },
              { value: "50s", label: "50代" },
              { value: "60s", label: "60代以上" },
            ],
          },
        ],
      },
      contactStep(),
    ],
    slot: { ...DEFAULT_SLOT_CONFIG, weekdays: [1, 2, 3, 4, 5, 6], startHour: 10, endHour: 21, slotMinutes: 30, breaks: [{ start: 12, end: 13 }, { start: 18, end: 19 }] },
    notice: "※ 説明会で無理な勧誘はいたしません。合わないと感じたら、その場でお断りいただいて大丈夫です。",
  },
  {
    slug: "hojokin",
    brand: "maruteru",
    title: "補助金×集客 無料相談のご予約",
    meetingLabel: "補助金×集客 無料相談（45分）",
    meetingNote: "申請書類の作成・提出代理は、提携する行政書士が担当します。マールテルは事業計画と集客施策の設計をご支援します。",
    steps: [
      {
        title: "相談したい補助金は？",
        description: "当てはまるものをタップしてください",
        fields: [
          {
            type: "choice",
            name: "topic",
            label: "補助金",
            options: [
              { value: "kankocho", label: "観光庁の補助金" },
              { value: "jizokuka", label: "小規模事業者持続化補助金" },
              { value: "it", label: "IT導入補助金" },
              { value: "other", label: "その他・どれが使えるかわからない" },
            ],
          },
        ],
      },
      {
        title: "状況について",
        fields: [
          {
            type: "choice",
            name: "diagnosis",
            label: "採択可能性診断の結果（受けた方）",
            options: [
              { value: "S", label: "S：採択最有力" },
              { value: "A", label: "A：採択有望" },
              { value: "B", label: "B：要準備" },
              { value: "C", label: "C：準備段階" },
              { value: "none", label: "まだ受けていない" },
            ],
          },
          {
            type: "choice",
            name: "timing",
            label: "申請したい時期",
            options: [
              { value: "next", label: "次回の公募" },
              { value: "half", label: "半年以内" },
              { value: "info", label: "まずは情報収集" },
            ],
          },
        ],
      },
      contactStep([{ type: "text", name: "company", label: "会社名・屋号", placeholder: "例：株式会社〇〇", required: true, autoComplete: "organization" }]),
    ],
    slot: { ...DEFAULT_SLOT_CONFIG, slotMinutes: 45, startHour: 10, endHour: 17 },
  },
];

export function getFunnel(slug: string): Funnel | undefined {
  return funnels.find((f) => f.slug === slug);
}

/** 選択肢の value → 表示ラベル（メール・スプレッドシートで読めるように） */
export function describeAnswers(funnel: Funnel, answers: Record<string, string>): { label: string; value: string }[] {
  const rows: { label: string; value: string }[] = [];
  for (const step of funnel.steps) {
    for (const field of step.fields) {
      const raw = answers[field.name];
      if (raw === undefined || raw === "") continue;
      const value = field.type === "choice" ? field.options.find((o) => o.value === raw)?.label ?? raw : raw;
      rows.push({ label: field.label, value });
    }
  }
  return rows;
}

/** サーバー側の入力検証。エラーがあればメッセージ配列を返す */
export function validateAnswers(funnel: Funnel, answers: Record<string, unknown>): string[] {
  const errors: string[] = [];
  for (const step of funnel.steps) {
    for (const field of step.fields) {
      const v = answers[field.name];
      const str = typeof v === "string" ? v.trim() : "";
      if (typeof v !== "undefined" && typeof v !== "string") {
        errors.push(`${field.label}の形式が正しくありません`);
        continue;
      }
      if (str.length > 2000) errors.push(`${field.label}が長すぎます`);
      if (field.type === "choice") {
        if (!str) errors.push(`${field.label}を選択してください`);
        else if (!field.options.some((o) => o.value === str)) errors.push(`${field.label}の選択肢が不正です`);
        continue;
      }
      if (field.required && !str) {
        errors.push(`${field.label}を入力してください`);
        continue;
      }
      if (str && field.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(str)) errors.push("メールアドレスの形式が正しくありません");
      if (str && field.type === "tel" && !/^[0-9０-９+\-‐ー() ]{10,16}$/.test(str)) errors.push("電話番号の形式が正しくありません");
    }
  }
  return errors;
}

/**
 * URLの ?topic=meigi&vessel=pwc のような値で選択式の質問を事前に埋め、
 * 埋まった選択式ステップは飛ばして開始する（LPや診断アプリから来た人は 2/4 や 3/4 から始まる）。
 */
export function prefillFromParams(funnel: Funnel, params: Record<string, string | undefined>): { answers: Record<string, string>; startStep: number } {
  const answers: Record<string, string> = {};
  for (const step of funnel.steps) {
    for (const f of step.fields) {
      const v = params[f.name];
      if (f.type === "choice" && v && f.options.some((o) => o.value === v)) answers[f.name] = v;
    }
  }
  let startStep = 0;
  for (let i = 0; i < funnel.steps.length - 1; i++) {
    const fields = funnel.steps[i].fields;
    const choiceOnly = fields.every((f) => f.type === "choice");
    if (choiceOnly && fields.every((f) => answers[f.name])) startStep = i + 1;
    else break;
  }
  return { answers, startStep };
}

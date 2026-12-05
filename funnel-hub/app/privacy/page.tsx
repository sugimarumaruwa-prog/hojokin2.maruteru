import type { Metadata } from "next";
import { brands, type BrandId } from "@/lib/site";

export const metadata: Metadata = { title: "プライバシーポリシー" };

export default function PrivacyPage({ searchParams }: { searchParams: { brand?: string } }) {
  const id = (["umimaru", "maruteru", "school"].includes(searchParams.brand ?? "") ? searchParams.brand : "maruteru") as BrandId;
  const b = brands[id];
  return (
    <div className="doc-page">
      <h1>プライバシーポリシー</h1>
      <p>{b.operator}（以下「当事業者」）は、お客様の個人情報を以下のとおり取り扱います。</p>

      <h2>1. 取得する情報</h2>
      <p>予約フォーム・お問い合わせ等でご入力いただくお名前、メールアドレス、電話番号、ご相談内容、ご希望の日時、ならびに当サイトへの流入元（広告・検索などの参照情報）を取得します。</p>

      <h2>2. 利用目的</h2>
      <ul>
        <li>ご相談・ご予約への対応、日程の調整、ご連絡</li>
        <li>ご依頼いただいた業務の遂行</li>
        <li>サービス改善のための統計的な分析（個人を特定しない形で行います）</li>
        <li>ご本人の同意を得たうえでの、サービスに関するご案内</li>
      </ul>

      <h2>3. 第三者提供</h2>
      <p>法令に基づく場合を除き、ご本人の同意なく第三者に提供しません。予約管理・メール送信のため、クラウドサービス（Google LLC 等）を利用して情報を保管・処理することがあります。</p>

      <h2>4. 外部送信（Cookie・計測ツール）について</h2>
      <p>当サイトでは、利用状況の把握と広告の効果測定のため、以下のツールを利用しています。これらのツールにより、閲覧したページや端末に関する情報が各事業者に送信されることがあります。</p>
      <ul>
        <li>Google アナリティクス（Google LLC）：アクセス解析</li>
        <li>Meta ピクセル（Meta Platforms, Inc.）：広告の効果測定・配信の最適化</li>
      </ul>
      <p>ブラウザの設定でCookieを無効にすることで、情報の送信を停止できます。</p>

      <h2>5. 安全管理</h2>
      <p>取得した個人情報は、漏えい・滅失・毀損の防止のために必要かつ適切な措置を講じて管理します。</p>

      <h2>6. 開示・訂正・削除のご請求</h2>
      <p>ご本人からの個人情報の開示・訂正・利用停止・削除のご請求には、本人確認のうえ速やかに対応します。</p>

      <h2>7. お問い合わせ窓口</h2>
      <p>
        {b.operator}
        <br />
        {b.address}
        <br />
        電話：{b.tel}　メール：{b.email}
      </p>

      <p className="doc-date">制定日：2026年12月（公開日に合わせて修正してください）</p>
    </div>
  );
}

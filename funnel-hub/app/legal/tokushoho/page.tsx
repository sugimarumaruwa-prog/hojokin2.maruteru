import type { Metadata } from "next";
import { brands } from "@/lib/site";

export const metadata: Metadata = { title: "特定商取引法に基づく表記" };

/**
 * 【公開前に必ず記入】の箇所を埋めてから公開してください。
 * 期間2ヶ月超・総額5万円超の講座は「特定継続的役務提供（パソコン教室等）」に該当する可能性があります。
 * 該当する場合は契約書面の交付・クーリングオフ・中途解約の規定が必要です（docs/strategy/15_compliance.md 参照）。
 */
export default function TokushohoPage() {
  const b = brands.school;
  const rows: [string, string][] = [
    ["販売事業者", b.operator],
    ["運営責任者", "【公開前に必ず記入：代表社員の氏名】"],
    ["所在地", b.address],
    ["電話番号", `${b.tel}（受付時間 平日10:00〜18:00）`],
    ["メールアドレス", b.email],
    ["販売価格", "各コースの紹介ページに税込価格で表示しています。"],
    ["商品代金以外の必要料金", "書籍代、インターネット接続費用、振込手数料はお客様のご負担となります。"],
    ["お支払い方法", "【記入：銀行振込／クレジットカード 等】"],
    ["お支払い時期", "【記入：お申し込みから7日以内 等】"],
    ["役務の提供時期", "お支払い確認後、所定の開講日から提供します。"],
    ["キャンセル・返金", "【記入：コミュニティはいつでも退会可（日割り返金なし）、実装コースの中途解約条件 等】"],
    ["動作環境", "Zoom等のオンライン会議ツールが利用できるパソコンまたはスマートフォン"],
  ];
  return (
    <div className="doc-page">
      <h1>特定商取引法に基づく表記</h1>
      <table className="doc-table">
        <tbody>
          {rows.map(([k, v]) => (
            <tr key={k}>
              <th>{k}</th>
              <td className={v.includes("【") ? "doc-todo" : undefined}>{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

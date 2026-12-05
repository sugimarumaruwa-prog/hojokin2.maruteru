import Link from "next/link";

export default function NotFound() {
  return (
    <div className="tool-page">
      <header className="tool-header">
        <h1>ページが見つかりません</h1>
        <p><Link href="/">トップへ戻る</Link></p>
      </header>
    </div>
  );
}

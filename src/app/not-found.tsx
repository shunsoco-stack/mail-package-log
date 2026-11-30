import Link from "next/link";

export default function NotFound() {
  return (
    <section className="surface detail-section">
      <h1>ページが見つかりません</h1>
      <p>受領記録をお探しの場合は、受領簿から開き直してください。</p>
      <Link className="button button-secondary" href="/packages">
        受領簿を開く
      </Link>
    </section>
  );
}

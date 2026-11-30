import Link from "next/link";
import { Icon } from "@/components/icon";

export default function AboutPage() {
  return (
    <>
      <header className="page-header">
        <div>
          <h1>このデモについて</h1>
          <p className="page-intro">郵便・宅配物の受領簿（とどけカウンター）</p>
        </div>
      </header>
      <div className="stack about-content">
        <section className="surface form-section">
          <h2>受付から手渡しまで</h2>
          <p>
            「とどけカウンター」は、小さな事業所の受付・総務向けの受領簿です。誰宛に届き、誰が預かり、いつ手渡したかを記録できます。
          </p>
          <p className="notice">東口企画と受領記録はデモ用の架空データです。</p>
        </section>
        <section className="surface form-section">
          <h2>保存先と初期化</h2>
          <p>
            入力内容はこのサイトを開いたブラウザーの localStorage
            に保存されます。引き継ぐ場合は、バックアップ画面でJSONを書き出してください。
          </p>
          <p>
            バックアップ画面の「既定データに戻す」から、その時点の日本時間に合わせた架空の受領記録を作り直せます。
          </p>
          <Link className="button button-secondary" href="/backup">
            <Icon name="archive" size={18} />
            バックアップへ
          </Link>
        </section>
        <section className="surface form-section">
          <h2>作者</h2>
          <p>きんじょー</p>
        </section>
      </div>
    </>
  );
}

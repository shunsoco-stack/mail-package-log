import type { Metadata } from "next";
import { BackupScreen } from "@/components/backup-screen";

export const metadata: Metadata = { title: "バックアップ" };

export default function BackupPage() {
  return (
    <>
      <header className="page-header">
        <div>
          <h1>バックアップ</h1>
          <p className="page-intro">
            このブラウザの記録を書き出し、保存したバックアップから復元できます。
          </p>
        </div>
      </header>
      <BackupScreen />
    </>
  );
}

import type { Metadata } from "next";
import { StatsScreen } from "@/components/stats-screen";

export const metadata: Metadata = { title: "受領の集計" };

export default function StatsPage() {
  return (
    <>
      <header className="page-header">
        <div>
          <h1>受領の集計</h1>
          <p className="page-intro">受領日で期間を指定し、区分別と宛先別の件数を確認できます。</p>
        </div>
      </header>
      <StatsScreen />
    </>
  );
}

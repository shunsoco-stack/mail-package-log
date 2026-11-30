import type { Metadata } from "next";
import { PeopleScreen } from "@/components/people-screen";

export const metadata: Metadata = { title: "宛先と担当" };

export default function PeoplePage() {
  return (
    <>
      <header className="page-header">
        <div>
          <h1>宛先と担当</h1>
          <p className="page-intro">宛先と受領担当ごとに、預かりと受け渡しの件数を確認できます。</p>
        </div>
      </header>
      <PeopleScreen />
    </>
  );
}

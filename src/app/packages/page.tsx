import { Suspense } from "react";
import { PackageList } from "@/components/package-list";

export default function PackagesPage() {
  return (
    <Suspense fallback={<p role="status">受領簿を読み込んでいます。</p>}>
      <PackageList />
    </Suspense>
  );
}

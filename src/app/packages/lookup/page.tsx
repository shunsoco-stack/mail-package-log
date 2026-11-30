import { Suspense } from "react";
import { PackageLookup } from "@/components/package-lookup";

export default function LookupPage() {
  return (
    <Suspense fallback={<p role="status">受領記録を読み込んでいます。</p>}>
      <PackageLookup />
    </Suspense>
  );
}

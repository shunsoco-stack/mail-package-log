"use client";

import { useSearchParams } from "next/navigation";
import { PackageDetail } from "./package-detail";

export function PackageLookup() {
  const id = useSearchParams().get("id") ?? "";
  return <PackageDetail key={id} id={id} />;
}

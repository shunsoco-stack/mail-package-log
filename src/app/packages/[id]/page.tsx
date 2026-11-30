import { PackageDetail } from "@/components/package-detail";
import { SEED_PACKAGE_IDS } from "@/lib/seed";

export const dynamicParams = false;

export function generateStaticParams() {
  return SEED_PACKAGE_IDS.map((id) => ({ id }));
}

export default async function PackageDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PackageDetail id={id} />;
}

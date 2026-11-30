import { STATUS_LABELS } from "@/lib/status";
import type { PackageStatus } from "@/lib/types";

export function PackageStatusBadge({ status }: { status: PackageStatus }) {
  return (
    <span className="status-badge" data-status={status}>
      <span aria-hidden="true" />
      {STATUS_LABELS[status]}
    </span>
  );
}

import { filterPackages } from "./packages";
import { isUndelivered } from "./status";
import type { AppData, PackageFilters } from "./types";

type DateRange = Pick<PackageFilters, "from" | "to">;

export function getStats(data: AppData, range: DateRange = {}) {
  const packages = filterPackages(data.packages, range);
  const categoryCounts = new Map<string, number>();
  const recipientCounts = new Map<string, number>();
  let undelivered = 0;
  let delivered = 0;

  for (const record of packages) {
    categoryCounts.set(record.categoryId, (categoryCounts.get(record.categoryId) ?? 0) + 1);
    recipientCounts.set(record.recipientId, (recipientCounts.get(record.recipientId) ?? 0) + 1);
    if (isUndelivered(record)) {
      undelivered += 1;
    }
    if (record.status === "delivered") {
      delivered += 1;
    }
  }

  return {
    total: packages.length,
    undelivered,
    delivered,
    byCategory: data.categories.map(({ id, name }) => ({
      id,
      name,
      count: categoryCounts.get(id) ?? 0,
    })),
    byRecipient: data.recipients
      .filter(({ archived, id }) => !archived || recipientCounts.has(id))
      .map(({ id, name }) => ({ id, name, count: recipientCounts.get(id) ?? 0 })),
  };
}

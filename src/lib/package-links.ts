import { SEED_PACKAGE_IDS } from "./seed";

export function packageHref(id: string) {
  return SEED_PACKAGE_IDS.some((seedId) => seedId === id)
    ? "/packages/" + encodeURIComponent(id) + "/"
    : "/packages/lookup/?id=" + encodeURIComponent(id);
}

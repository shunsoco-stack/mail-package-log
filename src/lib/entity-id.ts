export function createEntityId(prefix: string): string {
  const values = crypto.getRandomValues(new Uint32Array(4));
  const suffix = Array.from(values, (value) => value.toString(16).padStart(8, "0")).join("");
  return prefix + "-" + suffix;
}

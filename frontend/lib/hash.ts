/** A git-style short hash for an id: FNV-1a 32-bit of String(id), hex, 7 chars. */
export function shortHash(id: number): string {
  let h = 0x811c9dc5;
  for (const ch of String(id)) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0").slice(0, 7);
}

export const RAMP = " .:-=+*#%@";

/** RGBA pixels in, `h` lines of `w` characters out. Luminance picks the ramp
    character, dark to the first and light to the last. */
export function toAscii(px: Uint8ClampedArray, w: number, h: number, ramp: string = RAMP): string {
  if (!(w > 0) || !(h > 0) || px.length < w * h * 4) return "";
  const lines: string[] = [];
  for (let y = 0; y < h; y++) {
    let line = "";
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const lum = 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2];
      line += ramp[Math.min(ramp.length - 1, Math.floor((lum / 255) * ramp.length))];
    }
    lines.push(line);
  }
  return lines.join("\n");
}

/** Rows for a character grid `cols` wide over a w×h image. Characters are
    about twice as tall as wide, so the row count is halved. */
export function gridRows(cols: number, w: number, h: number): number {
  if (!(w > 0) || !(h > 0) || !(cols > 0)) return 1;
  return Math.max(1, Math.round(cols * (h / w) * 0.5));
}

/** Up to three initials of a name, Unicode-aware ("Ágata Silva" -> "ÁS").
    NFC first, so a decomposed "A" + combining acute is one letter, not two. */
export function initials(alt: string): string {
  const words = alt.normalize("NFC").split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  return (words.slice(0, 3).map((w) => Array.from(w)[0]).join("") || "?").toLocaleUpperCase();
}

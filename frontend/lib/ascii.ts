export const RAMP = " .:-=+*#%@";

/** RGBA pixels in, `h` lines of `w` characters out. Luminance picks the ramp
    character, dark to the first and light to the last. */
export function toAscii(px: Uint8ClampedArray, w: number, h: number, ramp: string = RAMP): string {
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
  return Math.max(1, Math.round(cols * (h / w) * 0.5));
}

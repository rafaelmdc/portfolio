/** Where the page should scroll when the minimap is pressed at `pointerY`
    (VS Code style): the frame — `frameFrac` of the bars' height — centres on
    the pointer, clamped so it never leaves the bars. */
export function scrollFor(
  pointerY: number,
  barsTop: number,
  barsHeight: number,
  frameFrac: number,
  maxScroll: number,
): number {
  if (maxScroll <= 0 || barsHeight <= 0 || frameFrac >= 1) return 0;
  const top = (pointerY - barsTop) / barsHeight - frameFrac / 2;
  const clamped = Math.min(1 - frameFrac, Math.max(0, top));
  return (clamped / (1 - frameFrac)) * maxScroll;
}

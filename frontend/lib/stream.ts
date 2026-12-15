import type { StreamBlock } from "@/lib/types";

/** A run of consecutive button blocks, rendered as one row. */
export type ButtonRow = { type: "buttons"; id: string; items: StreamBlock[] };

/** The body with each run of consecutive `button` blocks folded into one
    `ButtonRow` (keyed by its first button), so buttons sit side by side. */
export function groupButtons(blocks: StreamBlock[]): (StreamBlock | ButtonRow)[] {
  const out: (StreamBlock | ButtonRow)[] = [];
  for (const block of blocks) {
    const last = out[out.length - 1];
    if (block.type !== "button") out.push(block);
    else if (last?.type === "buttons") (last as ButtonRow).items.push(block);
    else out.push({ type: "buttons", id: block.id, items: [block] });
  }
  return out;
}

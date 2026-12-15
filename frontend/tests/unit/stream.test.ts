import { describe, it, expect } from "vitest";
import { groupButtons } from "@/lib/stream";
import type { StreamBlock } from "@/lib/types";

const b = (type: string, id: string): StreamBlock => ({ type, id, value: {} }) as StreamBlock;

describe("groupButtons", () => {
  it("collapses consecutive buttons into one row keyed by the first button", () => {
    const p1 = b("paragraph", "p1"), b1 = b("button", "b1"), b2 = b("button", "b2");
    const p2 = b("paragraph", "p2"), b3 = b("button", "b3");
    expect(groupButtons([p1, b1, b2, p2, b3])).toEqual([
      p1,
      { type: "buttons", id: "b1", items: [b1, b2] },
      p2,
      { type: "buttons", id: "b3", items: [b3] },
    ]);
  });

  it("leaves a list without buttons, or an empty one, as it is", () => {
    const p = b("paragraph", "p");
    expect(groupButtons([p])).toEqual([p]);
    expect(groupButtons([])).toEqual([]);
  });
});

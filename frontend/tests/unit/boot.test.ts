import { describe, it, expect } from "vitest";
import { bootRows } from "@/components/chrome/BootScreen";
import { TEXT_DEFAULTS } from "@/lib/text-defaults";

describe("bootRows", () => {
  it("renders the board's six rows with its delays", () => {
    const rows = bootRows(TEXT_DEFAULTS.boot_lines);
    expect(rows.map((r) => r.delay)).toEqual([0.1, 0.45, 0.8, 1.15, 1.5, 1.95]);
    expect(rows.map((r) => r.mark)).toEqual([null, "ok", "ok", "ok", "warn", null]);
    expect(rows[1].text).toBe("Mounted /home/rafael");
    expect(rows[5].text).toBe("rafael login: guest");
  });
  it("ignores blank lines and handles a single row", () => {
    expect(bootRows("\n a \n\n")).toEqual([{ text: "a", mark: null, delay: 0.1 }]);
    expect(bootRows("")).toEqual([]);
  });
});

import { describe, expect, it } from "vitest";

import { formatDecimal, formatMegabytes, formatPercent } from "./i18n";

describe("locale number formatting", () => {
  it("uses a dot decimal in English", () => {
    expect(formatDecimal(0.5, "en", 2)).toBe("0.50");
    expect(formatPercent(0.605, "en")).toBe("60.5%");
    expect(formatMegabytes(24_023_351, "en")).toBe("24.0 MB");
  });

  it("uses Spanish separators and spacing", () => {
    expect(formatDecimal(0.5, "es", 2)).toBe("0,50");
    expect(formatPercent(0.605, "es")).toMatch(/^60,5\s%$/);
    expect(formatMegabytes(24_023_351, "es")).toBe("24,0 MB");
  });
});

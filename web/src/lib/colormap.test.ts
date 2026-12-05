import { describe, expect, it } from "vitest";

import { TURBO_LUT, turboColor } from "./colormap";

describe("turbo colormap", () => {
  it("has 256 RGB entries", () => {
    expect(TURBO_LUT).toHaveLength(256 * 3);
  });

  it("clamps out-of-range values", () => {
    expect(turboColor(-1)).toEqual(turboColor(0));
    expect(turboColor(2)).toEqual(turboColor(1));
  });
});

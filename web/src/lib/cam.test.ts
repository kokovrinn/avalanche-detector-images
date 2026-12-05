import { describe, expect, it } from "vitest";

import { bilinearResize, computeCam } from "./cam";

describe("computeCam", () => {
  it("normalizes the map and keeps the hotspot location", () => {
    const features = new Float32Array(4 * 2 * 2);
    features[1 * 2 + 1] = 1;
    const dims = [1, 4, 2, 2];
    const weights = [
      [1, 0, 0, 0],
      [0, 1, 0, 0],
      [0, 0, 1, 0],
      [0, 0, 0, 1],
    ];
    const cam = computeCam(features, dims, weights, 0, 8);
    expect(cam.size).toBe(8);
    expect(cam.values).toHaveLength(64);
    expect(Math.min(...cam.values)).toBeCloseTo(0, 5);
    expect(Math.max(...cam.values)).toBeCloseTo(1, 5);
    expect(cam.values[7 * 8 + 7]).toBeCloseTo(1, 5);
  });

  it("rejects mismatched weights", () => {
    const features = new Float32Array(4 * 2 * 2);
    expect(() => computeCam(features, [1, 4, 2, 2], [[1]], 0)).toThrow();
  });
});

describe("bilinearResize", () => {
  it("is an identity when the size does not change", () => {
    const source = new Float32Array([0, 0.5, 0.75, 1]);
    expect(Array.from(bilinearResize(source, 2, 2, 2, 2))).toEqual(
      Array.from(source),
    );
  });
});

// Compact Turbo-like colormap shared by the heatmap renderer and tests.

type Stop = readonly [number, readonly [number, number, number]];

const STOPS: readonly Stop[] = [
  [0.0, [48, 18, 59]],
  [0.15, [50, 85, 180]],
  [0.3, [33, 145, 220]],
  [0.45, [34, 197, 160]],
  [0.6, [140, 220, 70]],
  [0.75, [245, 220, 50]],
  [0.88, [245, 130, 30]],
  [1.0, [180, 25, 20]],
];

export const TURBO_LUT: Uint8ClampedArray = (() => {
  const lut = new Uint8ClampedArray(256 * 3);
  for (let i = 0; i < 256; i += 1) {
    const value = i / 255;
    let left = STOPS[0];
    let right = STOPS[STOPS.length - 1];
    for (let stop = 0; stop < STOPS.length - 1; stop += 1) {
      if (value >= STOPS[stop][0] && value <= STOPS[stop + 1][0]) {
        left = STOPS[stop];
        right = STOPS[stop + 1];
        break;
      }
    }
    const span = Math.max(right[0] - left[0], 1e-6);
    const t = (value - left[0]) / span;
    for (let channel = 0; channel < 3; channel += 1) {
      lut[i * 3 + channel] = Math.round(
        left[1][channel] + (right[1][channel] - left[1][channel]) * t,
      );
    }
  }
  return lut;
})();

export function turboColor(value: number): [number, number, number] {
  const index = Math.max(0, Math.min(255, Math.round(value * 255))) * 3;
  return [TURBO_LUT[index], TURBO_LUT[index + 1], TURBO_LUT[index + 2]];
}

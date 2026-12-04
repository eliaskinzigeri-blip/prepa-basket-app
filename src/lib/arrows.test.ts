import { describe, expect, it } from "vitest";
import { zigzag } from "./arrows";
import { dist, type Pt } from "./practice";

function pathLength(pts: Pt[]): number {
  let sum = 0;
  for (let i = 1; i < pts.length; i++) sum += dist(pts[i - 1], pts[i]);
  return sum;
}

describe("tracé en zigzag du dribble", () => {
  it("conserve exactement le premier et le dernier point sur l'axe", () => {
    const pts: Pt[] = [[10, 50], [42, 22]];
    const out = zigzag(pts);
    expect(out[0]).toEqual(pts[0]);
    expect(out[out.length - 1]).toEqual(pts[pts.length - 1]);
  });

  it("génère plus de 2 points et allonge le trajet pour une flèche longue", () => {
    const pts: Pt[] = [[15, 60], [50, 20]];
    const out = zigzag(pts);
    expect(out.length).toBeGreaterThan(2);
    expect(pathLength(out)).toBeGreaterThan(pathLength(pts));
  });

  it("suit les points intermédiaires via d'une polyligne", () => {
    const pts: Pt[] = [[15, 55], [50, 55], [50, 20]];
    const out = zigzag(pts);
    expect(out[0]).toEqual(pts[0]);
    expect(out[out.length - 1]).toEqual(pts[pts.length - 1]);
    expect(out.length).toBeGreaterThan(2);
    expect(pathLength(out)).toBeGreaterThan(pathLength(pts));
  });

  it("laisse un trajet très court inchangé", () => {
    const short: Pt[] = [[20, 30], [22, 31]];
    expect(zigzag(short)).toEqual(short);
    const same: Pt[] = [[20, 30], [20, 30]];
    expect(zigzag(same)).toEqual(same);
  });
});

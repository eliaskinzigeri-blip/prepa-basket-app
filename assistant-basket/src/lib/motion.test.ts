import { describe, expect, it } from "vitest";
import { staggerDelay } from "./motion";

describe("animations et échelonnement (motion)", () => {
  it("calcule un délai proportionnel de 60 ms par frère", () => {
    expect(staggerDelay(0)).toBe(0);
    expect(staggerDelay(1)).toBe(60);
    expect(staggerDelay(2)).toBe(120);
    expect(staggerDelay(4)).toBe(240);
  });

  it("plafonne le délai à 300 ms", () => {
    expect(staggerDelay(5)).toBe(300);
    expect(staggerDelay(10)).toBe(300);
    expect(staggerDelay(99)).toBe(300);
  });

  it("retourne 0 pour les index négatifs ou non finis (NaN, Infinity)", () => {
    expect(staggerDelay(-1)).toBe(0);
    expect(staggerDelay(-50)).toBe(0);
    expect(staggerDelay(Number.NaN)).toBe(0);
    expect(staggerDelay(Number.POSITIVE_INFINITY)).toBe(0);
    expect(staggerDelay(Number.NEGATIVE_INFINITY)).toBe(0);
  });
});

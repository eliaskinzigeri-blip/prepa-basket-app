import { describe, expect, it } from "vitest";
import { judgeTrace, resolve, type Pt } from "./practice";

describe("correction du tracé", () => {
  const start = resolve("aile_d");
  const good: Pt[] = [[81, 42], [74, 40], [66, 39], [70, 41], [80, 42]];
  it("accepte une route qui passe par les points dans l'ordre", () => {
    expect(judgeTrace(good, start, [["coude_d", "aile_d"]])).toBe(true);
  });
  it("refuse un mauvais ordre, une mauvaise destination ou un départ éloigné du joueur", () => {
    expect(judgeTrace(good, start, [["aile_g"], ["coin_g", "coude_d"]])).toBe(false);
    expect(judgeTrace([[81, 42], [93, 13], [66, 39]], start, [["coude_d", "coin_d"]])).toBe(false);
    expect(judgeTrace([[10, 70], [66, 39], [80, 42]], start, [["coude_d", "aile_d"]])).toBe(false);
  });
  it("accepte une route alternative", () => {
    expect(judgeTrace([[81, 42], [88, 28], [93, 13]], start, [["coude_d"], ["coin_d"]])).toBe(true);
  });
  it("comble les trous d'un doigt rapide", () => {
    expect(judgeTrace([[81, 42], [66, 39], [50, 26]], start, [["coude_d", "raquette"]])).toBe(true);
  });
});

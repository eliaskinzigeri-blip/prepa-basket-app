import { describe, expect, it } from "vitest";
import { keepKnownChoices } from "./exoai";

describe("choix de l'IA", () => {
  const known = new Set(["d01-e1", "d02-e3", "p05-e2", "i10-e4"]);
  it("ne garde que les exercices connus, sans doublon, 3 au maximum", () => {
    const out = keepKnownChoices([{ id: "d01-e1", raison: "a" }, { id: "inconnu", raison: "x" }, { id: "d01-e1", raison: "doublon" }, { id: "d02-e3" }, { id: "p05-e2", raison: "c" }, { id: "i10-e4", raison: "d" }], known);
    expect(out.map((c) => c.id)).toEqual(["d01-e1", "d02-e3", "p05-e2"]);
    expect(out[1].raison).toBe("");
  });
  it("accepte une réponse vide ou mal formée", () => {
    expect(keepKnownChoices(undefined, known)).toEqual([]);
    expect(keepKnownChoices("oups", known)).toEqual([]);
    expect(keepKnownChoices([null, 3, {}], known)).toEqual([]);
  });
});

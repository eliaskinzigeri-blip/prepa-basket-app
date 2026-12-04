import { describe, expect, it } from "vitest";
import { mergeSchemas, sanitizeSchemas } from "./tactics";

const good = { titre: "Attaque", phase: "attaque", explication: "x", scene: {
  attaque: [{ id: "1", pos: "sommet", balle: true }, { id: "2", pos: [81, 42] }, { id: "3", pos: "inconnue" }],
  defense: [{ id: "1", pos: "cercle" }],
  fleches: [{ type: "passe", de: "1", vers: "2" }, { type: "tir", de: "1", vers: "2" }, { type: "coupe", de: "2", vers: "nulle part" }],
  etiquettes: [{ pos: "aile_d", texte: "  Écran  " }, { pos: 5, texte: "x" }] } };

describe("schémas tactiques", () => {
  it("garde le valide et jette le reste", () => {
    const [s] = sanitizeSchemas([good, { titre: "vide" }, "n'importe quoi"]);
    expect(s.scene.attaque.map((u) => u.id)).toEqual(["1", "2"]);
    expect(s.scene.defense[0].id).toBe("D1");
    expect(s.scene.fleches).toHaveLength(1);
    expect(s.scene.etiquettes).toEqual([{ pos: "aile_d", texte: "Écran" }]);
  });
  it("tolère n'importe quelle entrée", () => {
    expect(sanitizeSchemas(null)).toEqual([]);
    expect(sanitizeSchemas({})).toEqual([]);
    expect(sanitizeSchemas([{ scene: { attaque: "x" } }])).toEqual([]);
  });
  it("remplace les schémas de même phase", () => {
    const [a] = sanitizeSchemas([good]);
    const d = { ...a, phase: "defense" as const, titre: "Défense" };
    const merged = mergeSchemas([a, d], [{ ...a, titre: "Neuf" }]);
    expect(merged.map((s) => s.titre)).toEqual(["Neuf", "Défense"]);
    expect(mergeSchemas([a], [])).toEqual([a]);
  });
});

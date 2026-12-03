import { describe, expect, it } from "vitest";
import { LEVELS, loadLessons, loadPractice } from "./lessons";
import { resolve } from "./practice";

describe("leçons de stratégie", () => {
  it("contiennent 28 leçons complètes par niveau, avec ids uniques", async () => {
    const all = await loadLessons();
    expect(new Set(all.map((l) => l.id)).size).toBe(all.length);
    for (const lv of LEVELS) expect(all.filter((l) => l.level === lv.id)).toHaveLength(28);
    for (const l of all) {
      expect(l.title && l.theme && l.resume, l.id).toBeTruthy();
      expect(l.sections.length, l.id).toBeGreaterThanOrEqual(3);
      expect(l.postes.arriere.length, l.id).toBeGreaterThan(80);
      expect(l.erreurs.length, l.id).toBeGreaterThanOrEqual(2);
      expect(l.retenir.length, l.id).toBeGreaterThanOrEqual(3);
    }
  });

  it("ont 2 ou 3 exercices valides pour chaque leçon", async () => {
    const [all, practice] = [await loadLessons(), await loadPractice()];
    for (const l of all) {
      const list = practice[l.id];
      expect(list?.length, l.id).toBeGreaterThanOrEqual(2);
      expect(list.length, l.id).toBeLessThanOrEqual(3);
      for (const [k, e] of list.entries()) {
        const at = `${l.id}#${k}`;
        expect(e.consigne && e.explication, at).toBeTruthy();
        if (e.type === "choix") { expect(e.options.length, at).toBeGreaterThanOrEqual(3); expect(e.bonne, at).toBeLessThan(e.options.length); }
        if (e.type === "trace" || e.type === "joueur") {
          const units = [...e.scene.attaque, ...e.scene.defense];
          for (const u of units) expect(resolve(u.pos), `${at} ${u.id}`).toBeTruthy();
          if (e.type === "joueur") expect(units.map((u) => u.id), at).toContain(e.reponse);
          else {
            expect(units.some((u) => u.toi), at).toBe(true);
            for (const r of [e.reponse, ...(e.autres ?? [])]) for (const p of r) expect(resolve(p), at).toBeTruthy();
          }
        }
      }
    }
  });
});

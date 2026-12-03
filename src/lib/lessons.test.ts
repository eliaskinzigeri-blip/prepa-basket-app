import { describe, expect, it } from "vitest";
import { LEVELS, loadLessons } from "./lessons";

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
});

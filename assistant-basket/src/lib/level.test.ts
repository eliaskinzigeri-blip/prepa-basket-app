import { describe, expect, it } from "vitest";
import { categoryFromLabel, levelFromCompetition, lessonLevelFor, themeMatchesObjectives } from "./level";

describe("niveau d'équipe", () => {
  it("déduit le niveau de la compétition", () => {
    expect(levelFromCompetition("Départementale masculine U15 - Division 2").score).toBe(1);
    expect(levelFromCompetition("Départementale masculine U15 - Division 1").score).toBe(2);
    expect(levelFromCompetition("Pré-régionale masculine U17").score).toBe(3);
    expect(levelFromCompetition("Régionale masculine U17").score).toBe(4);
    expect(levelFromCompetition("Championnat de France U15").score).toBe(5);
    expect(levelFromCompetition(null).score).toBe(2);
  });
  it("lit la catégorie et le niveau de leçons", () => {
    expect(categoryFromLabel("U15 M · Départementale")).toBe("U15");
    expect(categoryFromLabel("Seniors M")).toBe("Seniors");
    expect(lessonLevelFor(1)).toBe("debutant");
    expect(lessonLevelFor(3)).toBe("intermediaire");
    expect(lessonLevelFor(5)).toBe("pro");
  });
  it("relie les axes aux thèmes de leçons", () => {
    expect(themeMatchesObjectives("Écrans sans ballon", ["ecrans"])).toBe(true);
    expect(themeMatchesObjectives("Transition", ["defense"])).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import { buildTeams, keyFromLabel, selectMatches } from "../../supabase/functions/ab-ffbb/logic";

const m = (id: string, team: string, competition: string, dateISO: string, extra: Record<string, unknown> = {}) => ({ ffbbMatchId: id, team, competition, dateISO, time: "14:00", opponent: "AS X", isHome: true, ...extra });
const all = [
  m("1", "CLUB", "Départementale masculine U15 - Division 7 - Phase 1", "2026-10-10"),
  m("2", "CLUB", "Départementale masculine U15 - Division 5 - Phase 2", "2026-11-21"),
  m("3", "CLUB", "Départementale masculine U15 - Division 5 - Phase 2", "2026-12-05"),
  m("4", "CLUB", "Départementale masculine U11 - Division 7 - Phase 2", "2026-11-22"),
  m("5", "CLUB", "Départementale féminine U15 - Division 7 - Phase 2", "2026-11-23"),
  m("6", "CLUB - 2", "Départementale masculine seniors - Division 2", "2026-11-24"),
  m("7", "CLUB", "Départementale masculine U15 - Division 5 - Phase 2", "2026-12-12", { opponent: "Adversaire Inconnu" }),
];

describe("connecteur FFBB", () => {
  it("une équipe par catégorie et par sexe, avec la compétition de la phase la plus récente", () => {
    const t = buildTeams(all);
    expect(t.map((x) => x.id)).toEqual(["SENIORS|M|CLUB - 2", "U15|F|CLUB", "U15|M|CLUB", "U11|M|CLUB"]);
    expect(t.find((x) => x.id === "U15|M|CLUB")!.label).toBe("U15 M · Départementale masculine U15 - Division 5 - Phase 2");
  });
  it("ne mélange jamais les catégories et ne garde que la phase la plus récente", () => {
    const r = selectMatches(all, "U15|M|CLUB");
    expect(r.matches.map((x) => x.external_id)).toEqual(["2", "3"]);
    expect(r.competition).toBe("Départementale masculine U15 - Division 5 - Phase 2");
  });
  it("retrouve l'équipe d'un ancien libellé enregistré", () => {
    expect(keyFromLabel(all, "U15 M · Départementale masculine U15 - Division 7 - Phase 2")).toBe("U15|M|CLUB");
  });
  it("ajoute les équipes engagées sans match", () => {
    const t = buildTeams(all, [{ competition: "Départementale mixte U9 - Division 7" }]);
    expect(t.some((x) => x.id === "U9|X|")).toBe(true);
  });
});

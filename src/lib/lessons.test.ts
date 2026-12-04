import { describe, expect, it } from "vitest";
import { chaptersOf, findWord, LEVELS, loadEtapes, loadLessons, loadPlus, loadPlusEtapes, loadPractice, loadVocab } from "./lessons";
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

  it("ont 4 à 7 mots de vocabulaire par leçon, tous présents dans le texte", async () => {
    const [all, vocab] = [await loadLessons(), await loadVocab()];
    for (const l of all) {
      const list = vocab[l.id];
      expect(list?.length, l.id).toBeGreaterThanOrEqual(4);
      expect(list.length, l.id).toBeLessThanOrEqual(7);
      const texts = [...l.sections.map((s) => s.texte), ...Object.values(l.postes), ...l.erreurs, ...l.retenir];
      for (const v of list) {
        expect(v.definition && v.situation, `${l.id} ${v.mot}`).toBeTruthy();
        expect(texts.some((t) => findWord(t, v.mot) >= 0), `${l.id} « ${v.mot} »`).toBe(true);
      }
    }
  });

  it("ont une mauvaise situation (« aller plus loin ») complète pour chaque leçon", async () => {
    const [all, plus] = [await loadLessons(), await loadPlus()];
    for (const l of all) {
      const p = plus[l.id];
      expect(p?.titre && p.probleme && p.conseil, l.id).toBeTruthy();
      expect(p.sortie.length, l.id).toBeGreaterThanOrEqual(3);
    }
  });

  it("se regroupent en chapitres (thèmes) qui conservent l'ordre des unités", async () => {
    const all = await loadLessons();
    for (const lv of LEVELS) {
      const ofLevel = all.filter((l) => l.level === lv.id), ch = chaptersOf(ofLevel);
      expect(ch.length, lv.id).toBeGreaterThanOrEqual(4);
      expect(ch.flatMap((c) => c.units.map((u) => u.id)).sort()).toEqual(ofLevel.map((u) => u.id).sort());
    }
  });

  it("ont 5 à 7 écrans visuels valides par leçon, avec au moins 3 mots de vocabulaire", async () => {
    const [all, etapes, vocab] = [await loadLessons(), await loadEtapes(), await loadVocab()];
    for (const l of all) {
      const v = etapes[l.id];
      expect(v?.etapes.length, l.id).toBeGreaterThanOrEqual(5);
      expect(v.etapes.length, l.id).toBeLessThanOrEqual(7);
      expect(v.etapes[0].type, l.id).toBe("idee");
      expect(v.etapes.at(-1)!.type, l.id).toBe("retenir");
      const mots = (vocab[l.id] ?? []).map((m) => m.mot);
      for (const [k, e] of v.etapes.entries()) {
        const units = [...e.scene.attaque, ...e.scene.defense], ids = units.map((u) => u.id), at = `${l.id}#${k}`;
        expect(e.texte.length, at).toBeGreaterThan(40);
        expect(new Set(ids).size, at).toBe(ids.length);
        expect(units.filter((u) => u.toi).length, at).toBe(1);
        for (const u of units) expect(resolve(u.pos), `${at} ${u.id}`).toBeTruthy();
        for (const f of e.scene.fleches ?? []) for (const p of [f.de, f.vers, ...(f.via ?? [])]) expect(ids.includes(p as string) || resolve(p), `${at} flèche`).toBeTruthy();
      }
      const texte = v.etapes.map((e) => e.texte).join(" ");
      expect(mots.filter((m) => findWord(texte, m) >= 0).length, l.id).toBeGreaterThanOrEqual(3);
      for (const m of Object.keys(v.schemas ?? {})) expect(mots, `${l.id} schéma ${m}`).toContain(m);
    }
  });

  it("ont un « aller plus loin » visuel : problème, sortie, meneur, ailier, conseil", async () => {
    const [all, plus] = [await loadLessons(), await loadPlusEtapes()];
    for (const l of all) {
      const v = plus[l.id], types = v?.etapes.map((e) => e.type) ?? [];
      expect(types.length, l.id).toBeGreaterThanOrEqual(5);
      expect(types[0], l.id).toBe("probleme");
      expect(types.at(-1), l.id).toBe("conseil");
      for (const t of ["sortie", "meneur", "ailier"]) expect(types, `${l.id} ${t}`).toContain(t);
      for (const [k, e] of v.etapes.entries()) {
        const units = [...e.scene.attaque, ...e.scene.defense], ids = units.map((u) => u.id), at = `${l.id}+${k}`;
        expect(new Set(ids).size, at).toBe(ids.length);
        expect(units.filter((u) => u.toi).length, at).toBe(1);
        for (const u of units) expect(resolve(u.pos), `${at} ${u.id}`).toBeTruthy();
        for (const f of e.scene.fleches ?? []) for (const p of [f.de, f.vers, ...(f.via ?? [])]) expect(ids.includes(p as string) || resolve(p), `${at} flèche`).toBeTruthy();
      }
    }
  });
});

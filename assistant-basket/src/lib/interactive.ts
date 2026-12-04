// Leçons interactives : scènes de terrain (positions de tous les joueurs), textes réécrits pour le coach et vocabulaire.
import type { Scene } from "./scene";

export type EtapeType = "idee" | "mecanique" | "role" | "erreur" | "retenir" | "probleme" | "sortie" | "meneur" | "pivot" | "ailier" | "autre" | "conseil";
export interface Etape { type: EtapeType; texte: string; scene: Scene }
export interface VocabEntry { mot: string; definition: string; situation: string }
export interface Interactive { etapes: Etape[]; vocab: VocabEntry[]; schemas: Record<string, Scene> }

export const ETAPE_LABEL: Record<string, string> = {
  idee: "L'idée", mecanique: "Pas à pas", role: "Le rôle des joueurs", erreur: "L'erreur à corriger", retenir: "À retenir",
  probleme: "Mauvaise situation", sortie: "Comment s'en sortir", meneur: "Pour le meneur", pivot: "Pour le pivot", ailier: "Pour l'ailier", autre: "Autre poste", conseil: "Le conseil",
};

const sceneFiles = import.meta.glob("../data/coach/scenes/etapes-*.json", { import: "default", eager: false }) as Record<string, () => Promise<Record<string, { etapes: Etape[]; schemas?: Record<string, Scene> }>>>;
const vocabFiles = import.meta.glob("../data/coach/scenes/vocab-*.json", { import: "default", eager: false }) as Record<string, () => Promise<Record<string, VocabEntry[]>>>;
const coachFiles = import.meta.glob("../data/coach/interactive/*.json", { import: "default", eager: false }) as Record<string, () => Promise<{ etapes: { type: string; texte: string }[]; vocab: { mot: string; situation: string }[] }>>;

/** Vue d'entraîneur : tout le terrain, aucun joueur mis en avant. */
function neutral(s: Scene): Scene {
  const strip = (u: Scene["attaque"][number]) => ({ ...u, toi: undefined });
  return { ...s, attaque: s.attaque.map(strip), defense: s.defense.map(strip) };
}

export async function loadInteractive(id: string): Promise<Interactive | null> {
  const lv = id[0] === "d" ? "debutant" : id[0] === "i" ? "intermediaire" : "pro";
  const scenes: Record<string, { etapes: Etape[]; schemas?: Record<string, Scene> }> = {};
  for (const [p, f] of Object.entries(sceneFiles)) if (p.includes(`etapes-${lv}-`)) Object.assign(scenes, await f());
  const base = scenes[id];
  if (!base) return null;
  const vocabAll = await Object.entries(vocabFiles).find(([p]) => p.includes(`vocab-${lv}`))?.[1]();
  const coach = await Object.entries(coachFiles).find(([p]) => p.endsWith(`/${id}.json`))?.[1]();
  const etapes = base.etapes.map((e, i) => ({ ...e, scene: neutral(e.scene), texte: coach?.etapes[i]?.texte ?? e.texte }));
  const vocab = (vocabAll?.[id] ?? []).map((v) => ({ ...v, situation: coach?.vocab.find((c) => c.mot === v.mot)?.situation ?? v.situation }));
  const schemas = Object.fromEntries(Object.entries(base.schemas ?? {}).map(([k, s]) => [k, neutral(s)]));
  return { etapes, vocab, schemas };
}

const isLetter = (c: string | undefined) => c !== undefined && /[\p{L}\p{N}]/u.test(c);
/** Position de la première occurrence de `mot` comme mot entier (sans lookbehind, pour les anciens iOS). */
export function findWord(text: string, mot: string, from = 0): number {
  const t = text.toLowerCase(), m = mot.toLowerCase();
  for (let i = t.indexOf(m, from); i >= 0; i = t.indexOf(m, i + 1)) {
    if (!isLetter(t[i - 1]) && !isLetter(t[i + m.length])) return i;
  }
  return -1;
}

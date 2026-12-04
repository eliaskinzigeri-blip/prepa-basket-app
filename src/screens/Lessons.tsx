// Parcours de leçons (app iPhone uniquement), façon Duolingo : niveaux → chapitres (thèmes) → unités (principes) → cases.
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Icon, type IconName } from "../components/Icon";
import { BackButton, BottomNav, Chip, Spinner } from "../components/ui";
import { bonusSet, chaptersOf, LEVELS, loadLessons, readSet, type Lesson, type LessonLevel } from "../lib/lessons";
import { practiceState } from "../lib/practice";

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const PALETTE = [["#7a63ff", "#5a43ff"], ["#1fb5a6", "#14877b"], ["#ff9b3d", "#e07b12"], ["#ff6b8b", "#d94668"], ["#3db8e6", "#2288b0"]];

type NodeKind = "theorie" | "pratique" | "plus";
const KINDS: { kind: NodeKind; label: string; icon: IconName; to: (id: string) => string }[] = [
  { kind: "theorie", label: "Théorie", icon: "info", to: (id) => `/lecons/${id}` },
  { kind: "pratique", label: "Pratique", icon: "target", to: (id) => `/lecons/${id}/pratique` },
  { kind: "plus", label: "Aller plus loin", icon: "bolt", to: (id) => `/lecons/${id}/plus` },
];

export default function Lessons() {
  const [all, setAll] = useState<Lesson[] | null>(null);
  const [level, setLevel] = useState<LessonLevel>(() => (sessionStorage.getItem("pb-lessons-level") as LessonLevel | null) ?? "debutant");
  const [theme, setTheme] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const q = useDeferredValue(fold(query.trim()));
  const read = useMemo(readSet, []);
  const practiced = useMemo(practiceState, []);
  const bonus = useMemo(bonusSet, []);

  useEffect(() => { loadLessons().then(setAll).catch(() => setAll([])); }, []);
  useEffect(() => { sessionStorage.setItem("pb-lessons-level", level); setTheme(null); }, [level]);

  const ofLevel = useMemo(() => (all ?? []).filter((l) => l.level === level), [all, level]);
  const chapters = useMemo(() => chaptersOf(ofLevel), [ofLevel]);
  const unitDone = (l: Lesson) => read.has(l.id) && Boolean(practiced[l.id]);
  const countDone = (lv: LessonLevel) => (all ?? []).filter((l) => l.level === lv && unitDone(l)).length;
  const countAll = (lv: LessonLevel) => (all ?? []).filter((l) => l.level === lv).length;

  // Prochaine case à faire : première théorie ou pratique non terminée du niveau.
  const current = useMemo(() => {
    const u = ofLevel.find((l) => !unitDone(l));
    return u ? `${u.id}:${read.has(u.id) ? "pratique" : "theorie"}` : null;
  }, [ofLevel, read, practiced]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!all || q) return;
    document.querySelector("[data-current]")?.scrollIntoView({ block: "center" });
  }, [all, level]); // eslint-disable-line react-hooks/exhaustive-deps

  let n = 0; // rang de la case dans le parcours : donne le décalage sinueux
  const shown = chapters.map((c, ci) => ({ ...c, ci, units: c.units.filter((l) => (!theme || l.theme === theme) && (!q || fold(`${l.title} ${l.theme} ${l.resume}`).includes(q))) })).filter((c) => c.units.length);
  const total = shown.reduce((s, c) => s + c.units.length, 0);

  return (
    <main className="pb-page screen">
      <div className="hdr"><BackButton /><h1 className="t" style={{ fontSize: 22 }}>Leçons de stratégie</h1></div>
      {!all ? <Spinner /> : (
        <>
          <div className="pb-chips" role="group" aria-label="Niveau" style={{ marginTop: 10 }}>
            {LEVELS.map((l) => <Chip key={l.id} active={level === l.id} onClick={() => setLevel(l.id)}>{l.label} · {countDone(l.id)}/{countAll(l.id)}</Chip>)}
          </div>
          <p className="pb-subtle" style={{ fontSize: 13, margin: "8px 0 12px" }}>{LEVELS.find((l) => l.id === level)?.sub}</p>
          <label className="field" style={{ marginBottom: 12 }}>
            <span className="sr-only">Rechercher une leçon</span>
            <input className="input" type="search" inputMode="search" autoComplete="off" spellCheck={false} placeholder="Rechercher : écran, zone, transition…"
              value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
          <div className="pb-chips" role="group" aria-label="Chapitre">
            <Chip active={!theme} onClick={() => setTheme(null)}>Tous les chapitres</Chip>
            {chapters.map((c) => <Chip key={c.theme} active={theme === c.theme} onClick={() => setTheme(theme === c.theme ? null : c.theme)}>{c.theme}</Chip>)}
          </div>
          <p className="pb-subtle" aria-live="polite" style={{ fontSize: 13, margin: "14px 0 0" }}>{total} principe{total > 1 ? "s" : ""}</p>

          {shown.map((c) => {
            const [c1, c2] = PALETTE[c.ci % PALETTE.length];
            const done = c.units.filter(unitDone).length;
            return (
              <section key={c.theme} aria-label={`Chapitre ${c.ci + 1} : ${c.theme}`}>
                <div className="path-chapter" style={{ background: `linear-gradient(135deg, ${c1}, ${c2})` }}>
                  <div><small>Chapitre {c.ci + 1}</small><h2>{c.theme}</h2></div>
                  <span className="path-count">{done}/{c.units.length}</span>
                </div>
                {c.units.map((u) => (
                  <article key={u.id} className="path-unit">
                    <Link to={`/lecons/${u.id}`} className="path-unit-head"><strong>{u.title}</strong><small>{u.resume}</small></Link>
                    <div className="path-nodes">
                      {KINDS.map((k) => {
                        const ok = k.kind === "theorie" ? read.has(u.id) : k.kind === "pratique" ? Boolean(practiced[u.id]) : bonus.has(u.id);
                        const cur = current === `${u.id}:${k.kind}`;
                        const off = Math.round(Math.sin(n++ * 0.9) * 54);
                        const state = ok ? "done" : cur ? "current" : "todo";
                        return (
                          <div key={k.kind} className="path-step" style={{ transform: `translateX(${off}px)` }} {...(cur ? { "data-current": "" } : {})}>
                            {cur ? <span className="path-bubble">À toi !</span> : null}
                            <Link to={k.to(u.id)} className={`path-node ${state}${k.kind === "plus" ? " bonus" : ""}`}
                              style={state !== "done" && k.kind !== "plus" ? { background: c1 } : undefined}
                              aria-label={`${u.title} : ${k.label}${k.kind === "plus" ? " (facultatif)" : ""}${ok ? ", terminé" : ""}`}>
                              <Icon name={ok ? "check" : k.icon} size="lg" />
                            </Link>
                            <span className="path-label">{k.label}</span>
                          </div>
                        );
                      })}
                    </div>
                  </article>
                ))}
              </section>
            );
          })}
          {!shown.length ? <p className="pb-muted" style={{ padding: 16 }}>Aucune leçon ne correspond. Essaie un autre mot ou retire un filtre.</p> : null}
        </>
      )}
      <BottomNav />
    </main>
  );
}

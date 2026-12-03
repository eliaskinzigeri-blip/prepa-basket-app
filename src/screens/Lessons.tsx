// Leçons stratégiques (app iPhone uniquement) : liste par niveau et par thème, avec suivi des leçons lues.
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Icon } from "../components/Icon";
import { BackButton, Chip, Spinner } from "../components/ui";
import { LEVELS, loadLessons, readSet, type Lesson, type LessonLevel } from "../lib/lessons";
import { practiceState } from "../lib/practice";

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export default function Lessons() {
  const [all, setAll] = useState<Lesson[] | null>(null);
  const [level, setLevel] = useState<LessonLevel>(() => (sessionStorage.getItem("pb-lessons-level") as LessonLevel | null) ?? "debutant");
  const [theme, setTheme] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const q = useDeferredValue(fold(query.trim()));
  const read = useMemo(readSet, []);
  const practiced = useMemo(practiceState, []);

  useEffect(() => { loadLessons().then(setAll).catch(() => setAll([])); }, []);
  useEffect(() => { sessionStorage.setItem("pb-lessons-level", level); setTheme(null); }, [level]);

  const ofLevel = useMemo(() => (all ?? []).filter((l) => l.level === level), [all, level]);
  const themes = useMemo(() => [...new Set(ofLevel.map((l) => l.theme))], [ofLevel]);
  const list = ofLevel.filter((l) => (!theme || l.theme === theme) && (!q || fold(`${l.title} ${l.theme} ${l.resume}`).includes(q)));
  const done = (lv: LessonLevel) => (all ?? []).filter((l) => l.level === lv && read.has(l.id)).length;
  const count = (lv: LessonLevel) => (all ?? []).filter((l) => l.level === lv).length;

  return (
    <main className="pb-page screen no-nav">
      <div className="hdr"><BackButton /><h1 className="t" style={{ fontSize: 22 }}>Leçons de stratégie</h1></div>
      <p className="lead" style={{ margin: "4px 0 14px" }}>{all ? `${all.length} leçons` : "Chargement"} pensées pour l'arrière, avec ce qui change si tu joues meneur ou ailier.</p>
      {!all ? <Spinner /> : (
        <>
          <div className="pb-chips" role="group" aria-label="Niveau">
            {LEVELS.map((l) => <Chip key={l.id} active={level === l.id} onClick={() => setLevel(l.id)}>{l.label} · {done(l.id)}/{count(l.id)}</Chip>)}
          </div>
          <p className="pb-subtle" style={{ fontSize: 13, margin: "8px 0 12px" }}>{LEVELS.find((l) => l.id === level)?.sub}</p>
          <label className="field" style={{ marginBottom: 12 }}>
            <span className="sr-only">Rechercher une leçon</span>
            <input className="input" type="search" inputMode="search" autoComplete="off" spellCheck={false} placeholder="Rechercher : écran, zone, transition…"
              value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
          <div className="pb-chips" role="group" aria-label="Thème">
            <Chip active={!theme} onClick={() => setTheme(null)}>Tous les thèmes</Chip>
            {themes.map((t) => <Chip key={t} active={theme === t} onClick={() => setTheme(theme === t ? null : t)}>{t}</Chip>)}
          </div>
          <p className="pb-subtle" aria-live="polite" style={{ fontSize: 13, margin: "14px 0 6px" }}>{list.length} leçon{list.length > 1 ? "s" : ""}</p>
          <div className="pb-glass" style={{ padding: "4px 0" }}>
            {list.map((l) => (
              <Link key={l.id} to={`/lecons/${l.id}`} className="pb-li">
                <div className="t">{l.title}<small>{l.theme} · {l.resume}</small></div>
                {practiced[l.id] ? <span className="pill-sm" style={{ color: practiced[l.id].ok === practiced[l.id].total ? "var(--success)" : undefined }}>{practiced[l.id].ok}/{practiced[l.id].total}</span> : null}
                {read.has(l.id) ? <Icon name="check" size="sm" className="pb-muted" /> : <Icon name="right" size="sm" className="pb-muted" />}
              </Link>
            ))}
            {!list.length ? <p className="pb-muted" style={{ padding: 16, margin: 0 }}>Aucune leçon ne correspond. Essaie un autre mot ou retire un filtre.</p> : null}
          </div>
        </>
      )}
    </main>
  );
}

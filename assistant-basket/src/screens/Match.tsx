import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Court } from "../components/Court";
import { StrategyPlayer } from "../components/StrategyPlayer";
import { BackButton, Chip, fmtDate, Notice, RichText, Spinner } from "../components/ui";
import { loadExercises, loadLessons } from "../lib/content";
import { isoDate } from "../lib/planner";
import { useStore } from "../lib/store";
import { supabase } from "../lib/supabase";
import { mergeSchemas, sanitizeSchemas, type TacticSchema } from "../lib/tactics";
import type { MatchInfo } from "../lib/types";

export function MatchList() {
  const { team } = useStore();
  if (!team) return null;
  const today = isoDate(new Date());
  const next = team.matches.filter((m) => m.date >= today && m.score.us == null);
  const past = team.matches.filter((m) => !next.includes(m)).reverse();
  const row = (m: MatchInfo) => (
    <Link key={m.external_id} to={`/match/${m.external_id}`} className="pb-glass list-card">
      <div className="row between"><h4>{m.home ? "vs" : "à"} {m.opponent}</h4>{m.score.us != null ? <span className="tag">{m.score.us} - {m.score.them}</span> : null}</div>
      <p>{fmtDate(m.date)}{m.start_min ? ` · ${Math.floor(m.start_min / 60)}h${String(m.start_min % 60).padStart(2, "0")}` : ""}</p>
    </Link>);
  return (
    <main className="pb-page screen">
      <h1 className="t">Matchs</h1>
      <p className="lead" style={{ margin: "4px 0 0" }}>Choisis un match pour préparer ta stratégie avec l'assistant.</p>
      <div className="lbl section">À venir</div>
      <div className="stack">{next.length ? next.map(row) : <p className="muted-s">Aucun match à venir au calendrier.</p>}</div>
      {past.length ? <><div className="lbl section">Joués</div><div className="stack">{past.slice(0, 8).map(row)}</div></> : null}
    </main>
  );
}

const OPP_DEF = ["Ils jouent en individuelle", "Ils jouent en zone 2-1-2", "Ils jouent en zone 2-3", "Ils jouent en zone 3-2", "Ils jouent en zone 1-3-1", "Ils pressent tout terrain"];
const QUICK = ["Ils passent en zone", "On perd trop de ballons", "Notre pivot a 3 fautes", "On rate trop de tirs", "On est menés de 10", "Ils courent en contre-attaque"];
const PHASE_LABEL = { attaque: "Attaque", defense: "Défense", transition: "Transition", special: "Situation" } as const;

interface Msg { role: "user" | "assistant"; content: string }

export function MatchStrategy() {
  const { id = "" } = useParams();
  const { team, seen, logs } = useStore();
  const match = team?.matches.find((m) => m.external_id === id);
  const [strategy, setStrategy] = useState("");
  const [chat, setChat] = useState<Msg[]>([]);
  const [schemas, setSchemas] = useState<TacticSchema[]>([]);
  const [live, setLive] = useState(false);
  const [full, setFull] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [focus, setFocus] = useState<string | undefined>();
  const [scoreUs, setScoreUs] = useState("");
  const [scoreThem, setScoreThem] = useState("");
  const [period, setPeriod] = useState("1er quart-temps");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!team) return;
    supabase.from("ab_strategies").select("strategy,chat,schemas").eq("team_id", team.id).eq("match_key", id).maybeSingle()
      .then(({ data }) => { if (data) { setStrategy(data.strategy ?? ""); setChat((data.chat as Msg[]) ?? []); setSchemas(sanitizeSchemas(data.schemas)); } setLoading(false); });
  }, [team, id]);
  useEffect(() => { bottom.current?.scrollIntoView({ block: "end" }); }, [chat, busy]);
  if (!team) return null;

  async function context() {
    const [lessons, exos] = await Promise.all([loadLessons(), loadExercises()]);
    const byEx = new Map(exos.map((e) => [e.id, e]));
    const lastFb = new Map<string, string>();
    for (const l of [...logs].reverse()) lastFb.set(l.exercise_id, l.feedback);
    return {
      team: { name: team!.name, category: team!.category, division: team!.division, level_score: team!.level_score, players: Math.min(10, team!.players), objectives: team!.objectives, objectives_note: team!.objectives_note },
      match: match ? { opponent: match.opponent, date: match.date, home: match.home } : { opponent: "adversaire non précisé" },
      lessons: lessons.filter((l) => seen.has(l.id)).map((l) => ({ title: l.title, level: l.level, retenir: l.retenir })),
      exercises: [...lastFb].map(([eid, feedback]) => ({ titre: byEx.get(eid)?.titre ?? eid, difficulte: byEx.get(eid)?.difficulte ?? "?", feedback })),
    };
  }
  async function call(action: "strategy" | "chat", messages: Msg[]) {
    setBusy(true); setErr(null);
    try {
      const { data, error } = await supabase.functions.invoke("ab-coach", { body: { action, context: await context(), strategy, messages, mode: live ? "live" : "normal", live: live ? { score_us: scoreUs === "" ? null : Number(scoreUs), score_them: scoreThem === "" ? null : Number(scoreThem), period } : undefined } });
      if (error || data?.error) {
        let detail = data?.error ?? "";
        const ctx = (error as { context?: Response } | null)?.context;
        if (!detail && ctx && typeof ctx.json === "function") { const j = await ctx.json().catch(() => null); detail = [j?.error, j?.detail].filter(Boolean).join(" — "); }
        throw new Error(detail || (error as Error | null)?.message || "Le service de stratégie ne répond pas.");
      }
      const next = action === "chat" ? [...messages, { role: "assistant" as const, content: data.reply }] : messages;
      const fresh = sanitizeSchemas(data.schemas);
      const allSchemas = action === "chat" ? mergeSchemas(schemas, fresh) : fresh;
      setStrategy(data.strategy); setChat(next); setSchemas(allSchemas); setFocus(action === "chat" ? fresh[0]?.titre : undefined); setFull(false);
      await supabase.from("ab_strategies").upsert({ team_id: team!.id, match_key: id, opponent: match?.opponent ?? null, strategy: data.strategy, chat: next, schemas: allSchemas, updated_at: new Date().toISOString() }, { onConflict: "team_id,match_key" });
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  }
  const send = () => {
    const t = text.trim(); if (!t || busy) return;
    setText(""); const msgs = [...chat, { role: "user" as const, content: t }]; setChat(msgs); void call("chat", msgs);
  };

  return (
    <main className="pb-page screen" style={{ paddingBottom: strategy && !full ? 340 : 240 }}>
      <div className="hdr"><BackButton to="/match" /></div>
      <h1 className="t" style={{ margin: "8px 0 4px" }}>{match ? `${match.home ? "vs" : "à"} ${match.opponent}` : "Stratégie de match"}</h1>
      {match ? <p className="muted-s" style={{ margin: 0 }}>{fmtDate(match.date)} · {match.competition ?? ""}</p> : null}
      {err ? <div style={{ marginTop: 12 }}><Notice tone="error">{err}</Notice></div> : null}
      {loading ? <Spinner /> : !strategy ? (
        <div className="pb-glass hero acc-primary" style={{ padding: 18, marginTop: 14 }}>
          <p className="body" style={{ margin: "0 0 12px" }}>L'assistant crée une stratégie de base adaptée au niveau de ton équipe, aux {seen.size} leçon(s) vue(s) et à tes retours sur les exercices. Tu l'affines ensuite en lui décrivant l'adversaire.</p>
          <button type="button" className="pb-btn primary lg block" disabled={busy} onClick={() => call("strategy", [])}>{busy ? "Création en cours…" : "Créer la stratégie de base"}</button>
        </div>
      ) : (<>
        <div className="tabs" role="group" aria-label="Affichage de la stratégie" style={{ marginTop: 12 }}>
          <Chip active={!full} onClick={() => setFull(false)}>Pas à pas</Chip>
          <Chip active={full} onClick={() => setFull(true)}>Toute la stratégie</Chip>
          <Chip onClick={() => setChatOpen(true)}>✨ Affiner avec l'IA</Chip>
        </div>
        {!full ? <StrategyPlayer strategy={strategy} schemas={schemas} focusTitle={focus} /> : (<>
          {schemas.length ? <div className="lbl section">Schémas sur le terrain</div> : null}
          <div className="stack">
            {schemas.map((sc, i) => (
              <div key={`${sc.titre}-${i}`} className="pb-glass" style={{ padding: 14 }}>
                <div className="row between"><h4 style={{ margin: 0, font: "600 16px/22px var(--font-sans)" }}>{sc.titre}</h4><span className="tag">{PHASE_LABEL[sc.phase]}</span></div>
                {(sc.etapes?.length ? sc.etapes : [{ legende: sc.explication, scene: sc.scene }]).map((f, k) => (
                  <div key={k} style={{ margin: "10px 0" }}><Court scene={f.scene} stepKey={`${sc.titre}-${k}`} /><p className="body" style={{ margin: "6px 0 0" }}>{f.legende}</p></div>))}
              </div>))}
          </div>
          <div className="pb-glass" style={{ padding: 16, marginTop: 14 }}><RichText text={strategy} /></div>
        </>)}
        {chatOpen ? (
          <div className="sheet" role="dialog" aria-label="Affiner avec l'IA">
            <div className="row between" style={{ marginBottom: 8 }}>
              <h2 className="s" style={{ margin: 0 }}>Affiner avec l'IA</h2>
              <button type="button" className="pb-btn" onClick={() => setChatOpen(false)}>Fermer</button>
            </div>
            <div className="sheet-body">
              <div className="row" style={{ gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
                <button type="button" className={`pb-btn${live ? " primary" : ""}`} aria-pressed={live} onClick={() => setLive(!live)}>{live ? "Quitter le mode match" : "Mode match en direct"}</button>
                <button type="button" className="pb-btn" disabled={busy} onClick={() => { void call("strategy", []); setChatOpen(false); }}>{busy ? "Création…" : "Refaire la stratégie"}</button>
              </div>
              {live ? (
                <div className="pb-glass acc-match" style={{ padding: 14, marginTop: 14 }}>
                  <div className="lbl">Mode match en direct</div>
                  <div className="row" style={{ margin: "8px 0", gap: 8 }}>
                    <input className="input" inputMode="numeric" aria-label="Notre score" placeholder="Nous" value={scoreUs} onChange={(e) => setScoreUs(e.target.value.replace(/\D/g, ""))} style={{ flex: 1 }} />
                    <input className="input" inputMode="numeric" aria-label="Score adverse" placeholder="Eux" value={scoreThem} onChange={(e) => setScoreThem(e.target.value.replace(/\D/g, ""))} style={{ flex: 1 }} />
                    <select className="input" aria-label="Période" value={period} onChange={(e) => setPeriod(e.target.value)} style={{ flex: 2 }}>
                      {["1er quart-temps", "2e quart-temps", "mi-temps", "3e quart-temps", "4e quart-temps", "prolongation"].map((p) => <option key={p}>{p}</option>)}
                    </select>
                  </div>
                  <small className="lbl">Leur défense</small>
                  <div className="pb-chips chips-wrap">{OPP_DEF.map((q) => <Chip key={q} onClick={() => setText(q)}>{q}</Chip>)}</div>
                  <small className="lbl">Autres situations</small>
                  <div className="pb-chips chips-wrap">{QUICK.map((q) => <Chip key={q} onClick={() => setText(q)}>{q}</Chip>)}</div>
                </div>
              ) : null}

              <div className="chat">{chat.length ? null : <p className="muted-s">Décris l'adversaire ou ce qui se passe (ex. « ils jouent en zone 2-3 et pressent tout terrain »).</p>}{chat.map((m, i) => <div key={i} className={`bubble ${m.role === "user" ? "me" : "ai"}`}>{m.content}</div>)}{busy ? <div className="bubble ai">L'assistant réfléchit…</div> : null}<div ref={bottom} /></div>
            </div>
            <div className="composer">
              <textarea aria-label="Message" value={text} onChange={(e) => setText(e.target.value)} placeholder={live ? "Que se passe-t-il sur le terrain ?" : "Ex. ils jouent en zone 2-3 et pressent tout terrain…"} rows={1} />
              <button type="button" className="pb-btn primary" style={{ height: 48 }} disabled={busy || !text.trim()} onClick={send}>Envoyer</button>
            </div>
          </div>
        ) : null}
      </>)}
    </main>
  );
}
